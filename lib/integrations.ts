import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import {
  audit,
  check,
  byId,
  cleanup,
  notify,
  project,
  settle,
  State,
  uid,
} from "./engine";
import { actor, cookie, error, json, origin, rate } from "./api";
import { store, demo, firebase, hasPay } from "./storage";
import { clock, isAdmin, plus } from "./model";
const env = process.env;
export function signature(raw: Buffer, header: string, key: string) {
  const fields = header.split(",").map((s) => s.trim()),
    ts = fields.filter((x) => /^t=\d+$/.test(x));
  if (!key || ts.length !== 1) return false;
  const t = Number(ts[0].slice(2));
  if (Math.abs(Date.now() / 1000 - t) > 300) return false;
  const mac = createHmac("sha512", key)
    .update(t + ".")
    .update(raw)
    .digest();
  return fields.some(
    (f) =>
      /^v1=[^:]+:[0-9a-f]{128}$/.test(f) &&
      timingSafeEqual(mac, Buffer.from(f.split(":")[1], "hex")),
  );
}
export function verified(
  db: State,
  p: { reference: string; amount: number; status: string; currency: string },
) {
  const b = db.invoices.find(
    (b) => b.reference === p.reference || b.attempts?.includes(p.reference),
  );
  check(b);
  check(
    p.status === "success" &&
      p.amount === b.amount * 100 &&
      p.currency === b.currency,
    "Payment did not match invoice.",
    409,
  );
  if (b.paidAt) {
    if (
      b.reference !== p.reference &&
      !db.audit.some(
        (a) =>
          a.target === p.reference && a.action === "review duplicate charge",
      )
    )
      audit(db, "payments", "review duplicate charge", p.reference);
    return;
  }
  b.reference = p.reference;
  cleanup(db);
  if (b.status === "Void") {
    b.paidAt = new Date().toISOString();
    b.status = "Refund requested";
    audit(db, "payments", "late payment", b.id);
    return;
  }
  settle(db, b, p.reference);
}
async function paystack(path: string, data?: object) {
  const res = await fetch("https://api.paystack.co/" + path, {
    method: data ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + env.PAYSTACK_SECRET,
      "Content-Type": "application/json",
    },
    body: data ? JSON.stringify(data) : undefined,
    cache: "no-store",
  });
  const out = await res.json();
  check(res.ok && out.status, "Payment service unavailable.", 502);
  return out.data;
}
async function processAlerts() {
  const batch = await store((db) => {
    cleanup(db);
    const now = clock(db.site.zone);
    for (const a of db.appointments)
      if (a.status === "Confirmed" && !a.reminded && a.day === plus(now, 1)) {
        notify(db, a.patient, "Upcoming appointment tomorrow.");
        a.reminded = true;
      }
    return db.events
      .filter((e) => !e.sent)
      .slice(0, 10)
      .map((e) => ({ e, u: byId(db.users, e.uid) }));
  });
  for (const { e, u } of batch) {
    if (!u.enabled || !u.alerts) continue;
    const text =
      "You have an update. Sign in securely to review it at " +
      env.APP_ORIGIN +
      "/portal";
    const jobs: Promise<Response>[] = [];
    if (env.RESEND_KEY && env.FROM_EMAIL)
      jobs.push(
        fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + env.RESEND_KEY,
            "Content-Type": "application/json",
            "Idempotency-Key": e.id,
          },
          body: JSON.stringify({
            from: env.FROM_EMAIL,
            to: u.email,
            subject: "Your portal has an update",
            text,
          }),
        }),
      );
    if (env.SMS_ENDPOINT?.startsWith("https://") && env.SMS_KEY && u.phone)
      jobs.push(
        fetch(env.SMS_ENDPOINT, {
          method: "POST",
          headers: {
            Authorization: "Bearer " + env.SMS_KEY,
            "Content-Type": "application/json",
            "Idempotency-Key": e.id,
          },
          body: JSON.stringify({ to: u.phone, text }),
        }),
      );
    if (jobs.length && (await Promise.all(jobs)).every((r) => r.ok))
      await store((db) => {
        byId(db.events, e.id).sent = true;
      });
  }
  return json({ processed: batch.length });
}
export async function integrations(req: Request) {
  const url = new URL(req.url),
    name = url.pathname.split("/").pop();
  if (
    !["pay", "webhook", "document", "media", "reminders"].includes(name || "")
  )
    return null;
  try {
    check(!demo, "Only available in the configured server environment.", 403);
    if (name === "reminders") {
      check(
        env.CRON_SECRET &&
          req.headers.get("authorization") === "Bearer " + env.CRON_SECRET,
      );
      return await processAlerts();
    }
    const post = req.method === "POST";
    if (name === "webhook") {
      check(
        post && hasPay && Number(req.headers.get("content-length")) < 200000,
      );
      const raw = Buffer.from(await req.arrayBuffer());
      check(
        signature(
          raw,
          req.headers.get("paystack-signature") || "",
          env.PAYSTACK_WEBHOOK_SECRET!,
        ),
        "Invalid signature",
        401,
      );
      const event = JSON.parse(raw.toString());
      if (event.event === "charge.success") {
        const ref = z
          .string()
          .regex(/^[\w.-]+$/)
          .parse(event.data.reference);
        const payment = await paystack(
          "transaction/verify/" + encodeURIComponent(ref),
        );
        check(payment.reference === ref);
        await store((db) => verified(db, payment));
      }
      return json({ received: true });
    }
    if (post) origin(req, env.APP_ORIGIN);
    const token = cookie(req);
    const user = await store((db) => actor(db, token));
    check(user);
    rate("files" + user.id, 16);
    if (name === "pay") {
      check(post && hasPay);
      const { id } = await req.json();
      const bill = await store((db) => {
        cleanup(db);
        const b = byId(db.invoices, id);
        check(b.patient === user.id && b.status === "Open");
        b.reference = "AW-" + uid();
        b.attempts = [...(b.attempts || []), b.reference];
        return b;
      });
      const data = await paystack("transaction/initialize", {
        email: user.email,
        amount: bill.amount * 100,
        currency: bill.currency,
        reference: bill.reference,
        callback_url: env.APP_ORIGIN + "/portal/billing",
      });
      check(
        String(data.authorization_url).startsWith(
          "https://checkout.paystack.com/",
        ),
      );
      return json({ url: data.authorization_url });
    }
    const bucket = (await import("firebase-admin/storage"))
      .getStorage(await firebase())
      .bucket();
    if (!post) {
      check(name === "document");
      const file = await store((db) => {
        const m = actor(db, token);
        check(m);
        const e = byId(
          project(db, m, false, hasPay).entries,
          url.searchParams.get("id"),
        );
        check(e.file);
        audit(db, user.id, "read attachment", e.id);
        return e.file;
      });
      const [link] = await bucket.file("reports/" + file).getSignedUrl({
        version: "v4",
        action: "read",
        expires: Date.now() + 60000,
        responseDisposition: "attachment",
      });
      return Response.redirect(link);
    }
    check(
      Number(req.headers.get("content-length")) <= 4000000,
      "File too large.",
      413,
    );
    const bytes = Buffer.from(await req.arrayBuffer()),
      id = uid();
    check(bytes.length <= 4000000);
    if (name === "media") {
      check(
        (isAdmin(user.role) ||
          user.role === "Content Manager" ||
          user.role === "Doctor") &&
          /^image\/(jpeg|png|webp)$/.test(
            req.headers.get("content-type") || "",
          ),
      );
      const sharp = (await import("sharp")).default;
      const clean = await sharp(bytes, { limitInputPixels: 22000000 })
        .resize(2000, 1600, { fit: "inside", withoutEnlargement: true })
        .webp()
        .toBuffer();
      await bucket
        .file("published/" + id + ".webp")
        .save(clean, { contentType: "image/webp" });
      return json({ path: "/media/" + id + ".webp" });
    }
    check(
      user.role === "Laboratory Technician" &&
        bytes.subarray(0, 5).toString() === "%PDF-",
    );
    await bucket
      .file("reports/" + id)
      .save(bytes, { contentType: "application/pdf" });
    return json({ id });
  } catch (e) {
    return error(e);
  }
}
