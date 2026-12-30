import { initializeApp, cert, applicationDefault } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { randomUUID } from "node:crypto";
const {
  STAFF_UID: id,
  STAFF_ROLE: role,
  STAFF_EMAIL: email,
  FIREBASE_SERVICE_ACCOUNT: key,
  HOSPITAL_MODE,
} = process.env;
if (
  HOSPITAL_MODE !== "firebase" ||
  !id ||
  !email ||
  ![
    "Super Administrator",
    "Hospital Administrator",
    "Nurse",
    "Doctor",
    "Receptionist",
    "Laboratory Technician",
    "Pharmacist",
    "Billing Officer",
    "Content Manager",
  ].includes(role)
)
  throw Error(
    "Set the verified Firebase UID, account email and allowed staff role in the staging environment.",
  );
const app = initializeApp({
  credential: key ? cert(JSON.parse(key)) : applicationDefault(),
});
const auth = getAuth(app),
  fs = getFirestore(app);
const u = await auth.getUser(id);
if (
  u.disabled ||
  u.email !== email ||
  !u.emailVerified ||
  !u.multiFactor?.enrolledFactors.some((x) => x.factorId === "totp")
)
  throw Error(
    "Active account, matching verified email and TOTP enrollment required.",
  );
const date = new Date().toISOString(),
  event = randomUUID();
await fs.runTransaction(async (tx) => {
  const ref = fs.doc("users/" + id);
  if ((await tx.get(ref)).exists)
    throw Error(
      "Refusing to promote or overwrite an existing hospital identity. Provision a fresh staff-only identity.",
    );
  if (role === "Doctor" && !(await tx.get(fs.doc("doctors/" + id))).exists)
    throw Error("Match the Firebase UID to the doctor profile ID first.");
  tx.create(ref, {
    id,
    role,
    name: u.displayName || role,
    email,
    phone: "",
    registered: date,
    enabled: true,
  });
  tx.create(fs.doc("audit/" + event), {
    id: event,
    user: "provisioning",
    date,
    action: "staff created",
    target: id,
  });
});
console.log("Staff identity provisioned.");
