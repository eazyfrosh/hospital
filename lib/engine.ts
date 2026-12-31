import { z } from "zod";
import {
  Appointment,
  Audit,
  Doctor,
  Entry,
  Invoice,
  Site,
  User,
  View,
  busyTimes,
  clock,
  currency,
  defaultSite,
  initialDoctors,
  isAdmin,
  plus,
  roles,
  slots,
  visits,
} from "./model";
export type State = {
  site: Site;
  draft?: Site;
  doctors: Doctor[];
  users: User[];
  appointments: Appointment[];
  invoices: Invoice[];
  entries: Entry[];
  audit: Audit[];
  sessions: { id: string; uid: string; expires: number }[];
  events: { id: string; uid: string; sent: boolean }[];
};
// Apply the hospital currency to saved settings, never to issued invoices.
export function normalizeCurrency(db: State, demo = false) {
  if (demo && db.site.currency !== currency) {
    // Only the fictional preview used these four hardcoded sample prices.
    const sample = (fee: number) =>
      [20000, 25000, 30000, 35000].includes(fee) ? fee / 1000 : fee;
    for (const doctor of db.doctors) doctor.fee = sample(doctor.fee);
    for (const visit of db.appointments) visit.fee = sample(visit.fee);
    for (const bill of db.invoices) {
      if (bill.currency === currency) continue;
      bill.amount = sample(bill.amount);
      bill.currency = currency;
    }
  }
  db.site.currency = currency;
  if (db.draft) db.draft.currency = currency;
}
export const uid = () => crypto.randomUUID();
export const stamp = () => new Date().toISOString();
export class Failure extends Error {
  constructor(
    message: string,
    public code = 400,
  ) {
    super(message);
  }
}
export function check<T>(
  x: T,
  msg = "You do not have access to this item.",
  code = 403,
): asserts x is NonNullable<T> & {} {
  if (!x) throw new Failure(msg, code);
}
export const required = z.string().trim().min(1).max(500);
const date = z.iso.date();
const asset = z.string().regex(/^\/(media\/[\w.-]+|mark\.svg)$/);
const topic = z.object({
  id: required.regex(/^[\w-]+$/),
  name: required,
  description: z.string().trim().min(1).max(5000),
  image: asset,
});
const hour = z.number().int().min(0).max(24);
const amount = z.number().positive().max(10000000).multipleOf(0.01);
const docSchema = topic
  .extend({
    qualification: required,
    years: z.number().int().min(0).max(80),
    languages: required,
    fee: amount,
    location: required,
    department: required,
    start: hour,
    end: hour,
    duration: z.number().int().multipleOf(15).min(15).max(180),
    days: required.regex(/^[0-6](,[0-6])*$/),
    holidays: z
      .string()
      .max(1000)
      .refine(
        (v) =>
          !v || v.split(",").every((x) => date.safeParse(x.trim()).success),
      ),
    types: z.array(z.enum(visits)).min(1),
    enabled: z.boolean(),
    approval: z.boolean(),
  })
  .refine((d) => d.start < d.end);
