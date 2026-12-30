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

import { serviceAccount } from "../lib/firebaseAdmin.mjs";
test("Vercel fields support quoted JSON lines and multiline PEMs", () => {
  const project = "expected-project";
  const email = "service@" + project + ".iam.gserviceaccount.com";
  const pem =
    "-----BEGIN PRIVATE KEY-----\ntest-fixture\n-----END PRIVATE KEY-----\n";
  for (const key of [pem, pem.replaceAll("\n", "\\n"), JSON.stringify(pem)]) {
    const env = {
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: project,
      client_email: email,
      private_key: key,
    };
    assert.deepEqual(serviceAccount(env), {
      project_id: project,
      client_email: email,
      private_key: pem,
    });
    assert.throws(
      () => serviceAccount({ ...env, private_key: "" }),
      /Incomplete/,
    );
    assert.throws(
      () =>
        serviceAccount({
          ...env,
          client_email: "test@unrelated.iam.gserviceaccount.com",
        }),
      /mismatch/,
    );
    assert.throws(
      () => serviceAccount({ ...env, private_key: "invalid" }),
      /format/,
    );
  }
});
