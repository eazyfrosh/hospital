import { useState } from "react";
import { CalendarDays, CheckCircle, Clock, MapPin } from "lucide-react";
import { days, label, money, pretty, slots, visits, plus } from "../lib/model";
import { Access } from "./Access";
import type { Props } from "./App";
export default function Booking({ v, send, query }: Props) {
  const s = v.site,
    m = v.user,
    prior = v.appointments.find((a) => a.id === query.get("move"));
  const base = v.doctors.find(
    (d) =>
      d.id ===
      (prior?.doctor ||
        query.get("doctor") ||
        (m?.role === "Doctor" ? m.id : null)),
  );
  const [dep, D] = useState(base?.department || query.get("department") || ""),
    [loc, L] = useState(base?.location || query.get("location") || "");
  const [doctor, B] = useState(base?.id || ""),
    [type, T] = useState(
      prior?.type ||
        (query.has("virtual") ? "Virtual" : base?.types[0] || "In person"),
    );
  const [day, A] = useState(""),
    [time, C] = useState(""),
    [step, S] = useState(0),
    [wait, W] = useState(false),
    [ref, R] = useState(""),
    [patient, P] = useState(prior?.patient || query.get("patient") || ""),
    [name, N] = useState<string>(),
    [phone, F] = useState<string>(),
    [consent, Y] = useState(false),
    [saving, U] = useState(false);
  const people = v.users.filter((u) => u.role === "Patient" && u.enabled);
  const match = v.doctors.filter(
    (d) =>
      d.enabled &&
      (!dep || dep === d.department) &&
      (!loc || d.location === loc) &&
      (m?.role !== "Doctor" || d.id === m.id),
  );
  const pool = match
    .filter((d) => (!doctor || doctor === d.id) && d.types.includes(type))
    .map((d) => ({ d, dates: days(d, v) }))
    .sort((a, b) => (a.dates[0] || "z").localeCompare(b.dates[0] || "z"));
  const d = pool[0]?.d,
    dates = pool[0]?.dates || [],
    date = day || dates[0] || "",
    times = d && date ? slots(d, date, v) : [];
  const result = v.appointments.find((a) => a.id === ref);
  const person =
    m?.role === "Patient" ? m : people.find((p) => p.id === patient);
  const reset = () => {
    A("");
    C("");
    W(false);
  };
  const choices = [
    ...new Set(
      match.filter((d) => !doctor || d.id === doctor).flatMap((d) => d.types),
    ),
  ];
  const phases = ["Care team", "Date & time", "Patient details", "Review"];
  if (!v.doctors.some((d) => d.enabled) && !result)
    return (
      <section className="wrap block">
        <h1>Book an appointment</h1>
        <p>
          Booking will open when the hospital publishes its first doctor
          profile.
        </p>
        <a className="btn" href="/portal">
          Patient Portal
        </a>
      </section>
    );
  if (result)
    return (
      <section className="tint block">
        <div className="panel login">
          <CheckCircle className="success" />
          <h2>Appointment {result.status.toLowerCase()}</h2>
          <p>
            Reference <strong>{ref}</strong>
          </p>
          <p>
            {label(v.doctors, result.doctor)} · {result.type}
            <br />
            {result.time && pretty(result.day) + " at " + result.time}
          </p>
          {result.status === "Held" && (
            <p>
              Your time is held for 10 minutes. Complete payment to keep this
              slot.
            </p>
          )}
          <a
            className="btn"
            href={
              result.status === "Held"
                ? "/portal/billing"
                : "/portal/appointments"
            }
          >
            {result.status === "Held"
              ? "Continue to payment"
              : "My appointments"}
          </a>
        </div>
      </section>
    );
  return (
    <div className="tint">
      <section className="wrap block">
        <div className="kicker">{s.name} Hospital</div>
        <h1>{prior ? "Reschedule your visit" : "Book an appointment"}</h1>
        <p>
          For routine visits only. For emergencies, contact local emergency
          services. {v.demo && "Use fictional details only."}
        </p>
        <div className="booking">
          <div className="panel stack">
            <div className="steps">
              {phases.map((x, i) => (
                <button
                  key={x}
                  disabled={i > step}
                  onClick={() => S(i)}
                  className={i === step ? "on" : ""}
                >
                  {x}
                </button>
              ))}
            </div>
            {step === 0 && (
              <>
                <label>
                  Medical specialty
                  <select
                    disabled={!!prior}
                    value={dep}
                    onChange={(e) => {
                      D(e.target.value);
                      L("");
                      B("");
                      T(
                        v.doctors.find((d) => d.department === e.target.value)
                          ?.types[0] || "In person",
                      );
                      reset();
                    }}
                  >
                    <option value="">Choose a specialty</option>
                    {s.departments.map((a) => (
                      <option value={a.id} key={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Hospital location
                  <select
                    disabled={!!prior}
                    value={loc}
                    onChange={(e) => {
                      L(e.target.value);
                      B("");
                      reset();
                    }}
                  >
                    <option value="">Any available location</option>
                    {s.locations
                      .filter((a) =>
                        v.doctors.some(
                          (d) =>
                            (!dep || d.department === dep) &&
                            d.location === a.id,
                        ),
                      )
                      .map((a) => (
                        <option value={a.id} key={a.id}>
                          {a.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Doctor
                  <select
                    disabled={!!prior}
                    value={doctor}
                    onChange={(e) => {
                      B(e.target.value);
                      reset();
                    }}
                  >
                    <option value="">First available specialist</option>
                    {match.map((a) => (
                      <option value={a.id} key={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Appointment type
                  <select
                    disabled={!!prior}
                    value={choices.includes(type) ? type : ""}
                    onChange={(e) => {
                      T(e.target.value);
                      reset();
                    }}
                  >
                    <option value="">Choose visit type</option>
                    {visits
                      .filter((t) => choices.includes(t))
                      .map((a) => (
                        <option key={a}>{a}</option>
                      ))}
                  </select>
                </label>
                {dep && !d && (
                  <p>Choose an available visit type or another location.</p>
                )}
                <button
                  className="btn"
                  disabled={!dep || !d}
                  onClick={() => {
                    B(d.id);
                    S(1);
                  }}
                >
                  Choose date & time
                </button>
              </>
            )}
            {step === 1 && (
              <>
                <h3>Select a time · {s.zone}</h3>
                {dates.length > 0 ? (
                  <>
                    <label>
                      Date
                      <select
                        value={date}
                        onChange={(e) => {
                          A(e.target.value);
                          C("");
                          W(false);
                        }}
                      >
                        {dates.map((x) => (
                          <option key={x} value={x}>
                            {pretty(x)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="actions pills times">
                      {times.map((t) => (
                        <button
                          key={t}
                          aria-pressed={time === t && !wait}
                          onClick={() => {
                            C(t);
                            W(false);
                          }}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <p>No open slots in the next 60 days.</p>
                )}
                {!prior && (
                  <label>
                    <input
                      type="checkbox"
                      checked={wait}
                      onChange={(e) => W(e.target.checked)}
                    />
                    Join the waiting list instead
                  </label>
                )}
                <button
                  className="btn"
                  disabled={!wait && !times.includes(time)}
                  onClick={() => S(2)}
                >
                  Continue
                </button>
              </>
            )}
            {step === 2 &&
              (!m ? (
                <Access v={v} send={send} />
              ) : (
                <form
                  className="stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    S(3);
                  }}
                >
                  {m.role === "Patient" ? (
                    <>
                      <label>
                        Patient name
                        <input
                          required
                          value={name ?? m.name}
                          onChange={(e) => N(e.target.value)}
                        />
                      </label>
                      <label>
                        Contact number
                        <input
                          type="tel"
                          required
                          minLength={5}
                          value={phone ?? m.phone}
                          placeholder={v.demo ? "555 0100" : ""}
                          onChange={(e) => F(e.target.value)}
                        />
                      </label>
                      <p>{m.email}</p>
                    </>
                  ) : (
                    <label>
                      Patient
                      <select
                        disabled={!!prior}
                        value={patient}
                        required
                        onChange={(e) => P(e.target.value)}
                      >
                        <option value="">Select patient</option>
                        {people.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    <input
                      required
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => Y(e.target.checked)}
                    />
                    I confirm the details and accept the{" "}
                    <a href="/privacy" target="_blank">
                      privacy notice
                    </a>
                    .
                  </label>
                  <button className="btn">Review appointment</button>
                </form>
              ))}
            {step === 3 && person && d && (
              <>
                <h3>{name || person.name}</h3>
                <p>
                  {d.name} · {type}
                  <br />
                  {label(s.locations, d.location)}
                  <br />
                  {wait
                    ? "Waiting list"
                    : pretty(date) + " · " + time + " · " + s.zone}
                </p>
                <strong>
                  {wait
                    ? "No charge to join"
                    : money(prior?.fee || d.fee, s) +
                      (s.prepay && !prior
                        ? " due within 10 minutes"
                        : " consultation fee")}
                </strong>
                {d.approval && <small>Doctor approval is required.</small>}
                <button
                  className="btn"
                  disabled={saving}
                  onClick={async () => {
                    U(true);
                    const res = await send(
                      prior ? "move" : wait ? "wait" : "book",
                      {
                        id: prior?.id,
                        doctor: d.id,
                        patient: person.id,
                        type,
                        day: wait ? plus(v.now, 1) : date,
                        time: wait ? "09:00" : time,
                        name: name || person.name,
                        phone: phone || person.phone,
                        consent,
                      },
                    );
                    if (res) R(res.target);
                    else S(1);
                    U(false);
                  }}
                >
                  {wait
                    ? "Join waiting list"
                    : prior
                      ? "Confirm new time"
                      : s.prepay
                        ? "Reserve & pay"
                        : "Confirm appointment"}
                </button>
              </>
            )}
            {step > 0 && <button onClick={() => S(step - 1)}>Back</button>}
          </div>
          <aside className="panel stack">
            <h3>Visit summary</h3>
            {d && dep ? (
              <>
                <b>{d.name}</b>
                <span>{label(s.departments, d.department)}</span>
                <p>
                  <MapPin />
                  {label(s.locations, d.location)}
                </p>
                <p>
                  <Clock />
                  {type} · {d.duration} min
                </p>
                {!!time && !wait && (
                  <p>
                    <CalendarDays />
                    {pretty(date)} · {time}
                  </p>
                )}
                <strong>{money(prior?.fee || d.fee, s)}</strong>
              </>
            ) : (
              <p>
                Choose a specialty to see the clinician, location and
                consultation fee.
              </p>
            )}
          </aside>
        </div>
      </section>
    </div>
  );
}