const color = z.string().regex(/^#[a-f0-9]{6}$/i);
const siteSchema = z
  .object({
    name: required,
    logo: asset,
    hero: asset,
    accent: color,
    navy: color,
    headline: required,
    second: required,
    subtitle: required,
    phone: required,
    email: z.email(),
    emergency: required,
    hours: required,
    insurers: required,
    footer: required,
    seo: required,
    news: required,
    nav: required,
    sections: required,
    open: hour,
    close: hour,
    prepay: z.boolean(),
    zone: required.refine((s) => {
      try {
        clock(s);
        return true;
      } catch {
        return false;
      }
    }),
    currency: z.literal(currency),
    departments: z.array(topic).min(1),
    locations: z.array(topic).min(1),
    articles: z.array(topic),
    faqs: z.array(topic),
  })
  .refine((x) => x.open < x.close);
export function entry(
  db: State,
  kind: string,
  patient: string,
  doctor: string,
  author: string,
  body: string,
  status = "Released",
  extra: Partial<Entry> = {},
) {
  const e: Entry = {
    id: uid(),
    kind,
    patient,
    doctor,
    author,
    body,
    status,
    date: stamp(),
    ...extra,
  };
  db.entries.unshift(e);
  return e;
}
export function notify(db: State, id: string, body: string) {
  if (!id) return;
  const n = entry(db, "Notification", id, "", "system", body);
  if (db.users.some((x) => x.id === id && x.alerts))
    db.events.push({ uid: id, id: n.id, sent: false });
}
export function seed(demo: boolean): State {
  const db: State = {
    site: structuredClone(defaultSite),
    doctors: demo ? structuredClone(initialDoctors) : [],
    appointments: [],
    invoices: [],
    users: [],
    entries: [],
    sessions: [],
    audit: [],
    events: [],
  };
  if (!demo) return db;
  const now = clock(db.site.zone);
  const add = (id: string, name: string, role: User["role"]) =>
    db.users.push({
      id,
      name,
      email: id + "@example.test",
      phone: "",
      registered: plus(now, -(id.charCodeAt(1) % 12)) + "T08:00:00Z",
      enabled: true,
      role,
    });
  db.doctors.forEach((d) => add(d.id, d.name, "Doctor"));
  roles.forEach((r, i) => {
    if (i >= 2) add("u" + i, r, r);
  });
  [
    "Ayo Lawson",
    "Maya Thomas",
    "Noah Morgan",
    "Ada Park",
    "Olivia Cole",
    "Alex Kai",
    "Daniel Luis",
  ].forEach((name, i) => add("p" + i, name, "Patient"));
  for (let i = 0; i < 29; i++) {
    const patient = "p" + (i % 7),
      doctor = "d" + (i % 6),
      day = plus(
        now,
        i < 24 ? -1 - ((i * i + 3 * i + Math.floor(i / 4)) % 12) : i - 21,
      ),
      type = i === 24 ? "Virtual" : "In person",
      id = "AW-" + (81000 + i);
    const status =
      i < 24
        ? i % 5
          ? "Completed"
          : "Cancelled"
        : i === 26
          ? "Pending"
          : "Confirmed";
    const d = db.doctors[i % 6];
    db.appointments.push({
      id,
      doctor,
      patient,
      day,
      time: i < 12 ? "09:00" : "11:00",
      duration: 30,
      status,
      type,
      fee: d.fee,
    });
    if (status !== "Cancelled")
      db.invoices.push({
        id: "INV-" + i,
        patient,
        visit: id,
        title: "Consultation",
        amount: d.fee,
        currency,
        status: i < 24 ? "Demo paid" : "Open",
        ...(i < 24 ? { paidAt: day + "T09:00:00Z" } : {}),
      });
  }
  db.appointments[24].patient = "p0";
  db.invoices.find((i) => i.visit === "AW-81024")!.patient = "p0";
  entry(
    db,
    "Record",
    "p0",
    "d0",
    "d0",
    "Routine visit summary • follow-up discussed. Synthetic training entry.",
  );
  entry(
    db,
    "Laboratory",
    "p0",
    "d0",
    "d0",
    "Example report • specimen processed. No clinical values in this demonstration.",
  );
  entry(
    db,
    "Message",
    "p0",
    "d0",
    "d0",
    "Your visit summary is available in Records.",
  );
  entry(db, "Stock", "", "", "u2", "Clinical supplies", "24");
  entry(db, "Bed", "", "", "u2", "East ward · Room 2 · Bed A", "Available");
  notify(db, "p0", "Your demonstration account is ready.");
  return db;
}
export function cleanup(db: State) {
  db.sessions = db.sessions.filter((x) => x.expires > Date.now());
  for (const a of db.appointments)
    if (a.status === "Held" && Number(a.expires) <= Date.now()) {
      a.status = "Cancelled";
      closeBill(db, a);
    }
}
function closeBill(db: State, a: Appointment) {
  const bill = db.invoices.find((i) => i.visit === a.id);
  if (bill)
    bill.status =
      bill.status === "Open"
        ? "Void"
        : bill.status.includes("paid") || bill.status === "Paid"
          ? "Refund requested"
          : bill.status;
}
const doctorOwns = (db: State, d: string, p: string) =>
  db.appointments.some(
    (a) =>
      a.doctor === d &&
      a.patient === p &&
      ["Confirmed", "Completed", "Checked In", "In Progress"].includes(
        a.status,
      ),
  );
export function project(
  db: State,
  me: User | undefined,
  demo: boolean,
  pay: boolean,
): View {
  const r = me?.role || "",
    id = me?.id,
    admin = isAdmin(r),
    doctor = r === "Doctor",
    patient = r === "Patient",
    reception = r === "Receptionist",
    lab = r === "Laboratory Technician",
    pharm = r === "Pharmacist",
    nurse = r === "Nurse",
    billing = r === "Billing Officer",
    cms = admin || r === "Content Manager";
  const v: View = {
    site: db.site,
    doctors: db.doctors.filter((d) => admin || d.enabled),
    busy: busyTimes(db.appointments),
    now: clock(db.site.zone),
    demo,
    pay,
    appointments: [],
    invoices: [],
    users: [],
    entries: [],
    audit: [],
  };
  if (!me || !me.enabled) return v;
  v.user = me;
  if (cms) v.draft = db.draft;
  if (admin) v.audit = db.audit.slice(0, 100);
  v.appointments = db.appointments.filter(
    (a) => admin || reception || nurse || a.doctor === id || a.patient === id,
  );
  v.invoices = db.invoices.filter((i) => admin || billing || i.patient === id);
  v.entries = db.entries.filter((e) => {
    if (e.kind === "Notification") return e.patient === id;
    if (e.kind === "Stock") return admin || pharm;
    if (e.kind === "Bed" || e.kind === "Admission")
      return admin || nurse || e.patient === id;
    if (e.kind === "Support") return admin || reception || e.patient === id;
    if (e.kind === "Video")
      return (
        (e.patient === id || e.doctor === id) &&
        db.appointments.some(
          (a) =>
            a.id === e.visit &&
            ["Confirmed", "Checked In", "In Progress"].includes(a.status),
        )
      );
    if (e.kind === "Message") return e.patient === id || e.doctor === id;
    if (e.kind === "Laboratory" && lab) return !e.assignee || e.assignee === id;
    if (e.kind === "Prescription" && pharm)
      return ["Released", "Dispensed", "Review requested"].includes(e.status);
    if (doctor) return e.doctor === id && doctorOwns(db, me.id, e.patient);
    return (
      patient &&
      e.patient === id &&
      ["Released", "Dispensed", "Review requested"].includes(e.status)
    );
  });
  v.users = db.users
    .filter(
      (u) =>
        u.id === id ||
        admin ||
        ((reception || billing || nurse) && u.role === "Patient") ||
        (doctor && u.role === "Laboratory Technician") ||
        v.appointments.some((a) => a.patient === u.id) ||
        v.entries.some((e) => e.patient === u.id || e.author === u.id),
    )
    .map((u) =>
      u.id === id
        ? u
        : {
            id: u.id,
            name: u.name,
            enabled: u.enabled,
            role: u.role,
            email: admin || reception ? u.email : "",
            phone: reception ? u.phone : "",
          },
    );
  return v;
}
export function audit(db: State, user: string, action: string, target = "") {
  db.audit.unshift({ id: uid(), date: stamp(), user, action, target });
}
export const byId = <T extends { id: string }>(arr: T[], id: unknown) => {
  const x = arr.find((x) => x.id === id);
  check(x, "Item not found.", 404);
  return x;
};
export function apply(
  db: State,
  me: User,
  action: string,
  x: Record<string, unknown>,
  demo = true,
  pay = false,
) {
  check(me.enabled);
  const r = me.role,
    admin = isAdmin(r),
    doc = r === "Doctor",
    rec = r === "Receptionist",
    bill = r === "Billing Officer" || admin,
    lab = r === "Laboratory Technician",
    nurse = r === "Nurse",
    pharm = r === "Pharmacist",
    self = me.id;
  const now = clock(db.site.zone);
  const patient = () => {
    const u = byId(db.users, r === "Patient" ? self : x.patient);
    check(u.role === "Patient" && u.enabled);
    return u;
  };
  const visit = () => {
    const a = byId(db.appointments, x.id);
    check(a.patient === self || a.doctor === self || admin || rec || nurse);
    return a;
  };
  let target = typeof x.id === "string" ? x.id : "";
  switch (action) {
    case "book":
    case "wait":
    case "move": {
      check(r === "Patient" || admin || rec || doc);
      const u = patient(),
        d = byId(db.doctors, x.doctor),
        type = required.parse(x.type),
        day = date.parse(x.day),
        time = required.parse(x.time);
      check(
        d.enabled &&
          d.types.includes(type) &&
          (!doc || (self === d.id && doctorOwns(db, self, u.id))),
      );
      const prev = action === "move" ? visit() : undefined;
      if (prev)
        check(
          prev.patient === u.id &&
            prev.doctor === d.id &&
            ["Confirmed", "Pending"].includes(prev.status) &&
            prev.day + "T" + prev.time > now &&
            prev.type === type,
          "This visit cannot be moved.",
          409,
        );
      if (action !== "wait") {
        const available = slots(d, day, {
          ...project(db, undefined, demo, pay),
          busy: busyTimes(db.appointments.filter((a) => a.id !== prev?.id)),
        });
        check(
          available.includes(time),
          "That time is unavailable. Choose another slot.",
          409,
        );
        check(
          !busyTimes(
            db.appointments
              .filter((a) => a.patient === u.id && a.id !== prev?.id)
              .map((a) => ({ ...a, doctor: d.id })),
          ).some(
            (t) =>
              t.startsWith(d.id + "_" + day + "_") &&
              t.slice(-5) >= time &&
              t.slice(-5) <
                new Date(
                  Date.parse(day + "T" + time + "Z") + d.duration * 60000,
                )
                  .toISOString()
                  .slice(11, 16),
          ),
          "You already have a visit at this time.",
          409,
        );
      } else
        check(
          !db.appointments.some(
            (a) =>
              a.patient === u.id &&
              a.doctor === d.id &&
              a.status === "Waitlisted",
          ),
          "Already on this waiting list.",
          409,
        );
      if (r === "Patient" && !prev) {
        check(x.consent === true, "Confirm the booking terms.", 400);
        u.phone = z.string().trim().min(5).max(35).parse(x.phone);
        u.name = required.parse(x.name);
        u.consent = stamp();
      }
      const held = !prev && db.site.prepay && action !== "wait";
      check(
        !held || demo || pay,
        "Prepayment is unavailable. Contact the hospital.",
        409,
      );
      target = "AW-" + uid().replaceAll("-", "").slice(0, 10).toUpperCase();
      const a: Appointment = {
        id: target,
        doctor: d.id,
        patient: u.id,
        day,
        time: action === "wait" ? "" : time,
        duration: d.duration,
        type,
        status:
          action === "wait"
            ? "Waitlisted"
            : held
              ? "Held"
              : d.approval
                ? "Pending"
                : "Confirmed",
        fee: prev?.fee ?? d.fee,
        ...(held ? { expires: Date.now() + 600000 } : {}),
      };
      if (prev) {
        a.prior = prev.id;
        prev.status = "Rescheduled";
        const b = db.invoices.find((b) => b.visit === prev.id);
        if (b) b.visit = target;
      } else if (action !== "wait")
        db.invoices.unshift({
          id: "INV-" + uid().slice(0, 10),
          patient: u.id,
          title: type + " consultation",
          visit: a.id,
          status: "Open",
          amount: a.fee,
          currency,
        });
      db.appointments.unshift(a);
      notify(
        db,
        u.id,
        prev ? "Visit rescheduled · " + target : a.status + " · " + target,
      );
      notify(db, d.id, "Schedule updated · " + target);
      break;
    }
    case "status": {
      const a = visit(),
        status = required.parse(x.status);
      const transitions: Record<string, string[]> = {
        Held: ["Cancelled"],
        Waitlisted: ["Cancelled"],
        Pending: ["Confirmed", "Cancelled"],
        Confirmed: ["Checked In", "Cancelled", "No Show"],
        "Checked In": ["In Progress", "Cancelled"],
        "In Progress": ["Completed"],
      };
      check(
        transitions[a.status]?.includes(status),
        "Invalid change of appointment status.",
        409,
      );
      check(
        r === "Patient"
          ? status === "Cancelled" &&
              (a.day + "T" + a.time > now || a.status === "Waitlisted")
          : nurse
            ? status === "Checked In"
            : doc || rec || admin,
      );
      if (status === "Cancelled") {
        closeBill(db, a);
        db.appointments
          .filter((b) => b.status === "Waitlisted" && b.doctor === a.doctor)
          .forEach((b) =>
            notify(
              db,
              b.patient,
              "A slot has opened. Check the booking calendar.",
            ),
          );
      }
      a.status = status;
      notify(db, a.patient, status + " · " + a.id);
      notify(db, a.doctor, status + " · " + a.id);
      break;
    }
    case "profile":
      Object.assign(
        me,
        z
          .object({
            name: required,
            phone: z.string().max(40),
            insurance: z.string().max(400),
            contact: z.string().max(300),
            alerts: z.boolean(),
          })
          .parse(x),
      );
      break;
    case "doctor": {
      const d = docSchema.parse(x);
      const old = db.doctors.find((a) => a.id === d.id);
      check(admin || (doc && old && d.id === self));
      byId(db.site.departments, d.department);
      byId(db.site.locations, d.location);
      if (!admin && old)
        Object.assign(d, {
          enabled: old.enabled,
          fee: old.fee,
          department: old.department,
          location: old.location,
          qualification: old.qualification,
          name: old.name,
          years: old.years,
        });
      if (old) Object.assign(old, d);
      else {
        check(!db.users.some((u) => u.id === d.id));
        db.doctors.push(d);
      }
      const u = db.users.find((u) => u.id === d.id && u.role === "Doctor");
      if (u) {
        u.name = d.name;
        u.enabled = d.enabled;
      }
      break;
    }
    case "site": {
      check(admin || r === "Content Manager");
      const s = siteSchema.parse(x.site);
      if (!admin) {
        s.zone = db.site.zone;
        s.prepay = db.site.prepay;
        s.open = db.site.open;
        s.close = db.site.close;
      }
      if (x.publish) {
        check(
          db.doctors.every(
            (d) =>
              s.locations.some((l) => l.id === d.location) &&
              s.departments.some((t) => t.id === d.department),
          ),
          "Reassign doctors before deleting a location or specialty.",
          409,
        );
        db.site = s;
        delete db.draft;
      } else db.draft = s;
      break;
    }
    case "account": {
      const u = byId(db.users, x.id);
      check(
        self !== u.id &&
          (r === "Super Administrator" || (admin && u.role === "Patient")),
      );
      if (typeof x.enabled === "boolean") u.enabled = x.enabled;
      if (x.role) {
        check(
          r === "Super Administrator" &&
            u.role !== "Patient" &&
            u.role !== "Doctor",
        );
        const role = z.enum(roles).parse(x.role);
        check(!["Doctor", "Patient"].includes(role));
        u.role = role;
      }
      db.sessions = db.sessions.filter((t) => t.uid !== u.id);
      break;
    }
    case "invoice": {
      check(bill);
      const u = patient();
      target = "INV-" + uid().slice(0, 10);
      db.invoices.unshift({
        id: target,
        title: required.parse(x.title),
        patient: u.id,
        visit: "",
        amount: amount.parse(x.amount),
        currency,
        status: "Open",
      });
      notify(db, u.id, "A new invoice is available.");
      break;
    }
    case "payDemo": {
      const b = byId(db.invoices, x.id);
      check(demo && b.patient === self && b.status === "Open");
      settle(db, b, "DEMO-" + uid(), true);
      break;
    }
    case "refund": {
      const b = byId(db.invoices, x.id);
      check(
        bill && ["Paid", "Demo paid", "Refund requested"].includes(b.status),
      );
      b.status = demo ? "Demo refunded" : "Refund requested";
      notify(db, b.patient, b.status);
      break;
    }
    case "message": {
      const u = patient(),
        d = r === "Patient" ? String(x.doctor) : doc ? self : "support";
      check(
        d === "support"
          ? r === "Patient" || rec || admin
          : (r === "Patient" || doc) && doctorOwns(db, d, u.id),
      );
      const msg = entry(
        db,
        d === "support" ? "Support" : "Message",
        u.id,
        d,
        self,
        required.parse(x.body),
      );
      target = msg.id;
      if (d === "support" && r === "Patient")
        db.users
          .filter((x) => x.role === "Receptionist")
          .forEach((x) => notify(db, x.id, "New support request"));
      else
        notify(
          db,
          r === "Patient" ? d : u.id,
          "You have a new secure message.",
        );
      break;
    }
    case "clinical": {
      check(doc);
      const u = patient();
      check(doctorOwns(db, self, u.id));
      const kind = z
        .enum(["Record", "Prescription", "Laboratory", "Video"])
        .parse(x.kind);
      const body = z.string().trim().min(1).max(5000).parse(x.body);
      if (kind === "Video") {
        check(
          /^https:\/\//.test(body) &&
            db.appointments.some(
              (a) =>
                a.doctor === self &&
                a.patient === u.id &&
                a.id === x.visit &&
                a.status === "Confirmed" &&
                a.type === "Virtual",
            ),
        );
      }
      if (x.previous) {
        const prior = byId(db.entries, x.previous);
        check(
          prior.doctor === self &&
            prior.kind === kind &&
            prior.patient === u.id &&
            prior.status === "Released",
        );
        prior.status = "Superseded";
      }
      if (x.assignee)
        check(byId(db.users, x.assignee).role === "Laboratory Technician");
      const e = entry(
        db,
        kind,
        u.id,
        self,
        self,
        body,
        kind === "Laboratory"
          ? "Requested"
          : x.release === false
            ? "Draft"
            : "Released",
        {
          visit: kind === "Video" ? String(x.visit) : "",
          previous: String(x.previous || ""),
          assignee: String(x.assignee || ""),
        },
      );
      target = e.id;
      if (e.status === "Released")
        notify(db, u.id, "A new item is available in your portal.");
      break;
    }
    case "update": {
      const e = byId(db.entries, x.id);
      if (
        e.kind === "Laboratory" &&
        lab &&
        e.status === "Requested" &&
        (!e.assignee || e.assignee === self)
      ) {
        e.status = "Processed";
        target = entry(
          db,
          "Laboratory",
          e.patient,
          e.doctor,
          self,
          required.parse(x.body),
          "Awaiting review",
          {
            previous: e.id,
            file: x.file ? z.uuid().parse(x.file) : "",
            assignee: self,
          },
        ).id;
        notify(db, e.doctor, "A laboratory report needs review.");
      } else if (
        doc &&
        e.doctor === self &&
        ["Awaiting review", "Draft", "Review requested"].includes(e.status) &&
        doctorOwns(db, self, e.patient)
      ) {
        e.status = "Released";
        notify(db, e.patient, "An item has been released to your portal.");
      } else if (
        e.kind === "Prescription" &&
        e.status === "Released" &&
        (e.patient === self || pharm)
      ) {
        e.status = pharm ? "Dispensed" : "Review requested";
        notify(db, pharm ? e.patient : e.doctor, e.status);
      } else if (e.kind === "Notification" && e.patient === self)
        e.status = "Read";
      else if (
        e.kind === "Admission" &&
        (admin || nurse) &&
        e.status === "Admitted"
      ) {
        e.status = "Discharged";
        byId(db.entries, e.previous).status = "Available";
      } else if (e.kind === "Stock" && (admin || pharm))
        e.status = String(z.number().int().nonnegative().parse(x.quantity));
      else throw new Failure("This action is unavailable.", 403);
      break;
    }
    case "resource": {
      const kind = z.enum(["Bed", "Stock", "Admission"]).parse(x.kind);
      check(admin || (kind === "Stock" ? pharm : nurse));
      if (kind === "Admission") {
        const bed = byId(db.entries, x.bed),
          u = patient();
        check(
          bed.kind === "Bed" &&
            bed.status === "Available" &&
            !db.entries.some(
              (e) =>
                e.kind === "Admission" &&
                e.patient === u.id &&
                e.status === "Admitted",
            ),
          "Bed or patient unavailable.",
          409,
        );
        bed.status = "Occupied";
        entry(db, kind, u.id, "", self, bed.body, "Admitted", {
          previous: bed.id,
        });
      } else
        entry(
          db,
          kind,
          "",
          "",
          self,
          required.parse(x.body),
          kind === "Stock" ? "0" : "Available",
        );
      break;
    }
    default:
      throw new Failure("Unknown action.", 400);
  }
  audit(db, self, action, target);
  return target;
}
export function settle(db: State, b: Invoice, reference: string, demo = false) {
  if (b.status !== "Open") {
    if (b.reference === reference && b.paidAt) return;
    throw new Failure("Invoice is closed.", 409);
  }
  const a = db.appointments.find((a) => a.id === b.visit);
  b.status = demo ? "Demo paid" : "Paid";
  b.reference = reference;
  b.paidAt = stamp();
  if (a?.status === "Held") {
    a.status = byId(db.doctors, a.doctor).approval ? "Pending" : "Confirmed";
    delete a.expires;
    notify(db, a.patient, a.status + " · " + a.id);
  }
  notify(db, b.patient, "Payment received. Your receipt is ready.");
  audit(db, "payments", "settled", b.id);
}
