import {
  applicationDefault,
  cert,
  getApps,
  initializeApp,
} from "firebase-admin/app";

// Vercel accepts both pasted PEMs and the escaped string copied from a JSON file.
function field(raw) {
  return raw
    ?.trim()
    .replace(/^(['"])([\s\S]*)\1$/, "$2")
    .trim();
}

export function serviceAccount(env) {
  const projectId = env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const email = field(env.client_email || env.FIREBASE_CLIENT_EMAIL);
  const pem = field(env.private_key || env.FIREBASE_PRIVATE_KEY);
  if (env.FIREBASE_SERVICE_ACCOUNT) {
    if (email || pem) throw Error("Provide one Firebase credential format.");
    let account;
    try {
      account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
    } catch {
      throw Error("Invalid service account JSON.");
    }
    if (!account?.project_id || (projectId && account.project_id !== projectId))
      throw Error("Firebase project configuration mismatch.");
    return account;
  }
  if (!email && !pem) return undefined;
  if (!email || !pem || !projectId)
    throw Error("Incomplete Firebase service account.");
  if (!email.endsWith("@" + projectId + ".iam.gserviceaccount.com"))
    throw Error("Firebase project configuration mismatch.");
  const privateKey = pem.replace(/\\r\\n|\\n|\r\n?/g, "\n").trim();
  if (
    !privateKey.startsWith("-----BEGIN PRIVATE KEY-----\n") ||
    !privateKey.endsWith("\n-----END PRIVATE KEY-----")
  )
    throw Error("Invalid Firebase private key format.");
  return {
    project_id: projectId,
    client_email: email,
    private_key: privateKey + "\n",
  };
}

export function adminApp() {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const existing = getApps().find((app) => app.name === "[DEFAULT]");
  if (!projectId || (existing && existing.options.projectId !== projectId))
    throw Error("Firebase project configuration mismatch.");
  if (existing) return existing;
  const account = serviceAccount(process.env);
  return initializeApp({
    projectId,
    credential: account ? cert(account) : applicationDefault(),
    storageBucket:
      process.env.PRIVATE_BUCKET ||
      process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  });
}
