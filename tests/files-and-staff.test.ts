import { test } from "node:test";
import assert from "node:assert/strict";
import { seed, apply, project } from "../lib/engine";
import { runAction } from "../lib/api";
import { saveFile, serveFile } from "../lib/files";

test("staff login uses the verified identity and the stored role", () => {
  const db = seed(true);
  const staff = db.users.find((u) => u.role === "Doctor")!;
  const login = (email: string) =>
    runAction(
      db,
      { demo: false, pay: false },
      "",
      "login",
      { role: "Super Administrator" },
      null,
      { id: staff.id, name: staff.name, email },
    );
  assert.equal(login(staff.email).result.view.user?.role, "Doctor");
  assert.throws(() => login("wrong@example.test"), /email does not match/);
  staff.enabled = false;
  assert.throws(() => login(staff.email), /unavailable/);
});

test("new patient cannot request a staff role through sign-in", () => {
  const db = seed(false);
  const { result } = runAction(
    db,
    { demo: false, pay: false },
    "",
    "login",
    { role: "Super Administrator", consent: true },
    null,
    { id: "new", email: "new@example.test", name: "Test" },
  );
  assert.equal(result.view.user?.role, "Patient");
});

test("report and media IDs cannot select paths or URLs", async () => {
  for (const id of [
    "../reports/test.pdf",
    "https://example.test/",
    "bad.webp",
    "",
  ]) {
    await assert.rejects(serveFile("image", id), { name: "ZodError" });
    await assert.rejects(saveFile("report", id, Buffer.from("test")), {
      name: "ZodError",
    });
  }
});

test("released attachments are only visible to the intended patient", () => {
  const db = seed(true);
  const doctor = db.users.find((u) => u.id === "d0")!;
  const tech = db.users.find((u) => u.role === "Laboratory Technician")!;
  const id = apply(db, doctor, "clinical", {
    patient: "p0",
    kind: "Laboratory",
    body: "Sample",
    assignee: tech.id,
  });
  const file = crypto.randomUUID();
  const entry = apply(db, tech, "update", { id, body: "Sample report", file });
  const canRead = (uid: string) =>
    project(
      db,
      db.users.find((u) => u.id === uid),
      false,
      false,
    ).entries.some((e) => e.id === entry && e.file === file);
  assert(!canRead("p0"));
  assert(canRead("d0"));
  apply(db, doctor, "update", { id: entry });
  assert(canRead("p0"));
  assert(!canRead("p1"));
  assert(!canRead("anonymous"));
});
