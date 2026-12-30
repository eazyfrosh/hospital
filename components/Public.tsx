"use client";
import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import {
  Phone,
  Ambulance,
  MapPin,
  UserRound,
  ReceiptText,
  ChevronDown,
  Search,
  Menu,
  X,
  CalendarDays,
  Stethoscope,
  Hospital,
  HeartPulse,
  PanelsTopLeft,
  ShieldPlus,
  Clock3,
  SlidersHorizontal,
  Globe2,
  Video,
  BookOpen,
  Plus,
  Mail,
  Building2,
  HandHeart,
  Microscope,
} from "lucide-react";
import {
  View,
  Topic,
  Doctor,
  Site,
  resources,
  routes,
  patientLinks,
  days,
  label,
  pretty,
  money,
  visits,
} from "../lib/model";
export const book = "/appointment";
export const portal = "/portal";
export function Brand({ s }: { s: Site }) {
  return (
    <a href="/" className="brand">
      <Image src={s.logo} width={50} height={50} unoptimized alt="" />
      <span>
        {s.name}
        <small>Hospital</small>
      </span>
    </a>
  );
}
export function Picture({ item }: { item: Topic }) {
  return (
    <div className="photo">
      <Image
        fill
        sizes="(max-width:700px) 100vw, 42vw"
        src={item.image}
        alt={item.name + " illustration"}
        style={{ objectFit: "cover" }}
      />
    </div>
  );
}
export const navLabels = [
  "Home",
  "Find a Doctor",
  "Medical Services",
  "Patients & Visitors",
  "Locations",
  "Health & Wellness",
  "About Us",
  "Contact",
];
export function Header({ v, path }: { v: View; path: string }) {
  const s = v.site;
  const [open, set] = useState(""),
    [q, query] = useState("");
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    function close(e: Event) {
      if (!ref.current?.contains(e.target as Node)) set("");
    }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  const toggle = (x: string) => set(open === x ? "" : x);
  const links = [
    ...routes.map((p, i) => [navLabels[i], p]),
    ...Object.entries(resources).map(([k, r]) => [r[0], k]),
    ...["doctors", "services", "locations", "wellness"].flatMap((p, i) =>
      [v.doctors, s.departments, s.locations, s.articles][i].map((x) => [
        x.name,
        p + "/" + x.id,
        x.description,
      ]),
    ),
    ["Book an Appointment", "appointment"],
    ["Patient portal", "portal"],
    ["Pay a Bill", "portal/billing"],
  ];
  return (
    <header
      ref={ref}
      onKeyDown={(e) => {
        if (e.key === "Escape") set("");
      }}
    >
      <div className="utility">
        <div className="wrap">
          <a href="/emergency">
            <Ambulance /> Emergency <span>{s.emergency}</span>
          </a>
          <a href="/contact">
            <Phone />
            {s.phone}
          </a>
          <small className="demo">
            {v.demo
              ? "Demo hospital"
              : process.env.NEXT_PUBLIC_HOSPITAL_STAGING === "true"
                ? "Test hospital"
                : ""}
          </small>
          <a href="/locations">
            <MapPin />
            Locations
          </a>
          <a href="/portal/billing">
            <ReceiptText />
            Pay a Bill
          </a>
          <a href={portal}>
            <UserRound />
            Patient Portal
          </a>
        </div>
      </div>
      <div className="wrap primary">
        <Brand s={s} />
        <nav className={open === "menu" ? "show" : ""}>
          {routes.map((p, i) =>
            i === 2 || i === 3 ? (
              <button
                className={"drop " + (path === p ? "current" : "")}
                key={i}
                aria-expanded={open === p}
                onClick={() => toggle(p)}
              >
                {s.nav.split("|")[i] || navLabels[i]}
                <ChevronDown size={14} />
              </button>
            ) : (
              <a className={path === p ? "current" : ""} key={i} href={"/" + p}>
                {s.nav.split("|")[i] || navLabels[i]}
              </a>
            ),
          )}
          <a className="mobile" href="/portal">
            Patient Portal
          </a>
        </nav>
        <button
          aria-label="Search"
          className="icon"
          onClick={() => toggle("search")}
        >
          <Search />
        </button>
        <a href={book} className="btn">
          <CalendarDays />
          Book <span>an </span>Appointment
        </a>
        <button
          className="icon hamburger"
          aria-label="Menu"
          onClick={() => toggle("menu")}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && open !== "menu" && (
        <div className="dropdown">
          <div className="wrap">
            <button
              className="icon close"
              onClick={() => set("")}
              aria-label="Close"
            >
              <X />
            </button>
            {open === "search" ? (
              <>
                <h3>Search the hospital</h3>
                <input
                  autoFocus
                  type="search"
                  placeholder="Search doctors, services, locations or articles"
                  aria-label="Search hospital"
                  value={q}
                  onChange={(e) => query(e.target.value)}
                />
                <div className="gridlinks">
                  {links
                    .filter((l) =>
                      l
                        .join(" ")
                        .toLowerCase()
                        .includes(q.trim().toLowerCase()),
                    )
                    .slice(0, 12)
                    .map(([n, p]) => (
                      <a key={p} href={"/" + p}>
                        {n}
                      </a>
                    ))}
                </div>
                {!links.some((l) =>
                  l.join(" ").toLowerCase().includes(q.trim().toLowerCase()),
                ) && (
                  <p>No matches. Try a specialty or a doctor’s last name.</p>
                )}
              </>
            ) : (
              <>
                <h3>
                  <a href={"/" + open}>
                    {open === "services"
                      ? "All medical services"
                      : "Patients & visitors"}
                  </a>
                </h3>
                <div className="gridlinks">
                  {open === "services"
                    ? s.departments.map((d) => (
                        <a key={d.id} href={"/services/" + d.id}>
                          {d.name}
                        </a>
                      ))
                    : patientLinks.map((p) => (
                        <a key={p} href={"/" + p}>
                          {resources[p]?.[0] || "Frequently asked questions"}
                        </a>
                      ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
const quick = [
  ["Find a Doctor", "doctors", Stethoscope],
  ["Book Appointment", "appointment", CalendarDays],
  ["Patient Portal", "portal", PanelsTopLeft],
  ["Pay a Bill", "portal/billing", ReceiptText],
  ["Our Locations", "locations", MapPin],
  ["Emergency Care", "emergency", Ambulance],
] as const;
export function FAQ({ s }: { s: Site }) {
  return (
    <div className="faq">
      {s.faqs.map((f) => (
        <details key={f.id}>
          <summary>
            {f.name}
            <Plus />
          </summary>
          <p>{f.description}</p>
        </details>
      ))}
    </div>
  );
}
function Gallery({ items, base }: { items: Topic[]; base: string }) {
  return (
    <div className="gallery">
      {items.map((x) => (
        <a href={"/" + base + "/" + x.id} key={x.id}>
          <Picture item={x} />
          <h3>{x.name}</h3>
          <p>{x.description}</p>
          <b>
            {base === "wellness"
              ? "Read article"
              : base === "locations"
                ? "Location details"
                : "Explore specialty"}
          </b>
        </a>
      ))}
    </div>
  );
}
export function Home({ v }: { v: View }) {
  const s = v.site;
  const [slide, change] = useState(0);
  const groups = Math.ceil(s.departments.length / 3);
  return (
    <>
      <section className="hero">
        <Image
          fill
          src={s.hero}
          priority
          alt="Illustrative portrait of a physician in the hospital atrium"
          sizes="100vw"
        />
        <div className="wrap">
          <div className="kicker">Welcome to {s.name} Hospital</div>
          <h1>
            {s.headline}
            <br />
            <em>{s.second}</em>
          </h1>
          <p>{s.subtitle}</p>
          <div className="actions">
            <a className="btn" href={book}>
              <CalendarDays />
              Book an Appointment
            </a>
            <a className="btn secondary" href="/doctors">
              <Stethoscope />
              Find a Doctor
            </a>
          </div>
        </div>
      </section>
      <div className="wrap quick">
        {quick.map(([t, p, I]) => (
          <a href={"/" + p} key={p}>
            <I />
            {t}
          </a>
        ))}
      </div>
      {s.sections.split(",").map((section) => {
        switch (section.trim()) {
          case "specialties":
            return (
              <section key={section} className="wrap block">
                <div className="title">
                  <div>
                    <div className="kicker">Medical services</div>
                    <h2>Our specialties</h2>
                  </div>
                  <a className="btn secondary" href="/services">
                    View all specialties
                  </a>
                </div>
                <Gallery
                  items={s.departments.slice(3 * slide, 3 * slide + 3)}
                  base="services"
                />
                <div className="dots">
                  {Array.from({ length: groups }, (_, i) => (
                    <button
                      key={i}
                      aria-label={"Specialty group " + (i + 1)}
                      aria-pressed={i === slide}
                      onClick={() => change(i)}
                    />
                  ))}
                </div>
              </section>
            );
          case "about":
            return (
              <section key={section} className="tint">
                <div className="wrap block split">
                  <Picture
                    item={{
                      id: "",
                      name: "Patient consultation",
                      image: "/media/23.webp",
                      description: "",
                    }}
                  />
                  <div>
                    <div className="kicker">Why {s.name}</div>
                    <h2>Care built around you</h2>
                    <p>
                      From your first visit to follow-up, find the people and
                      information you need in one place.
                    </p>
                    {(
                      [
                        ["Patient care & experience", "patients", HandHeart],
                        [
                          "Advanced technology & research",
                          "technology",
                          Microscope,
                        ],
                        ["Insurance & billing", "insurance", ShieldPlus],
                      ] as const
                    ).map(([t, p, I]) => (
                      <a className="rowlink" key={p} href={"/" + p}>
                        <I />
                        {t}
                      </a>
                    ))}
                  </div>
                </div>
              </section>
            );
          case "doctors":
            if (!v.doctors.length) return null;
            return (
              <section key={section} className="wrap block">
                <div className="title">
                  <h2>Meet our doctors</h2>
                  <a href="/doctors" className="btn secondary">
                    All doctors
                  </a>
                </div>
                <Cards v={v} docs={v.doctors.slice(0, 4)} />
              </section>
            );
          case "facilities":
            return (
              <section key={section} className="stripe">
                <div className="wrap block split">
                  <div>
                    <div className="kicker">Inside our hospital</div>
                    <h2>Facilities for every stage of care</h2>
                    <p>
                      Explore our inpatient rooms, diagnostic laboratory and
                      surgical suites before your visit.
                    </p>
                    <a className="btn light" href="/about">
                      Explore the hospital
                    </a>
                  </div>
                  <Picture
                    item={{
                      id: "",
                      name: "Operating theatre",
                      image: "/media/29.webp",
                      description: "",
                    }}
                  />
                </div>
              </section>
            );
          case "locations":
            return (
              <section key={section} className="wrap block">
                <h2>Our locations</h2>
                <Gallery items={s.locations} base="locations" />
              </section>
            );
          case "articles":
            return (
              <section key={section} className="tint">
                <div className="wrap block">
                  <h2>Health & wellness</h2>
                  <Gallery items={s.articles.slice(0, 3)} base="wellness" />
                </div>
              </section>
            );
          case "faq":
            return (
              <section key={section} className="wrap block split">
                <div>
                  <div className="kicker">Patient resources</div>
                  <h2>Frequently asked questions</h2>
                  <a href="/contact" className="btn secondary">
                    Contact us
                  </a>
                </div>
                <FAQ s={s} />
              </section>
            );
        }
      })}
    </>
  );
}
export function Cards({ docs, v }: { docs: Doctor[]; v: View }) {
  return (
    <div className="docs">
      {docs.map((d) => {
        const next = days(d, v)[0];
        return (
          <article key={d.id}>
            <a href={"/doctors/" + d.id}>
              <Picture item={d} />
              <h3>{d.name}</h3>
            </a>
            <b>{label(v.site.departments, d.department)}</b>
            <p>
              {d.qualification} · {d.years} years
              <br />
              {label(v.site.locations, d.location)}
            </p>
            <small className="available">
              <Clock3 size={15} />
              {next ? "Next visit · " + pretty(next) : "Waitlist only"}
            </small>
            <div className="actions">
              <a href={"/doctors/" + d.id}>View profile</a>
              <a className="btn" href={book + "?doctor=" + d.id}>
                Book now
              </a>
            </div>
          </article>
        );
      })}
    </div>
  );
}
export function Directory({
  v,
  filter = "",
  place = "",
}: {
  v: View;
  filter?: string;
  place?: string;
}) {
  const [q, Q] = useState(""),
    [spec, S] = useState(filter),
    [loc, L] = useState(place),
    [lang, G] = useState(""),
    [type, T] = useState(""),
    [date, D] = useState(""),
    [sort, A] = useState("All"),
    [show, B] = useState(false);
  const s = v.site,
    docs = v.doctors
      .filter(
        (d) =>
          d.enabled &&
          (!spec || spec === d.department) &&
          (!loc || loc === d.location) &&
          (!lang || d.languages.includes(lang)) &&
          (!type || d.types.includes(type)) &&
          (!date || days(d, v).includes(date)) &&
          (sort !== "Available today" ||
            days(d, v)[0] === v.now.slice(0, 10)) &&
          [
            d.name,
            label(s.departments, d.department),
            label(s.locations, d.location),
            d.description,
          ]
            .join(" ")
            .toLowerCase()
            .includes(q.toLowerCase().trim()),
      )
      .sort((a, b) =>
        sort === "Lowest fee"
          ? a.fee - b.fee
          : sort === "Most experienced"
            ? b.years - a.years
            : 0,
      );
  return (
    <>
      <div className="title">
        <div className="search">
          <Search />
          <input
            aria-label="Find a doctor"
            type="search"
            placeholder="Search by name, specialty or location"
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
        </div>
        <button
          className="btn secondary"
          onClick={() => B(!show)}
          aria-expanded={show}
        >
          <SlidersHorizontal />
          Filters
        </button>
      </div>
      {show && (
        <div className="formgrid filters">
          <label>
            Specialty
            <select value={spec} onChange={(e) => S(e.target.value)}>
              <option value="">All specialties</option>
              {s.departments.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Location
            <select value={loc} onChange={(e) => L(e.target.value)}>
              <option value="">All locations</option>
              {s.locations.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Language
            <select value={lang} onChange={(e) => G(e.target.value)}>
              <option value="">All languages</option>
              {[
                ...new Set(
                  v.doctors.flatMap((d) =>
                    d.languages.split(",").map((x) => x.trim()),
                  ),
                ),
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Visit type
            <select value={type} onChange={(e) => T(e.target.value)}>
              <option value="">All types</option>
              {visits.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Available on
            <input
              type="date"
              min={v.now.slice(0, 10)}
              value={date}
              onChange={(e) => D(e.target.value)}
            />
          </label>
        </div>
      )}
      <div className="actions pills">
        {["All", "Available today", "Lowest fee", "Most experienced"].map(
          (x) => (
            <button
              key={x}
              aria-pressed={sort === x}
              onClick={() => {
                A(x);
                if (x === "All") {
                  Q("");
                  T("");
                  S("");
                  L("");
                  G("");
                  D("");
                }
              }}
            >
              {x}
            </button>
          ),
        )}
      </div>
      {docs.length ? (
        <Cards docs={docs} v={v} />
      ) : (
        <p>
          {v.doctors.length
            ? "No matches. Select All to reset the filters."
            : "The doctor directory is being set up. No appointments are available yet."}
        </p>
      )}
    </>
  );
}
export function Content({
  v,
  path,
  id,
}: {
  v: View;
  path: string;
  id: string;
}) {
  const s = v.site;
  const d = v.doctors.find((x) => x.id === id);
  if (path === "doctors" && d) {
    return (
      <div className="split profile">
        <Picture item={d} />
        <div>
          <div className="kicker">{label(s.departments, d.department)}</div>
          <h1>{d.name}</h1>
          <p>{d.description}</p>
          <p>
            {d.qualification} · {d.years} years of experience
          </p>
          <p>
            <Hospital />
            {s.name} · {label(s.locations, d.location)}
          </p>
          <p>
            <Globe2 />
            {d.languages}
          </p>
          <p>
            <Video />
            {d.types.join(" · ")}
          </p>
          <h3>{money(d.fee, s)} per visit</h3>
          <p>
            Upcoming dates ·{" "}
            {days(d, v).slice(0, 4).map(pretty).join(" / ") ||
              "Join the waitlist"}
          </p>
          <a className="btn" href={book + "?doctor=" + d.id}>
            Book an appointment
          </a>
        </div>
      </div>
    );
  }
  const arr =
    path === "services"
      ? s.departments
      : path === "locations"
        ? s.locations
        : path === "wellness"
          ? s.articles
          : [];
  const item = arr.find((a) => a.id === id);
  const r = resources[path];
  const title = (
    {
      services: "Medical services",
      locations: "Hospital locations",
      wellness: "Health & wellness",
      doctors: "Find your doctor",
      faq: "Frequently asked questions",
      contact: "Contact us",
    } as Record<string, string>
  )[path];
  if (item || r || path === "contact") {
    const name = item?.name || r?.[0] || title;
    return (
      <>
        <div className="split">
          <div>
            <div className="kicker">
              {title && item ? title : s.name + " Hospital"}
            </div>
            <h1>{name}</h1>
            <p>
              {item?.description ||
                r?.[1] ||
                "Reach our information desk for help with visits, directions or billing."}
            </p>
            <p>{r?.[2]}</p>
            {["contact", "locations", "emergency"].includes(path) && (
              <>
                <p>
                  <Phone />
                  {path === "emergency" ? s.emergency : s.phone}{" "}
                  {v.demo ? "(demo)" : ""}
                </p>
                <p>
                  <Mail />
                  {s.email}
                </p>
                <p>
                  <Clock3 />
                  {s.hours}
                </p>
              </>
            )}
            {path === "insurance" && <p>{s.insurers}</p>}
            {path !== "emergency" && (
              <a
                className="btn"
                href={
                  path === "insurance"
                    ? "/portal/billing"
                    : path === "contact"
                      ? "/portal/messages"
                      : path === "patients"
                        ? "/locations"
                        : path === "virtual"
                          ? book + "?virtual=1"
                          : item
                            ? book +
                              "?" +
                              (path === "locations"
                                ? "location"
                                : "department") +
                              "=" +
                              id
                            : "/doctors"
                }
              >
                {path === "insurance"
                  ? "Open billing"
                  : path === "contact"
                    ? "Message support"
                    : path === "patients"
                      ? "Find a location"
                      : path === "virtual" || item
                        ? "Book an appointment"
                        : "Find a doctor"}
              </a>
            )}
          </div>
          <Picture
            item={
              item || {
                name,
                id,
                description: "",
                image: "/media/" + (r?.[3] || 8) + ".webp",
              }
            }
          />
        </div>
        {path === "patients" && (
          <div className="gridlinks pad">
            {patientLinks.map((x) => (
              <a key={x} href={"/" + x}>
                {resources[x]?.[0] || "FAQs"}
              </a>
            ))}
          </div>
        )}
        {path === "about" && (
          <div className="pad">
            <h2>Hospital facilities</h2>
            <div className="gallery">
              {["Inpatient rooms", "Laboratory", "Operating theatre"].map(
                (x, i) => (
                  <div key={x}>
                    <Picture
                      item={{
                        id: "",
                        description: "",
                        name: x,
                        image: "/media/" + [11, 16, 29][i] + ".webp",
                      }}
                    />
                    <h3>{x}</h3>
                  </div>
                ),
              )}
            </div>
            <p>{s.news}</p>
          </div>
        )}
        {item && path !== "wellness" && (
          <div className="pad">
            <h2>Find your care team</h2>
            <Directory
              v={v}
              filter={path === "services" ? id : ""}
              place={path === "locations" ? id : ""}
            />
          </div>
        )}
      </>
    );
  }
  if (!title || id)
    return (
      <>
        <h1>Page not found</h1>
        <a href="/">Back to home</a>
      </>
    );
  return (
    <>
      <div className="kicker">{s.name} Hospital</div>
      <h1>{title}</h1>
      {path === "faq" ? (
        <FAQ s={s} />
      ) : path === "doctors" ? (
        <Directory v={v} />
      ) : (
        <Gallery items={arr} base={path} />
      )}
    </>
  );
}
export function Footer({ s }: { s: Site }) {
  return (
    <>
      <div className="stripe">
        <div className="wrap title">
          <h2>Ready to plan a visit?</h2>
          <div className="actions">
            <a href="/contact">Contact us</a>
            <a className="btn light" href={book}>
              <CalendarDays />
              Book an Appointment
            </a>
          </div>
        </div>
      </div>
      <footer className="wrap">
        <div>
          <Brand s={s} />
          <p>{s.footer}</p>
          <p>
            {s.phone}
            <br />
            {s.email}
          </p>
        </div>
        {[
          ["Care", "doctors", "services", "virtual", "locations", "emergency"],
          [
            "Patients",
            "patients",
            "admissions",
            "visiting",
            "insurance",
            "portal",
            "faq",
          ],
          [
            "Hospital",
            "about",
            "wellness",
            "careers",
            "contact",
            "privacy",
            "terms",
            "accessibility",
          ],
        ].map(([title, ...links]) => (
          <div key={title}>
            <strong>{title}</strong>
            {links.map((p) => (
              <a href={"/" + p} key={p}>
                {resources[p]?.[0] ||
                  navLabels[routes.indexOf(p)] ||
                  (p === "portal" ? "Patient portal" : "FAQs")}
              </a>
            ))}
          </div>
        ))}
        <small className="full">
          Demonstration only. Fictional clinicians, fees and locations.
          Photography is illustrative. Do not enter real patient information.{" "}
          <a href="/portal">Staff access</a>
        </small>
      </footer>
    </>
  );
}
export { HeartPulse, Building2, BookOpen };
