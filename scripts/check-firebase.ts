// Read-only deployment checks. Never log keys, account details or patient data.
import { firebase, readPublic } from "../lib/storage";
import { deleteApp } from "firebase-admin/app";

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
  if (!active) {
    console.log("Hospital demo mode. No Firestore reads or writes.");
    return;
  }
  const app = await firebase();
  try {
    const view = await readPublic();
    if (!view.doctors.length)
      console.warn("The Firebase directory has no enabled doctors yet.");
    console.log("Hospital public Firestore queries passed.");
  } finally {
    await deleteApp(app);
  }
}
check().catch(() => {
  console.error(
    "Firebase preflight failed. Verify the project, server identity and Firestore access before deployment.",
  );
  process.exitCode = 1;
});
