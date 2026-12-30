import { project, seed, State, Failure } from "./engine";
import { busyTimes, clock, plus } from "./model";
import type { Store } from "./api";
// A fresh hosted install can preview the site without sharing a demo database.
// Never switch a Firebase deployment to test accounts after a connection error.
const mode = process.env.HOSPITAL_MODE;
export const browserDemo =
  (!mode &&
    (Boolean(process.env.VERCEL) || process.env.NODE_ENV === "production") &&
    !process.env.FIREBASE_SERVICE_ACCOUNT &&
    !process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) ||
  (mode === "demo" && Boolean(process.env.VERCEL));
export const demo =
  browserDemo ||
  mode === "demo" ||
  (!mode && !process.env.VERCEL && process.env.NODE_ENV !== "production");
export const hasPay =
  !demo &&
  Boolean(
    process.env.PAYSTACK_SECRET?.startsWith("sk_test_") &&
    process.env.PAYSTACK_WEBHOOK_SECRET &&
    process.env.APP_ORIGIN,
  );
export async function firebase() {
  if (demo || process.env.HOSPITAL_MODE !== "firebase")
    throw new Failure("Configure a hospital environment first.", 503);
  const { initializeApp, getApps, cert, applicationDefault } =
    await import("firebase-admin/app");
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const account = process.env.FIREBASE_SERVICE_ACCOUNT
    ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
    : undefined;
  if (!projectId || (account && account.project_id !== projectId))
    throw new Failure("Firebase project configuration mismatch.", 503);
  const existing = getApps().find((app) => app.name === "[DEFAULT]");
  if (existing && existing.options.projectId !== projectId)
    throw new Failure("Firebase project configuration mismatch.", 503);
  return (
    existing ||
    initializeApp({
      projectId,
      credential: account ? cert(account) : applicationDefault(),
      storageBucket:
        process.env.PRIVATE_BUCKET ||
        process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    })
  );
}
const tables = [
  "doctors",
  "users",
  "appointments",
  "invoices",
  "entries",
  "audit",
  "sessions",
  "events",
] as const;
export const store: Store = async (fn) => {
  if (browserDemo)
    throw new Failure("This preview has no server database.", 503);
  if (demo) {
    const { DatabaseSync } = await import("node:sqlite");
    const sql = new DatabaseSync(process.env.SQLITE_PATH || "alderwell.sqlite");
    try {
      sql.exec(
        "PRAGMA busy_timeout=5000;CREATE TABLE IF NOT EXISTS hospital(id INTEGER PRIMARY KEY, data TEXT NOT NULL);BEGIN IMMEDIATE;",
      );
      const stored = sql.prepare("SELECT data FROM hospital WHERE id=1").get();
      const db: State = stored ? JSON.parse(String(stored.data)) : seed(true),
        before = JSON.stringify(db);
      const result = fn(db),
        after = JSON.stringify(db);
      if (!stored || after !== before)
        sql.prepare("INSERT OR REPLACE INTO hospital VALUES(1,?)").run(after);
      sql.exec("COMMIT");
      return result;
    } finally {
      sql.close();
    }
  }
  const { getFirestore } = await import("firebase-admin/firestore"),
    fs = getFirestore(await firebase());
  return fs.runTransaction(async (tx) => {
    const root = fs.doc("websiteSettings/current"),
      site = await tx.get(root);
    const db = seed(false);
    if (site.exists) Object.assign(db, site.data());
    const snapshots = await Promise.all(
      tables.map((t) => tx.get(fs.collection(t))),
    );
    const prev = new Map<string, string>();
    snapshots.forEach((snap, i) => {
      const t = tables[i];
      Object.assign(db, {
        [t]: snap.docs.map((doc) => {
          const data = doc.data();
          prev.set(doc.ref.path, JSON.stringify(data));
          return data;
        }),
      });
    });
    db.entries.sort((a, b) => b.date.localeCompare(a.date));
    db.audit.sort((a, b) => b.date.localeCompare(a.date));
    // Each occupied quarter-hour also has a deterministic Firestore document.
    // Competing transactions cannot create the same slot for different bookings.
    const beforeSlots = new Set(
      busyTimes(db.appointments.map((a) => ({ ...a, expires: undefined }))),
    );
    const result = fn(db);
    const afterSlots = new Set(busyTimes(db.appointments));
    for (const id of beforeSlots)
      if (!afterSlots.has(id)) tx.delete(fs.doc("appointmentSlots/" + id));
    for (const id of afterSlots)
      if (!beforeSlots.has(id))
        tx.create(fs.doc("appointmentSlots/" + id), {
          id,
          created: new Date().toISOString(),
        });
    const settings = {
      site: db.site,
      ...(db.draft ? { draft: db.draft } : {}),
    };
    if (JSON.stringify(settings) !== JSON.stringify(site.data()))
      tx.set(root, settings);
    for (const t of tables)
      for (const item of db[t]) {
        const path = t + "/" + item.id;
        if (prev.get(path) !== JSON.stringify(item)) tx.set(fs.doc(path), item);
        prev.delete(path);
      }
    for (const path of prev.keys()) tx.delete(fs.doc(path));
    return result;
  });
};
// Public requests never need records, messages, contact data, billing, or sessions.
export async function readPublic() {
  if (browserDemo) return project(seed(true), undefined, true, false);
  if (demo) return store((db) => project(db, undefined, true, false));
  const { getFirestore } = await import("firebase-admin/firestore"),
    fs = getFirestore(await firebase());
  const settings = await fs.doc("websiteSettings/current").get(),
    db = seed(false);
  if (settings.exists) db.site = settings.get("site");
  const today = clock(db.site.zone).slice(0, 10);
  const [doctors, visits] = await Promise.all([
    fs.collection("doctors").where("enabled", "==", true).get(),
    fs
      .collection("appointments")
      .where("day", ">=", today)
      .where("day", "<=", plus(today, 60))
      .select("day", "time", "duration", "status", "doctor", "expires")
      .get(),
  ]);
  db.doctors = doctors.docs.map((s) => s.data() as State["doctors"][number]);
  db.appointments = visits.docs.map(
    (s) => s.data() as State["appointments"][number],
  );
  return project(db, undefined, false, hasPay);
}
export async function identity(token: string) {
  const { getAuth } = await import("firebase-admin/auth");
  const info = await getAuth(await firebase()).verifyIdToken(token, true);
  if (
    !info.email ||
    !info.email_verified ||
    Date.now() / 1000 - info.auth_time > 300
  )
    throw new Failure("Verify your email and sign in again.", 401);
  return {
    id: info.uid,
    name: String(info.name || ""),
    email: info.email,
    mfa: !!info.firebase.sign_in_second_factor,
  };
}
