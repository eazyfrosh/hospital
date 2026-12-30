import { useState } from "react";
import { Doctor, Site, visits, initialDoctors, isAdmin } from "../lib/model";
import type { Props } from "./App";
import { Select } from "./Portal";
import Image from "next/image";
function Media({
  title,
  value,
  set,
  demo,
}: {
  title: string;
  value: string;
  set: (s: string) => void;
  demo: boolean;
}) {
  const [error, E] = useState("");
  const files = [
    "/mark.svg",
    ...[
      "welcome",
      ...Array.from({ length: 9 }, (_, i) => "d" + i),
      2,
      4,
      5,
      6,
      7,
      8,
      9,
      11,
      12,
      13,
      14,
      15,
      16,
      19,
      23,
      25,
      28,
      29,
      30,
      31,
      32,
      34,
    ].map((x) => "/media/" + x + ".webp"),
  ];
  return (
    <div>
      <label>
        {title}
        <select value={value} onChange={(e) => set(e.target.value)}>
          {Array.from(new Set([...files, value])).map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <Image
        src={value}
        width={125}
        height={90}
        alt={title + " preview"}
        unoptimized
      />
      {!demo && (
        <label>
          Upload photo
          <input
            accept="image/jpeg,image/png,image/webp"
            type="file"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) {
                const res = await fetch("/api/media", {
                  method: "POST",
                  body: f,
                });
                if (res.ok) set((await res.json()).path);
                else E("Check storage configuration or image type.");
              }
            }}
          />
          {error}
        </label>
      )}
    </div>
  );
}
export function ManageDoctors({ v, send }: Props) {
  const admin = isAdmin(v.user!.role),
    me = admin ? v.doctors[0] : v.doctors.find((d) => d.id === v.user!.id);
  const fresh = (): Doctor => ({
    ...initialDoctors[0],
    id: "doc-" + crypto.randomUUID(),
    name: "",
    qualification: "",
    description: "",
    location: v.site.locations[0].id,
    department: v.site.departments[0].id,
  });
  const [d, D] = useState(() => me || fresh()),
    [info, I] = useState("");
  function write(change: Partial<Doctor>) {
    I("");
    D({ ...d, ...change });
  }
  return (
    <div className="panel stack">
      {admin && (
        <div className="actions">
          <label>
            Doctor profile
            <select
              value={d.id}
              onChange={(e) => {
                D(v.doctors.find((x) => x.id === e.target.value)!);
                I("");
              }}
            >
              {!v.doctors.some((x) => x.id === d.id) && (
                <option value={d.id}>New doctor</option>
              )}
              {v.doctors.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <button
            className="btn secondary"
            onClick={() => {
              D(fresh());
              I("");
            }}
          >
            Add doctor
          </button>
        </div>
      )}
      <small>Profile ID · {d.id}</small>
      <form
        className="formgrid"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await send("doctor", d)) I("Doctor profile saved.");
        }}
      >
        {(
          [
            "name",
            "qualification",
            "years",
            "fee",
            "languages",
            "start",
            "end",
            "duration",
            "days",
            "holidays",
          ] as const
        ).map((k, i) => (
          <label key={k}>
            {
              [
                "Full name",
                "Qualifications",
                "Experience in years",
                "Consultation fee",
                "Languages",
                "Start hour (24-hour)",
                "End hour (24-hour)",
                "Duration in minutes (15-minute increments)",
                "Weekdays (0 = Sunday, comma separated)",
                "Holidays (YYYY-MM-DD, comma separated)",
              ][i]
            }
            <input
              disabled={!admin && i < 4}
              required={k !== "holidays"}
              type={typeof d[k] === "number" ? "number" : "text"}
              value={d[k]}
              onChange={(e) =>
                write({
                  [k]:
                    typeof d[k] === "number"
                      ? Number(e.target.value)
                      : e.target.value,
                })
              }
            />
          </label>
        ))}
        {admin && (
          <>
            <Select
              title="Specialty"
              required
              list={v.site.departments}
              value={d.department}
              set={(department) => write({ department })}
            />
            <Select
              title="Location"
              required
              list={v.site.locations}
              value={d.location}
              set={(location) => write({ location })}
            />
            <label>
              <input
                type="checkbox"
                checked={d.enabled}
                onChange={(e) => write({ enabled: e.target.checked })}
              />
              Active profile
            </label>
          </>
        )}
        <label>
          <input
            type="checkbox"
            checked={d.approval}
            onChange={(e) => write({ approval: e.target.checked })}
          />
          Require approval
        </label>
        <div className="actions full">
          {visits.map((t) => (
            <label key={t}>
              <input
                type="checkbox"
                checked={d.types.includes(t)}
                onChange={(e) =>
                  write({
                    types: e.target.checked
                      ? [...d.types, t]
                      : d.types.filter((x) => x !== t),
                  })
                }
              />
              {t}
            </label>
          ))}
        </div>
        <Media
          title="Portrait"
          value={d.image}
          set={(image) => write({ image })}
          demo={v.demo}
        />
        <label className="full">
          Biography & areas of expertise
          <textarea
            required
            value={d.description}
            onChange={(e) => write({ description: e.target.value })}
          />
        </label>
        <button className="btn">Save changes</button>
        <span role="status">{info}</span>
      </form>
    </div>
  );
}
export function CMS({ v, send }: Props) {
  const [s, S] = useState<Site>(v.draft || v.site),
    [info, I] = useState(v.draft ? "Editing saved draft" : "");
  function change(p: Partial<Site>) {
    S({ ...s, ...p });
    I("Unsaved changes");
  }
  const admin = isAdmin(v.user!.role);
  const save = async (publish: boolean) => {
    if (await send("site", { site: s, publish }))
      I(publish ? "Changes published." : "Draft saved.");
  };
  return (
    <div className="panel stack">
      <div className="title">
        <h3>Site settings</h3>
        <a href="/" target="_blank">
          Open website
        </a>
      </div>
      <div className="actions">
        <button className="btn secondary" onClick={() => save(false)}>
          Save draft
        </button>
        <button className="btn" onClick={() => save(true)}>
          Publish changes
        </button>
        <span role="status">{info}</span>
      </div>
      <details open>
        <summary>Brand & homepage</summary>
        <div className="formgrid">
          {(
            [
              "name",
              "navy",
              "accent",
              "headline",
              "second",
              "subtitle",
              "sections",
              "nav",
              "news",
              "footer",
              "seo",
              "phone",
              "emergency",
              "email",
              "hours",
              "insurers",
            ] as const
          ).map((k, i) => (
            <label key={k}>
              {
                [
                  "Hospital name",
                  "Navy",
                  "Accent",
                  "Headline",
                  "Headline line two",
                  "Introduction",
                  "Section order (comma separated)",
                  "Navigation labels (separate with |)",
                  "Announcements",
                  "Footer",
                  "SEO description",
                  "Phone",
                  "Emergency number",
                  "Contact email",
                  "Opening hours",
                  "Insurance information",
                ][i]
              }
              <input
                type={i === 1 || i === 2 ? "color" : "text"}
                value={s[k]}
                onChange={(e) => change({ [k]: e.target.value })}
              />
            </label>
          ))}
          <Media
            title="Logo & favicon"
            demo={v.demo}
            value={s.logo}
            set={(logo) => change({ logo })}
          />
          <Media
            title="Hero photo"
            demo={v.demo}
            value={s.hero}
            set={(hero) => change({ hero })}
          />
        </div>
      </details>
      {admin && (
        <details>
          <summary>Appointment policy</summary>
          <div className="formgrid">
            <label>
              Currency
              <select
                value={s.currency}
                onChange={(e) => change({ currency: e.target.value })}
              >
                {["NGN", "USD", "GHS", "ZAR", "KES"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              IANA time zone
              <input
                value={s.zone}
                onChange={(e) => change({ zone: e.target.value })}
              />
            </label>
            {(["open", "close"] as const).map((k) => (
              <label key={k}>
                {k} hour
                <input
                  type="number"
                  value={s[k]}
                  onChange={(e) => change({ [k]: Number(e.target.value) })}
                />
              </label>
            ))}
            <label>
              <input
                type="checkbox"
                checked={s.prepay}
                onChange={(e) => change({ prepay: e.target.checked })}
              />
              Require prepayment
            </label>
          </div>
        </details>
      )}
      {(["departments", "locations", "articles", "faqs"] as const).map((k) => (
        <details key={k}>
          <summary className="capitalize">{k}</summary>
          {s[k].map((x, i) => (
            <details key={x.id}>
              <summary>{x.name || "New item"}</summary>
              <div className="stack">
                {(["name", "description", "image"] as const).map((field) => {
                  const set = (value: string) =>
                    change({
                      [k]: s[k].map((t, j) =>
                        i === j ? { ...t, [field]: value } : t,
                      ),
                    });
                  return field === "image" ? (
                    k === "faqs" ? null : (
                      <Media
                        key={field}
                        value={x.image}
                        title="Image"
                        set={set}
                        demo={v.demo}
                      />
                    )
                  ) : (
                    <label key={field}>
                      {field}
                      <textarea
                        value={x[field]}
                        onChange={(e) => set(e.target.value)}
                      />
                    </label>
                  );
                })}
                <button
                  className="danger"
                  onClick={() =>
                    change({ [k]: s[k].filter((t) => t.id !== x.id) })
                  }
                >
                  Remove item
                </button>
              </div>
            </details>
          ))}
          <button
            className="btn small"
            onClick={() =>
              change({
                [k]: [
                  ...s[k],
                  {
                    id: crypto.randomUUID(),
                    name: "",
                    description: "",
                    image: "/media/8.webp",
                  },
                ],
              })
            }
          >
            Add item
          </button>
        </details>
      ))}
    </div>
  );
}
