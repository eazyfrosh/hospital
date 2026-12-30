import { test } from "node:test";
import assert from "node:assert/strict";
test("a mismatched Admin project cannot serve another hospital or enable demo users", async () => {
  process.env.VERCEL = "1";
  process.env.HOSPITAL_MODE = "firebase";
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = "expected-project";
  process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({
    project_id: "different-project",
  });
  const { demo, browserDemo, firebase } = await import("../lib/storage");
  assert.equal(demo, false);
  assert.equal(browserDemo, false);
  await assert.rejects(firebase(), /project configuration mismatch/);
});
