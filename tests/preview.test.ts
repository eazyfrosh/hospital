import test from "node:test";
import assert from "node:assert/strict";
import { preview } from "../lib/preview";

test("fresh Vercel install serves public data without SQLite or Firebase and refuses server writes", async () => {
  process.env.VERCEL = "1";
  delete process.env.HOSPITAL_MODE;
  delete process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  delete process.env.FIREBASE_SERVICE_ACCOUNT;
  const { GET, POST } = await import("../app/api/[...route]/route");
  const url = "https://example.test/api/";
  const response = await GET(new Request(url + "view"));
  assert.equal(response.status, 200);
  const { view } = await response.json();
  assert.ok(view.demo && view.doctors.length && !view.pay);
  assert.deepEqual(view.users, []);
  assert.deepEqual(view.appointments, []);
  assert.equal((await GET(new Request(url + "view?portal=1"))).status, 403);
  assert.equal(
    (await POST(new Request(url + "login", { method: "POST" }))).status,
    403,
  );
});

test("demo sessions survive refresh, stay in one tab and never appear in public views", async () => {
  const tabs = new Map<string, string>();
  let tab = "first";
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: {
      getItem: () => tabs.get(tab) ?? null,
      setItem: (_: string, data: string) => tabs.set(tab, data),
    },
  });
  const current = async () => (await preview("view", {}, "1").json()).view.user;
  assert.equal(preview("login", { role: "Patient" }).status, 200);
  assert.equal((await current()).role, "Patient");
  assert.equal((await preview("view", {}).json()).view.user, undefined);
  tab = "second";
  assert.equal(await current(), undefined);
  preview("login", { role: "Super Administrator" });
  assert.equal((await current()).role, "Super Administrator");
  tab = "first";
  assert.equal((await current()).role, "Patient");
  preview("logout", {});
  assert.equal(await current(), undefined);
});
