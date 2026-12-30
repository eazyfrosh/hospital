import { z } from "zod";
import {
  State,
  apply,
  check,
  cleanup,
  Failure,
  project,
  uid,
  audit,
  notify,
  stamp,
  byId,
} from "./engine";
import { User, roles } from "./model";
export type Store = <T>(fn: (db: State) => T) => Promise<T>;
export type Identity = {
  id: string;
  email: string;
  name: string;
  mfa: boolean;
};
export type Env = {
  store: Store;
  demo: boolean;
  pay: boolean;
  identity?: (t: string) => Promise<Identity>;
  origin?: string;
};
export const cookie = (request: Request) =>
  request.headers.get("cookie")?.match(/(?:^|;\s*)aw_session=([^;]+)/)?.[1] ||
  "";
export function actor(db: State, token: string) {
  const s = db.sessions.find((x) => x.id === token && x.expires > Date.now());
  return db.users.find((u) => u.id === s?.uid && u.enabled);
}
const rates = new Map<string, number[]>();
export function rate(key: string, limit = 80) {
  const now = Date.now(),
    a = (rates.get(key) || []).filter((t) => t > now - 60000);
  check(a.length < limit, "Too many requests. Try again in a minute.", 429);
  a.push(now);
  if (rates.size > 2000) rates.clear();
  rates.set(key, a);
}
export const json = (result: unknown, status = 200, cookie?: string) =>
  Response.json(result, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
      ...(cookie ? { "Set-Cookie": cookie } : {}),
    },
  });
export function error(e: unknown) {
  if (e instanceof z.ZodError)
    return json(
      {
        error:
          "Check your input. " +
          (e.issues[0].path.join(".") || "Form") +
          " — " +
          e.issues[0].message,
      },
      400,
    );
  return e instanceof Failure
    ? json({ error: e.message }, e.code)
    : json({ error: "Request unavailable. Please try again." }, 503);
}
export function origin(request: Request, expected?: string) {
  const o = request.headers.get("origin");
  check(
    o &&
      (o === (expected || new URL(request.url).origin) ||
        (!expected && new URL(o).host === request.headers.get("host"))),
    "Invalid request origin.",
    403,
  );
}
// Shared rules for server transactions and isolated, synthetic browser previews.
export function runAction(
  db: State,
  env: Pick<Env, "demo" | "pay">,
  token: string,
  endpoint: string,
  x: Record<string, unknown>,
  portal: string | null,
  identity?: Identity,
) {
  cleanup(db);
  let me = actor(db, token),
    session: string | undefined,
    target = "";
  if (endpoint === "login" || endpoint === "logout") {
    db.sessions = db.sessions.filter((t) => t.id !== token);
    if (endpoint === "logout") {
      if (me) audit(db, me.id, "logout");
      me = undefined;
      session = "";
    } else {
      if (env.demo) {
        const role = z.enum(roles).parse(x.role);
        me = x.id
          ? byId(db.users, x.id)
          : db.users.find((u) => u.role === role && u.enabled);
        check(me?.role === role);
      } else {
        check(identity);
        me = db.users.find((u) => u.id === identity.id);
        if (!me) {
          check(
            x.consent === true,
            "Please agree to the privacy notice first.",
            400,
          );
          me = {
            id: identity.id,
            name: identity.name || "Patient",
            email: identity.email,
            role: "Patient",
            phone: "",
            registered: stamp(),
            consent: stamp(),
            enabled: true,
          };
          db.users.push(me);
          notify(db, me.id, "Welcome. Your portal account is ready.");
        }
        check(
          me.role === "Patient" || identity.mfa,
          "Staff sign-in requires a second factor.",
          403,
        );
      }
      check(me?.enabled, "Account unavailable.", 403);
      session = uid() + uid();
      db.sessions.push({
        id: session,
        uid: me.id,
        expires: Date.now() + 3600000,
      });
      audit(db, me.id, "login");
    }
  } else if (endpoint !== "view") {
    check(me, "Sign in to continue.", 401);
    target = apply(db, me, endpoint, x, env.demo, env.pay);
  }
  if (me && endpoint === "view" && portal === "1")
    audit(db, me.id, "portal read");
  return {
    session,
    result: {
      view: project(
        db,
        endpoint === "view" && portal === null ? undefined : me,
        env.demo,
        env.pay,
      ),
      target,
    },
  };
}

export async function handle(request: Request, env: Env) {
  try {
    const url = new URL(request.url),
      token = cookie(request),
      post = request.method === "POST";
    const action = url.pathname.split("/").pop() || "";
    const endpoint = post ? action : "view";
    if (post) {
      origin(request, env.origin);
      check(
        request.headers.get("content-type")?.startsWith("application/json"),
      );
      check(
        Number(request.headers.get("content-length")) < 350000,
        "Request too large.",
        413,
      );
    }
    rate(
      (request.headers.get("cf-connecting-ip") ||
        request.headers.get("x-real-ip") ||
        "local") + (post ? "write" : "read"),
      post ? 60 : 200,
    );
    const raw = post ? await request.text() : "{}";
    check(raw.length < 350000, "Request too large.", 413);
    const x = z.record(z.string(), z.unknown()).parse(JSON.parse(raw));
    const identity =
      endpoint === "login" && !env.demo && env.identity
        ? await env.identity(z.string().parse(x.token))
        : undefined;
    const output = await env.store((db) =>
      runAction(
        db,
        env,
        token,
        endpoint,
        x,
        url.searchParams.get("portal"),
        identity,
      ),
    );
    const set =
      output.session !== undefined
        ? "aw_session=" +
          output.session +
          "; HttpOnly; Path=/; SameSite=Lax; Max-Age=" +
          (output.session ? 3600 : 0) +
          (url.protocol === "https:" || env.origin?.startsWith("https:")
            ? "; Secure"
            : "")
        : undefined;
    return json(output.result, 200, set);
  } catch (e) {
    if (e instanceof Failure && [401, 403].includes(e.code))
      console.warn("access denied", request.method, e.code);
    return error(e);
  }
}
export async function newIdentity(
  id: string,
  email: string,
  name: string,
  mfa: boolean,
): Promise<Identity> {
  return { id, email, name, mfa };
}
export type { User };
