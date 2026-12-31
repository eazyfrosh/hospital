import React, { useState } from "react";
import { Brand } from "./Public";
import { Access } from "./Access";
import type { Props } from "./App";
import {
  active,
  Entry,
  Appointment,
  Invoice,
  label,
  money,
  pretty,
  roles,
  statuses,
  User,
  isAdmin,
  plus,
} from "../lib/model";
import {
  CalendarDays,
  Users,
  LayoutDashboard,
  Stethoscope,
  Video,
  Pill,
  FlaskConical,
  Receipt,
  Settings,
  MessageCircle,
  Bell,
  LogOut,
  FileText,
  Bed,
  Globe,
  ShieldCheck,
  Clock,
  CalendarPlus,
  Download,
} from "lucide-react";
import {
  AreaChart,
  CartesianGrid,
  Tooltip,
  Area,
  XAxis,
  YAxis,
  ResponsiveContainer,
} from "recharts";
import FullCalendar from "@fullcalendar/react";
import dayGrid from "@fullcalendar/daygrid";
import Image from "next/image";
import { CMS, ManageDoctors } from "./Manage";
import { motion } from "framer-motion";
const tabs = [
  ["overview", "Overview", LayoutDashboard],
  ["appointments", "Appointments", CalendarDays],
  ["calendar", "Calendar", Clock],
  ["video", "Virtual visits", Video],
  ["patients", "Patients", Users],
  ["doctors", "Doctors", Stethoscope],
  ["availability", "Availability", CalendarDays],
  ["records", "Records", FileText],
  ["laboratory", "Laboratory", FlaskConical],
  ["prescriptions", "Prescriptions", Pill],
  ["billing", "Billing", Receipt],
  ["pharmacy", "Inventory", Pill],
  ["admissions", "Admissions", Bed],
  ["messages", "Messages", MessageCircle],
  ["staff", "Staff", Users],
  ["cms", "Website", Globe],
  ["audit", "Audit trail", ShieldCheck],
  ["notifications", "Notifications", Bell],
  ["settings", "Settings", Settings],
] as const;
function permissions(r: string) {
  const map: Record<string, string> = {
    Patient:
      "appointments calendar video records laboratory prescriptions billing messages",
    Doctor:
      "appointments calendar video patients records laboratory prescriptions messages availability",
    Receptionist: "appointments calendar patients messages",
    Nurse: "appointments calendar patients admissions",
    "Content Manager": "cms",
    Pharmacist: "prescriptions pharmacy",
    "Billing Officer": "billing",
    "Laboratory Technician": "laboratory",
  };
  return (
    "overview notifications settings " +
    (isAdmin(r)
      ? "appointments calendar patients doctors billing admissions messages staff cms audit pharmacy"
      : map[r])
  ).split(" ");
}
function download(filename: string, data: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([data], { type: "text/plain;charset=UTF-8" }),
  );
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function csv(rows: string[][]) {
  download(
    "hospital-report.csv",
    rows
      .map((row) =>
        row
          .map(
            (x) =>
              '"' +
              String(x)
                .replace(/^[=+@-]/, "'$&")
                .replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\n"),
  );
}
type P = Props & { m: User; tab: string };
export default function Portal(props: Props & { tab: string }) {
  const { v, send } = props,
    m = v.user;
  if (!m)
    return (
      <section className="tint block">
        <Access v={v} send={send} />
      </section>
    );
  const pages = tabs.filter(([id]) => permissions(m.role).includes(id)),
    tab = pages.find((t) => t[0] === props.tab)?.[0] || "overview",
    p = { ...props, m, tab };
  const n = v.entries.filter(
    (e) => e.kind === "Notification" && e.status !== "Read",
  ).length;
  return (
    <div className="workspace">
      <aside>
        <Brand s={v.site} />
        <div className="rail">
          {pages.map(([id, t, I]) => (
            <a
              href={"/portal/" + id}
              className={tab === id ? "selected" : ""}
              key={id}
            >
              <I />
              {t}
              {id === "notifications" && !!n && " (" + n + ")"}
            </a>
          ))}
        </div>
      </aside>
      <div className="desk">
        <div className="dashbar">
          <a href="/" className="role">
            {v.demo ? "Demo · " : ""}
            {m.role}
          </a>
          <div className="actions">
            <a aria-label="Notifications" href="/portal/notifications">
              <Bell size={20} />
            </a>
            <a href="/portal/settings">{m.name}</a>
            <button
              aria-label="Sign out"
              title="Sign out"
              onClick={async () => {
                await send("logout");
              }}
            >
              <LogOut size={20} />
            </button>
          </div>
        </div>
        <motion.div
          className="work"
          initial={{ opacity: 0.85 }}
          animate={{ opacity: 1 }}
        >
          <div className="title">
            <h1>
              {tab === "overview"
                ? isAdmin(m.role)
                  ? "Hospital dashboard"
                  : "Welcome, " +
                    (m.role === "Doctor" ? m.name : m.name.split(" ")[0])
                : pages.find((t) => t[0] === tab)?.[1]}
            </h1>
            {pages.some((t) => t[0] === "appointments") &&
              m.role !== "Nurse" && (
                <a className="btn" href="/appointment">
                  <CalendarPlus />
                  {m.role === "Doctor"
                    ? "Schedule follow-up"
                    : "Book appointment"}
                </a>
              )}
          </div>
          {tab === "overview" ? (
            <Overview {...p} />
          ) : tab === "appointments" || tab === "calendar" ? (
            <Schedule {...p} />
          ) : tab === "billing" ? (
            <Billing {...p} />
          ) : tab === "doctors" || tab === "availability" ? (
            <ManageDoctors {...p} />
          ) : tab === "cms" ? (
            <CMS {...p} />
          ) : tab === "patients" || tab === "staff" ? (
            <People {...p} />
          ) : tab === "settings" ? (
            <SettingsForm {...p} />
          ) : tab === "audit" ? (
            <div className="panel">
              {v.audit.map((x) => (
                <div className="item" key={x.id}>
                  <b>{x.action}</b>
                  <span>
                    {label(v.users, x.user)} · {x.target}
                  </span>
                  <small>{new Date(x.date).toLocaleString()}</small>
                </div>
              ))}
            </div>
          ) : (
            <Journal {...p} />
          )}
        </motion.div>
      </div>
    </div>
  );
}
function Overview(p: P) {
  const { v, m } = p,
    admin = isAdmin(m.role),
    patient = m.role === "Patient",
    today = v.now.slice(0, 10),
    apps = v.appointments;
  const next = apps
    .filter((a) => active(a.status) && a.day + "T" + a.time >= v.now)
    .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time));
  const notices = v.entries.filter((e) => e.kind === "Notification"),
    doctor = v.doctors.find((d) => d.id === next[0]?.doctor);
  const total = (status: string) =>
    money(
      v.invoices
        .filter((b) => b.status === status && b.currency === v.site.currency)
        .reduce((s, b) => s + b.amount, 0),
      v.site,
    );
  const info = admin
    ? [
        ["Patients", v.users.filter((u) => u.role === "Patient").length],
        ["Doctors", v.doctors.filter((d) => d.enabled).length],
        [
          "Visits today",
          apps.filter((a) => a.day === today && active(a.status)).length,
        ],
        ["Pending", apps.filter((a) => a.status === "Pending").length],
        ["Completed", apps.filter((a) => a.status === "Completed").length],
        ["Cancelled", apps.filter((a) => a.status === "Cancelled").length],
        [
          v.demo ? "Demo payments" : "Verified revenue",
          total(v.demo ? "Demo paid" : "Paid"),
        ],
        ["Outstanding", total("Open")],
      ]
    : patient
      ? [
          ["Upcoming visits", next.length],
          ["Balance due", total("Open")],
          ["Unread updates", notices.filter((e) => e.status !== "Read").length],
        ]
      : permissions(m.role)
          .filter((a) => !["overview", "settings"].includes(a))
          .slice(0, 4)
          .map((t) => [
            tabs.find((a) => a[0] === t)?.[1],
            t === "appointments"
              ? next.length + " upcoming"
              : t === "calendar"
                ? apps.filter((a) => a.day === today).length + " today"
                : t === "patients"
                  ? v.users.filter((u) => u.role === "Patient").length
                  : "Open",
            t,
          ]);
  const data = Array.from({ length: 14 }, (_, i) => {
    const day = plus(today, i - 13);
    return {
      day: day.slice(5),
      Appointments: apps.filter((a) => a.day === day).length,
      Registrations: v.users.filter(
        (u) => u.role === "Patient" && u.registered?.startsWith(day),
      ).length,
    };
  });
  return (
    <div className="stack">
      <div className="metrics">
        {info.map(([t, n, path]) => (
          <div className="panel" key={t}>
            <small>{t}</small>
            {path ? <a href={"/portal/" + path}>{n}</a> : <strong>{n}</strong>}
          </div>
        ))}
      </div>
      {admin ? (
        <div className="dashgrid">
          <div className="panel">
            <h3>Visits & registrations</h3>
            <small>Last 14 days</small>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart
                data={data}
                margin={{ top: 25, right: 15, left: -30, bottom: 0 }}
              >
                <CartesianGrid stroke="#e1ebef" vertical={false} />
                <XAxis dataKey="day" fontSize={12} minTickGap={16} />
                <YAxis allowDecimals={false} fontSize={12} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="Appointments"
                  stroke="#008c86"
                  fill="#76d9ce"
                  strokeWidth={2}
                />
                <Area dataKey="Registrations" stroke="#3b7ab4" fill="#95b8db" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="panel">
            <h3>Visits by department</h3>
            {v.site.departments
              .map(
                (t) =>
                  [
                    t.name,
                    apps.filter(
                      (a) =>
                        v.doctors.find((d) => d.id === a.doctor)?.department ===
                        t.id,
                    ).length,
                  ] as const,
              )
              .sort((a, b) => b[1] - a[1])
              .slice(0, 5)
              .map(([t, n]) => (
                <div className="item" key={t}>
                  {t}
                  <b>{n}</b>
                </div>
              ))}
          </div>
        </div>
      ) : null}
      {patient && doctor && (
        <div className="panel featureVisit">
          <div>
            <small>Next appointment</small>
            <h2>{doctor.name}</h2>
            <p>
              {label(v.site.departments, doctor.department)} · {next[0].type}
            </p>
            <strong>
              {pretty(next[0].day)} · {next[0].time}
            </strong>
            <a className="btn" href="/portal/appointments">
              Manage appointment
            </a>
          </div>
          <Image
            src={doctor.image}
            width={265}
            height={265}
            alt="Demo physician"
          />
        </div>
      )}
      <div className="dashgrid">
        <div className="panel">
          <h3>{patient ? "Recent activity" : "Upcoming visits"}</h3>
          {patient
            ? v.entries
                .filter((e) => e.kind !== "Notification")
                .slice(0, 4)
                .map((e) => (
                  <div className="item" key={e.id}>
                    <b>{e.kind}</b>
                    <small>{e.date.slice(0, 10)}</small>
                    {e.status}
                  </div>
                ))
            : next.slice(0, 4).map((a) => (
                <div className="item" key={a.id}>
                  <b>{label(v.users, a.patient)}</b>
                  <span>
                    {a.day} · {a.time}
                  </span>
                  {a.status}
                </div>
              ))}
          {!patient && !next.length && (
            <p>Use the menu to open your assigned work.</p>
          )}
        </div>
        <div className="panel">
          <h3>Notifications</h3>
          {notices.length ? (
            notices.slice(0, 4).map((e) => (
              <a className="item" key={e.id} href="/portal/notifications">
                {e.body}
              </a>
            ))
          ) : (
            <p>You’re up to date.</p>
          )}
        </div>
      </div>
    </div>
  );
}
function Schedule({ v, m, send, tab, query }: P) {
  const [status, S] = useState(""),
    [date, D] = useState(""),
    [doc, B] = useState(""),
    [dep, T] = useState(""),
    [who, H] = useState(query.get("patient") || "");
  const r = m.role,
    admin = isAdmin(r) || r === "Receptionist";
  const rows = v.appointments
    .filter(
      (a) =>
        (!status || a.status === status) &&
        (!date || a.day === date) &&
        (!doc || doc === a.doctor) &&
        (!who || a.patient === who) &&
        (!dep || v.doctors.find((d) => d.id === a.doctor)?.department === dep),
    )
    .sort((a, b) => (b.day + b.time).localeCompare(a.day + a.time));
  const actions = (a: Appointment) => {
    const changes: Record<string, string[]> = {
      Confirmed: ["Checked In", "No Show"],
      Pending: ["Confirmed"],
      "Checked In": ["In Progress"],
      "In Progress": ["Completed"],
    };
    const change = (status: string) => send("status", { id: a.id, status });
    return (
      <div className="actions">
        {["Pending", "Confirmed"].includes(a.status) &&
          a.day + "T" + a.time > v.now &&
          r !== "Nurse" && (
            <a
              href={"/appointment?move=" + a.id}
              className="btn small secondary"
            >
              Reschedule
            </a>
          )}
        {r !== "Patient" &&
          (changes[a.status] || [])
            .filter((x) => r !== "Nurse" || x === "Checked In")
            .map((x) => (
              <button className="btn small" key={x} onClick={() => change(x)}>
                {x === "Confirmed" ? "Confirm" : x}
              </button>
            ))}
        {r !== "Nurse" &&
          ["Pending", "Confirmed", "Held", "Waitlisted"].includes(a.status) && (
            <button
              className="danger"
              onClick={() => {
                if (confirm("Cancel this appointment?")) change("Cancelled");
              }}
            >
              Cancel
            </button>
          )}
      </div>
    );
  };
  return (
    <div className="panel stack">
      {tab === "calendar" && (
        <FullCalendar
          plugins={[dayGrid]}
          initialView="dayGridMonth"
          height="auto"
          dayMaxEvents={3}
          events={v.appointments
            .filter((a) => active(a.status))
            .map((a) => ({
              start: a.day + "T" + a.time,
              title: label(v.doctors, a.doctor),
              color: v.site.accent,
              id: a.id,
            }))}
          eventClick={(e) => D(e.event.startStr.slice(0, 10))}
        />
      )}
      <div className="formgrid">
        <label>
          Date
          <input type="date" value={date} onChange={(e) => D(e.target.value)} />
        </label>
        <label>
          Status
          <select value={status} onChange={(e) => S(e.target.value)}>
            <option value="">All statuses</option>
            {statuses.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {admin && (
          <>
            <Select title="Doctor" list={v.doctors} value={doc} set={B} />
            <Select
              title="Department"
              list={v.site.departments}
              value={dep}
              set={T}
            />
            <Select
              title="Patient"
              list={v.users.filter((u) => u.role === "Patient")}
              value={who}
              set={H}
            />
          </>
        )}
      </div>
      {admin && (
        <button
          className="btn secondary"
          onClick={() =>
            csv([
              ["Visit", "Doctor", "Patient", "Date", "Time", "Status"],
              ...rows.map((a) => [
                a.id,
                a.doctor,
                a.patient,
                a.day,
                a.time,
                a.status,
              ]),
            ])
          }
        >
          Export filtered report
        </button>
      )}
      {!rows.length && <p>No matching visits.</p>}
      {rows.map((a) => (
        <div key={a.id} className="item">
          <div>
            <b>
              {r === "Patient"
                ? label(v.doctors, a.doctor)
                : label(v.users, a.patient)}
            </b>
            <small>
              {a.id} · {a.type} · {a.status}
            </small>
            {admin && <small>{label(v.doctors, a.doctor)}</small>}
          </div>
          <span>
            {a.time
              ? pretty(a.day) + " · " + a.time + " · " + v.site.zone
              : "Waiting list"}
          </span>
          {actions(a)}
        </div>
      ))}
    </div>
  );
}
export function Select({
  title,
  list,
  value,
  set,
  required = false,
}: {
  title: string;
  list: { id: string; name: string }[];
  value: string;
  set: (s: string) => void;
  required?: boolean;
}) {
  return (
    <label>
      {title}
      <select
        required={required}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        <option value="">{required ? "Select" : "All"}</option>
        {list.map((t) => (
          <option value={t.id} key={t.id}>
            {t.name}
          </option>
        ))}
      </select>
    </label>
  );
}
function Billing({ v, send, m }: P) {
  const [p, P] = useState(""),
    [msg, M] = useState("");
  const staff = m.role !== "Patient";
  async function pay(b: Invoice) {
    if (v.demo) {
      await send("payDemo", { id: b.id });
      return;
    }
    const r = await fetch("/api/pay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: b.id }),
    });
    const data = await r.json();
    if (data.url) window.location.assign(data.url);
    else M(data.error || "Checkout unavailable.");
  }
  return (
    <div className="stack">
      {staff && (
        <form
          className="panel stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget,
              x = new FormData(f);
            if (
              await send("invoice", {
                patient: p,
                title: x.get("title"),
                amount: Number(x.get("amount")),
              })
            )
              f.reset();
          }}
        >
          <h3>New invoice</h3>
          <div className="formgrid">
            <Select
              required
              title="Patient"
              list={v.users.filter((u) => u.role === "Patient")}
              value={p}
              set={P}
            />
            <label>
              Service
              <input name="title" required />
            </label>
            <label>
              Amount ({v.site.currency})
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                name="amount"
              />
            </label>
          </div>
          <div className="actions">
            <button className="btn">Issue invoice</button>
            <button
              type="button"
              className="btn secondary"
              onClick={() =>
                csv([
                  ["Invoice", "Amount", "Currency", "Status"],
                  ...v.invoices.map((b) => [
                    b.id,
                    b.amount.toFixed(2),
                    b.currency,
                    b.status,
                  ]),
                ])
              }
            >
              Export statement
            </button>
          </div>
        </form>
      )}
      <div className="panel">
        <h3>Invoices & payments</h3>
        {v.demo && <p>Test payments only. No money moves.</p>}
        {msg}
        {!v.invoices.length && <p>No invoices yet.</p>}
        {v.invoices.map((b) => (
          <div className="item" key={b.id}>
            <div>
              <b>{b.title}</b>
              <small>
                {b.id} · {label(v.users, b.patient)}
              </small>
            </div>
            <span>
              {money(b.amount, b)}
              <small>{b.status}</small>
            </span>
            {b.status === "Open" &&
              !staff &&
              ((v.pay || v.demo) && b.currency === v.site.currency ? (
                <button onClick={() => pay(b)} className="btn small">
                  {v.demo ? "Simulate payment" : "Pay online"}
                </button>
              ) : (
                <a href="/contact">Contact billing</a>
              ))}
            {b.paidAt && (
              <button
                onClick={() =>
                  download(
                    "receipt-" + b.id + ".txt",
                    [
                      v.demo ? "DEMO — NO MONEY RECEIVED" : v.site.name,
                      b.id,
                      b.reference,
                      b.status,
                      b.paidAt,
                      b.currency + " " + b.amount.toFixed(2),
                    ].join("\n"),
                  )
                }
              >
                Receipt
              </button>
            )}
            {staff &&
              (["Paid", "Demo paid"].includes(b.status) ||
                (b.status === "Refund requested" && v.demo)) && (
                <button onClick={() => send("refund", { id: b.id })}>
                  {v.demo ? "Simulate refund" : "Request refund"}
                </button>
              )}
          </div>
        ))}
      </div>
    </div>
  );
}
function People({ v, m, send, tab }: P) {
  const [q, Q] = useState("");
  return (
    <div className="panel stack">
      <input
        type="search"
        value={q}
        onChange={(e) => Q(e.target.value)}
        placeholder="Search by name or email"
        aria-label="Search accounts"
      />
      {v.users
        .filter(
          (u) =>
            (u.role === "Patient") === (tab === "patients") &&
            (u.name + u.email).toLowerCase().includes(q.toLowerCase()),
        )
        .map((u) => (
          <div className="item" key={u.id}>
            <div>
              <b>{u.name}</b>
              <small>
                {u.email} · {u.role} · {u.enabled ? "Active" : "Disabled"}
              </small>
            </div>
            {tab === "patients" && (
              <a
                href={
                  m.role === "Doctor"
                    ? "/portal/records?patient=" + u.id
                    : "/portal/appointments?patient=" + u.id
                }
              >
                {m.role === "Doctor" ? "Records" : "Visit history"}
              </a>
            )}
            {m.id !== u.id &&
              isAdmin(m.role) &&
              (tab === "patients" || m.role === "Super Administrator") && (
                <>
                  <button
                    className="btn secondary small"
                    onClick={() =>
                      send("account", { id: u.id, enabled: !u.enabled })
                    }
                  >
                    {u.enabled ? "Deactivate" : "Activate"}
                  </button>
                  {tab === "staff" && u.role !== "Doctor" && (
                    <label>
                      Role
                      <select
                        value={u.role}
                        onChange={(e) =>
                          send("account", { id: u.id, role: e.target.value })
                        }
                      >
                        {roles.slice(2).map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </label>
                  )}
                </>
              )}
          </div>
        ))}
    </div>
  );
}
function SettingsForm({ m, send, v }: P) {
  const [saved, S] = useState("");
  return (
    <form
      className="panel stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        if (
          await send("profile", {
            ...Object.fromEntries(f),
            alerts: f.has("alerts"),
          })
        )
          S("Settings saved");
      }}
    >
      <h3>Profile & preferences</h3>
      <label>
        Full name
        <input name="name" required defaultValue={m.name} />
      </label>
      <label>
        Phone
        <input name="phone" defaultValue={m.phone} />
      </label>
      <label>
        Emergency contact
        <input name="contact" defaultValue={m.contact} />
      </label>
      <label>
        Insurance
        <input name="insurance" defaultValue={m.insurance} />
      </label>
      <label>
        <input type="checkbox" name="alerts" defaultChecked={m.alerts} />
        Allow email and SMS alerts when configured
      </label>
      <a href="/privacy">Privacy notice</a>
      <button className="btn">Save settings</button>
      {saved}
      {!v.demo && (
        <button
          type="button"
          onClick={async () => {
            const { authenticate } = await import("../lib/clientAuth");
            await authenticate("Reset password", {
              email: m.email,
              password: "",
              name: "",
            });
            S("Check your email.");
          }}
        >
          Send password reset email
        </button>
      )}
    </form>
  );
}
const kinds: Record<string, string[]> = {
  video: ["Video"],
  records: ["Record"],
  laboratory: ["Laboratory"],
  prescriptions: ["Prescription"],
  messages: ["Message", "Support"],
  notifications: ["Notification"],
  pharmacy: ["Stock"],
  admissions: ["Admission", "Bed"],
};
function Journal({ v, tab, m, send, query }: P) {
  const [kind] = kinds[tab],
    r = m.role,
    dr = r === "Doctor",
    patient = r === "Patient",
    tech = r === "Laboratory Technician",
    rx = r === "Pharmacist";
  const [p, P] = useState(query.get("patient") || ""),
    [d, D] = useState("support"),
    [text, T] = useState(""),
    [prev, B] = useState(""),
    [assign, A] = useState(""),
    [bed, H] = useState(""),
    [file, F] = useState(""),
    [visit, V] = useState("");
  const docs = v.doctors.filter((doc) =>
    v.appointments.some(
      (a) =>
        a.doctor === doc.id &&
        ["Confirmed", "Completed", "Checked In", "In Progress"].includes(
          a.status,
        ),
    ),
  );
  const patients = v.users.filter((u) => u.role === "Patient");
  const message = tab === "messages",
    stock = tab === "pharmacy",
    beds = tab === "admissions",
    write = dr || message || beds || stock;
  const rows = v.entries.filter(
    (e) =>
      kinds[tab].includes(e.kind) &&
      (!p || !e.patient || e.patient === p) &&
      (!message || !patient || e.doctor === d),
  );
  const virtual = v.appointments.filter(
    (a) => a.type === "Virtual" && active(a.status),
  );
  const update = (e: Entry, extra = {}) =>
    send("update", { id: e.id, ...extra });
  return (
    <div className="stack">
      {tab === "video" && (
        <div className="panel stack">
          <h3>Scheduled virtual consultations</h3>
          {virtual.map((a) => (
            <div key={a.id}>
              <b>{label(v.doctors, a.doctor)}</b> · {label(v.users, a.patient)}{" "}
              · {a.day} {a.time} · {a.status}
            </div>
          ))}
          <p>
            {virtual.length
              ? "A private meeting link appears here when your clinician shares it."
              : "No virtual appointments scheduled."}
          </p>
          <a href="/virtual">Visit instructions</a>
        </div>
      )}
      {write && tab !== "notifications" && (
        <form
          className="panel stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const action = message
              ? "message"
              : stock || beds
                ? "resource"
                : "clinical";
            if (
              await send(action, {
                patient: p,
                doctor: d,
                kind,
                visit,
                body: text,
                previous: prev,
                assignee: assign,
                release:
                  (e.nativeEvent as SubmitEvent).submitter?.id !== "draft",
              })
            ) {
              T("");
              B("");
            }
          }}
        >
          <h3>
            {message
              ? "New message"
              : stock
                ? "Add inventory item"
                : beds
                  ? "Add ward and bed"
                  : kind === "Laboratory"
                    ? "Request a test"
                    : kind === "Video"
                      ? "Share private meeting link"
                      : prev
                        ? "Revise record"
                        : "New " + kind.toLowerCase()}
          </h3>
          {!patient && !stock && !beds && (
            <Select
              list={patients}
              value={p}
              set={(x) => {
                P(x);
                B("");
                T("");
              }}
              title="Patient"
              required
            />
          )}
          {patient && message && (
            <Select
              title="Recipient"
              list={[{ name: "Hospital support", id: "support" }, ...docs]}
              value={d}
              set={D}
              required
            />
          )}
          {dr && kind === "Video" && (
            <Select
              title="Confirmed visit"
              required
              list={virtual
                .filter((a) => a.patient === p && a.status === "Confirmed")
                .map((a) => ({ id: a.id, name: a.day + " " + a.time }))}
              value={visit}
              set={V}
            />
          )}
          {dr && kind === "Laboratory" && (
            <Select
              title="Assign technician"
              list={v.users.filter((u) => u.role === "Laboratory Technician")}
              value={assign}
              set={A}
            />
          )}
          <label>
            {message
              ? "Message"
              : beds
                ? "Ward · room · bed"
                : stock
                  ? "Medication or supply"
                  : kind === "Video"
                    ? "HTTPS meeting URL"
                    : kind === "Record"
                      ? "Consultation summary, diagnosis and treatment plan"
                      : "Details"}
            <textarea
              required
              value={text}
              maxLength={kind === "Record" ? 5000 : 500}
              onChange={(e) => T(e.target.value)}
            />
          </label>
          <div className="actions">
            <button className="btn">
              {message
                ? "Send"
                : stock || beds
                  ? "Add"
                  : kind === "Laboratory"
                    ? "Request test"
                    : "Release to patient"}
            </button>
            {dr && ["Record", "Prescription"].includes(kind) && !prev && (
              <button className="btn secondary" id="draft">
                Save draft
              </button>
            )}
          </div>
        </form>
      )}
      {beds && (
        <form
          className="panel stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await send("resource", { kind: "Admission", patient: p, bed }))
              H("");
          }}
        >
          <h3>Admit a patient</h3>
          <Select list={patients} value={p} set={P} title="Patient" required />
          <Select
            list={v.entries
              .filter((e) => e.kind === "Bed" && e.status === "Available")
              .map((e) => ({ id: e.id, name: e.body }))}
            title="Available bed"
            value={bed}
            set={H}
            required
          />
          <button className="btn">Admit</button>
        </form>
      )}
      <div className="panel">
        <h3>
          {message
            ? "Conversation history"
            : beds
              ? "Beds & occupancy"
              : "Activity"}
        </h3>
        {!rows.length && <p>No entries to display.</p>}
        {rows.map((e) => (
          <div className="item" key={e.id}>
            <div>
              <small>
                {message
                  ? e.author === m.id
                    ? "You"
                    : label(v.users, e.author)
                  : label(v.users, e.patient)}{" "}
                · {e.date.slice(0, 10)} · {e.status}
              </small>
              {e.kind === "Video" ? (
                <a
                  className="btn small"
                  href={e.body}
                  rel="noreferrer"
                  target="_blank"
                >
                  Join meeting
                </a>
              ) : (
                <span>{e.body}</span>
              )}
            </div>
            {patient &&
              ["Laboratory", "Prescription", "Record"].includes(e.kind) &&
              ["Released", "Dispensed", "Review requested"].includes(
                e.status,
              ) && (
                <button
                  aria-label="Download entry"
                  onClick={() =>
                    download(
                      e.kind + ".txt",
                      [
                        v.demo ? "DEMONSTRATION DATA" : v.site.name,
                        e.date,
                        e.body,
                      ].join("\n"),
                    )
                  }
                >
                  <Download />
                </button>
              )}
            {e.file && <a href={"/api/document?id=" + e.id}>Download report</a>}
            {e.kind === "Notification" && e.status !== "Read" && (
              <button onClick={() => update(e)}>Mark read</button>
            )}
            {dr &&
              e.status === "Released" &&
              ["Prescription", "Record"].includes(e.kind) && (
                <button
                  onClick={() => {
                    P(e.patient);
                    T(e.body);
                    B(e.id);
                    window.scrollTo(0, 0);
                  }}
                >
                  Revise
                </button>
              )}
            {dr &&
              ["Awaiting review", "Draft", "Review requested"].includes(
                e.status,
              ) && (
                <button className="btn small" onClick={() => update(e)}>
                  Approve & release
                </button>
              )}
            {tech && e.status === "Requested" && (
              <form
                className="stack"
                onSubmit={async (ev) => {
                  ev.preventDefault();
                  const fd = new FormData(ev.currentTarget);
                  let id = "";
                  const upload = fd.get("file");
                  if (upload instanceof File && upload.size) {
                    const res = await fetch("/api/document", {
                      method: "POST",
                      body: upload,
                    });
                    if (!res.ok) {
                      F(
                        "Upload unavailable. Check file and storage configuration.",
                      );
                      return;
                    }
                    id = (await res.json()).id;
                  }
                  await update(e, { body: fd.get("body"), file: id });
                }}
              >
                <label>
                  Result
                  <input required name="body" />
                </label>
                {!v.demo && (
                  <label>
                    PDF report
                    <input name="file" type="file" accept="application/pdf" />
                  </label>
                )}
                {file}
                <button className="btn small">Submit for review</button>
              </form>
            )}
            {e.kind === "Prescription" &&
              e.status === "Released" &&
              (rx || patient) && (
                <button className="btn small" onClick={() => update(e)}>
                  {rx ? "Mark dispensed" : "Request review"}
                </button>
              )}
            {stock && (
              <button
                onClick={() => {
                  const n = prompt("New stock count", e.status);
                  if (n) update(e, { quantity: Number(n) });
                }}
              >
                Update count
              </button>
            )}
            {e.kind === "Admission" && e.status === "Admitted" && (
              <button onClick={() => update(e)}>Discharge</button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
