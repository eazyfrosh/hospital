import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  seed,
  apply,
  project,
  cleanup,
  entry,
  normalizeCurrency,
} from "../lib/engine";
import { signature, verified } from "../lib/integrations";
import { days, money, slots } from "../lib/model";
import { handle } from "../lib/api";
import { storage } from "./demo-store";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
function fixture() {
  const db = seed(true),
    u = db.users.find((u) => u.id === "p0")!,
    d = db.doctors[0];
  const view = project(db, u, true, false),
    day = days(d, view)[12],
    time = slots(d, day, view)[2];
  const x = {
    doctor: d.id,
    type: "In person",
    day,
    time,
    name: "Test Patient",
    phone: "555-0102",
    consent: true,
  };
  return { db, u, d, x, view };
}
test("role access, unreleased records and ownership", () => {
  const { db, u } = fixture();
  entry(db, "Record", "p0", "d0", "d0", "not ready", "Draft");
  for (const user of db.users.filter((x) => x.id !== "d0")) {
    const rows = project(db, user, true, false).entries.filter(
      (x) => x.kind === "Record",
    );
    assert.equal(rows.length, user.id === u.id ? 1 : 0);
    assert(!rows.some((e) => e.status === "Draft"));
  }
  assert.throws(() =>
    apply(db, u, "clinical", { patient: "p0", kind: "Record", body: "Sample" }),
  );
  assert.throws(() =>
    apply(db, u, "status", {
      id: db.appointments.find((a) => a.patient === "p2")!.id,
      status: "Cancelled",
    }),
  );
  assert.throws(() =>
    apply(db, u, "account", { id: u.id, role: "Super Administrator" }),
  );
});
test("booking, duplicate rejection, move, cancel and reuse", () => {
  const { db, u, d, x, view } = fixture();
  const id = apply(db, u, "book", x);
  assert.throws(() => apply(db, u, "book", x), /unavailable/);
  const moved = apply(db, u, "move", {
    ...x,
    id,
    time: slots(d, x.day, view)[3],
  });
  assert.equal(db.appointments.find((a) => a.id === id)?.status, "Rescheduled");
  apply(db, u, "status", { id: moved, status: "Cancelled" });
  assert.equal(db.invoices.find((b) => b.visit === moved)?.status, "Void");
  assert.ok(apply(db, u, "book", x));
});
test("form validation, consent, days off and duration changes", () => {
  const { db, u, d, x, view } = fixture();
  assert.throws(() => apply(db, u, "book", { ...x, phone: "" }));
  assert.throws(() => apply(db, u, "book", { ...x, consent: false }));
  d.holidays = x.day;
  assert.throws(() => apply(db, u, "book", x));
  d.holidays = "";
  apply(db, u, "book", x);
  d.duration = 60;
  assert(
    !slots(d, x.day, {
      ...view,
      busy: project(db, u, true, false).busy,
    }).includes(x.time),
  );
});
test("expired slot reservations release the slot", () => {
  const { db, u, x } = fixture();
  db.site.prepay = true;
  apply(db, u, "book", x);
  assert.equal(db.appointments[0].status, "Held");
  db.appointments[0].expires = 1;
  cleanup(db);
  assert.equal(db.appointments[0].status, "Cancelled");
  apply(db, u, "book", x);
});
test("CMS publication is separate from draft editing", () => {
  const { db } = fixture(),
    m = db.users.find((x) => x.role === "Content Manager")!,
    site = { ...db.site, name: "New Hospital" };
  apply(db, m, "site", { site });
  assert.notEqual(db.site.name, site.name);
  apply(db, m, "site", { site, publish: true });
  assert.equal(db.site.name, site.name);
});
test("payment verification, duplicate handling and signature", () => {
  const { db, u, x } = fixture();
  apply(db, u, "book", x);
  const b = db.invoices[0];
  b.reference = "demo-a";
  const p = {
    reference: b.reference,
    status: "success",
    currency: b.currency,
    amount: b.amount * 100,
  };
  assert.throws(() => verified(db, { ...p, amount: 1 }));
  assert.throws(() => verified(db, { ...p, currency: "EUR" }));
  verified(db, p);
  verified(db, p);
  assert.equal(db.audit.filter((e) => e.action === "settled").length, 1);
  const raw = Buffer.from(JSON.stringify(p)),
    t = Math.floor(Date.now() / 1000),
    secret = "synthetic",
    h =
      "t=" +
      t +
      ",v1=test:" +
      createHmac("sha512", secret)
        .update(t + ".")
        .update(raw)
        .digest("hex");
  assert(signature(raw, h, secret));
  assert(!signature(Buffer.from("other"), h, secret));
  assert(!signature(raw, h.replace(String(t), "5"), secret));
  assert.throws(() => apply(db, u, "payDemo", { id: b.id }, false));
});
test("authentication and origin enforcement", async () => {
  const { db } = fixture();
  const send = (action: string, origin: string) =>
    handle(
      new Request("https://demo.test/api/" + action, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: origin },
        body: "{}",
      }),
      { demo: false, pay: false, store: async (fn) => fn(db) },
    );
  assert.equal((await send("book", "https://demo.test")).status, 401);
  assert.equal((await send("book", "https://other.test")).status, 403);
  assert.equal((await send("login", "https://demo.test")).status, 403);
});
test("two simultaneous reservations across sessions get one winner", async () => {
  const sql = new DatabaseSync(":memory:");
  sql.exec(readFileSync("drizzle/0000_hospital.sql", "utf8"));
  const store = storage({
    prepare(s: string) {
      const q = sql.prepare(s);
      let args: (string | number)[] = [];
      return {
        bind(...x) {
          args = x;
          return this;
        },
        async first() {
          return (q.get(...args) as { revision: number; data: string }) || null;
        },
        async run() {
          return { meta: { changes: Number(q.run(...args).changes) } };
        },
      };
    },
  });
  const { x } = fixture();
  const results = await Promise.allSettled(
    ["p0", "p1"].map((id) =>
      store((db) =>
        apply(
          db,
          db.users.find((u) => u.id === id)!,
          "book",
          x,
        ),
      ),
    ),
  );
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  sql.close();
});
test("laboratory submissions stay private until reviewed and released", () => {
  const { db, u } = fixture(),
    doctor = db.users.find((x) => x.id === "d0")!,
    tech = db.users.find((x) => x.role === "Laboratory Technician")!;
  const id = apply(db, doctor, "clinical", {
    patient: u.id,
    kind: "Laboratory",
    body: "Synthetic order",
    assignee: tech.id,
  });
  const result = apply(db, tech, "update", { id, body: "Synthetic report" });
  const visible = () =>
    project(db, u, true, false).entries.find((x) => x.id === result);
  assert(!visible());
  assert.throws(() => apply(db, u, "update", { id: result }));
  apply(db, doctor, "update", { id: result });
  assert(visible());
});
test("clinical history and atomic allocation of beds", () => {
  const { db, u } = fixture(),
    doctor = db.users.find((x) => x.id === "d0")!,
    nurse = db.users.find((x) => x.role === "Nurse")!;
  const initial = apply(db, doctor, "clinical", {
    patient: u.id,
    kind: "Record",
    body: "First version",
  });
  const revised = apply(db, doctor, "clinical", {
    patient: u.id,
    kind: "Record",
    body: "Revised version",
    previous: initial,
  });
  assert.equal(db.entries.find((e) => e.id === revised)?.previous, initial);
  assert(!project(db, u, true, false).entries.find((e) => e.id === initial));
  const bed = db.entries.find((e) => e.kind === "Bed")!.id;
  apply(db, nurse, "resource", { kind: "Admission", bed, patient: u.id });
  assert.throws(() =>
    apply(db, nurse, "resource", { kind: "Admission", bed, patient: "p1" }),
  );
});

