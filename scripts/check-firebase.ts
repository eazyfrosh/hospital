// Deployment checks. Auth domain setup requires a one-commit opt-in. Never log keys, account details or patient data.
import { readPublic } from "../lib/storage";
import { adminApp } from "../lib/firebaseAdmin.mjs";
import { deleteApp, type App } from "firebase-admin/app";

const env = process.env;
const active = env.HOSPITAL_MODE === "firebase";
async function checkWeb() {
  const key = env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const project = env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (
    !key ||
    !project ||
    !env.APP_ORIGIN ||
    !env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
  )
    throw Error("Missing Firebase web configuration or APP_ORIGIN.");
  const origin = new URL(env.APP_ORIGIN);
  const url = new URL("https://identitytoolkit.googleapis.com/v1/projects");
  url.searchParams.set("key", key);
  const response = await fetch(url, {
    headers: { Referer: origin.origin + "/" },
    signal: AbortSignal.timeout(8000),
    redirect: "error",
  }).catch(() => {
    throw Error("Firebase Auth configuration check unavailable.");
  });
  if (!response.ok) {
    const code = (await response.json().catch(() => null))?.error?.message;
    const reason = [
      "CONFIGURATION_NOT_FOUND",
      "API_KEY_INVALID",
      "PROJECT_NOT_FOUND",
    ].includes(code)
      ? code
      : "HTTP " + response.status;
    throw Error("Firebase Auth configuration check failed (" + reason + ").");
  }
  const config = await response.json();
  // Identity Toolkit may return the project number instead of its textual ID.
  const appNumber =
    env.NEXT_PUBLIC_FIREBASE_APP_ID?.match(/^1:([0-9]+):web:/)?.[1];
  const matchesNumber =
    appNumber &&
    appNumber === env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID &&
    appNumber === String(config.projectId);
  if (config.projectId !== project && !matchesNumber)
    throw Error("Firebase web project mismatch.");
  if (matchesNumber)
    console.log(
      "Firebase project number matches both the web app and messaging sender.",
    );
  console.log(
    "Firebase Auth accepted the web configuration for the expected project.",
  );
  if (!config.authorizedDomains?.includes(origin.hostname))
    console.warn(
      "Add the APP_ORIGIN hostname to Firebase Auth authorized domains.",
    );
  else console.log("Firebase Auth recognizes the site domain.");
}
// Only report service availability. Avoid logging API response bodies or tokens.
async function inspect(app: App) {
  const token = (await app.options.credential!.getAccessToken()).access_token;
  const project = encodeURIComponent(app.options.projectId!);
  console.log("Firebase Admin credential accepted.");
  async function probe(label: string, url: string) {
    const res = await fetch(url, {
      headers: { Authorization: "Bearer " + token },
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    }).catch(() => null);
    if (!res?.ok) {
      console.warn(
        "Firebase " + label + " check: " + (res?.status ?? "unavailable"),
      );
      return;
    }
    return res.json();
  }
  const [db, auth] = await Promise.all([
    probe(
      "database",
      "https://firestore.googleapis.com/v1/projects/" +
        project +
        "/databases/(default)",
    ),
    probe(
      "sign-in settings",
      "https://identitytoolkit.googleapis.com/admin/v2/projects/" +
        project +
        "/config",
    ),
  ]);
  if (db)
    console.log(
      "Firebase default database:",
      db.databaseEdition || "unspecified",
      db.type,
    );
  if (auth) {
    // Add only the verified production hostname on a deliberately selected build.
    const host = new URL(env.APP_ORIGIN!).hostname;
    if (
      env.VERCEL_ENV === "production" &&
      env.VERCEL_GIT_COMMIT_SHA &&
      env.FIREBASE_DOMAIN_SETUP === host + "@" + env.VERCEL_GIT_COMMIT_SHA &&
      Array.isArray(auth.authorizedDomains) &&
      !auth.authorizedDomains.includes(host)
    ) {
      const result = await fetch(
        "https://identitytoolkit.googleapis.com/admin/v2/projects/" +
          project +
          "/config?updateMask=authorizedDomains",
        {
          method: "PATCH",
          headers: {
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            authorizedDomains: [...auth.authorizedDomains, host],
          }),
          signal: AbortSignal.timeout(10000),
          redirect: "error",
        },
      );
      if (result.ok && (await result.json()).authorizedDomains?.includes(host))
        console.log("Firebase added the production domain.");
      else console.warn("Firebase domain setup failed:", result.status);
    }
    console.log(
      "Firebase email/password sign-in:",
      auth.signIn?.email?.enabled ? "enabled" : "disabled",
    );
  }
  if (db?.type === "FIRESTORE_NATIVE") {
    const { getSecurityRules } = await import("firebase-admin/security-rules");
    const rules = await getSecurityRules(app)
      .getFirestoreRuleset()
      .catch(() => null);
    const source = rules?.source
      .map((f) => f.content.replace(/\/\/[^\n]*/g, ""))
      .join(" ");
    const grants = source?.match(/\ballow\b[^;]*;/g);
    console.log(
      "Firebase client rules:",
      !rules
        ? "unavailable to service account"
        : grants?.length && grants.every((g) => /:\s*if\s+false\s*;/.test(g))
          ? "deny direct access"
          : "review required",
    );
    if (active && rules && !grants?.every((g) => /:\s*if\s+false\s*;/.test(g)))
      throw Error("Review deployed Firestore rules before activation.");
  }
  return db;
}
async function check() {
  if (!active && !(env.VERCEL && env.NEXT_PUBLIC_FIREBASE_PROJECT_ID)) return;
  try {
    await checkWeb();
  } catch (err) {
    console.warn(
      err instanceof Error ? err.message : "Web configuration unavailable.",
    );
    if (active)
      throw Error("Check Firebase Authentication and the web app settings.");
  }
  if (
    !active &&
    !(
      env.private_key ||
      env.FIREBASE_PRIVATE_KEY ||
      env.FIREBASE_SERVICE_ACCOUNT
    )
  )
    return;
  const app = adminApp();
  try {
    const db = await inspect(app);
    if (!active) {
      if (db?.type === "FIRESTORE_NATIVE") {
        const { getFirestore } = await import("firebase-admin/firestore");
        await getFirestore(app).doc("websiteSettings/current").get();
        console.log("Firebase Firestore read passed in isolated build check.");
      }
      return;
    }
    // Older profiles and visits store a fee without a currency. Never silently
    // reprice them when deploying a new site currency.
    const { getFirestore } = await import("firebase-admin/firestore");
    const fs = getFirestore(app);
    const settings = await fs.doc("websiteSettings/current").get();
    const view = await readPublic();
    if (
      settings.exists &&
      settings.get("site.currency") !== view.site.currency
    ) {
      for (const table of ["doctors", "appointments"]) {
        if (!(await fs.collection(table).select().limit(1).get()).empty) {
          console.error("Existing fees need review before switching to USD.");
          throw Error("Review saved fees.");
        }
      }
    }
    console.log("Hospital billing currency:", view.site.currency);
    if (!view.doctors.length)
      console.warn("The Firebase directory has no enabled doctors yet.");
    console.log("Hospital public Firestore queries passed.");
  } finally {
    await deleteApp(app);
  }
}
check().catch((err) => {
  const reason = err instanceof Error ? err.message : "";
  if (
    [
      "Invalid Firebase private key format.",
      "Firebase project configuration mismatch.",
      "Incomplete Firebase service account.",
      "Provide one Firebase credential format.",
    ].includes(reason)
  )
    console.error(reason);
  console.error(
    "Firebase preflight failed. Verify the project, server identity and Firestore access before deployment.",
  );
  if (active) process.exitCode = 1;
});