test("USD settings override stale drafts while issued invoice amounts stay intact", () => {
  const { db } = fixture();
  const admin = db.users.find((u) => u.role === "Super Administrator")!;
  db.site.currency = "EUR";
  db.draft = { ...db.site };
  db.invoices[0].currency = "EUR";
  const old = structuredClone(db.invoices[0]);
  normalizeCurrency(db);
  assert.equal(db.site.currency, "USD");
  assert.equal(db.draft.currency, "USD");
  assert.deepEqual(db.invoices[0], old);
  assert.throws(() =>
    apply(db, admin, "site", { site: { ...db.site, currency: "EUR" } }),
  );
});

test("consultations, billing and payment verification use USD and exact cents", () => {
  const { db, u, x, d } = fixture();
  const admin = db.users.find((u) => u.role === "Super Administrator")!;
  assert.equal(money(d.fee, db.site), "$20.00");
  apply(db, admin, "doctor", { ...d, fee: 19.99 });
  apply(db, u, "book", x);
  assert.equal(db.invoices[0].currency, "USD");
  assert.equal(db.invoices[0].amount, 19.99);
  const invoice = { patient: u.id, title: "Sample", amount: 1.15 };
  assert.throws(() =>
    apply(db, admin, "invoice", { ...invoice, amount: 1.155 }),
  );
  apply(db, admin, "invoice", invoice);
  const bill = db.invoices[0];
  assert.equal(bill.currency, "USD");
  bill.reference = "demo-cents";
  verified(db, {
    reference: bill.reference,
    currency: "USD",
    status: "success",
    amount: 115,
  });
  assert.ok(bill.paidAt);
});
