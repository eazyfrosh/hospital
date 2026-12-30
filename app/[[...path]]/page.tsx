import { notFound } from "next/navigation";
import App from "../../components/App";
import { readPublic, demo, browserDemo } from "../../lib/storage";

import { resources, routes } from "../../lib/model";
import { cache } from "react";
export const dynamic = "force-dynamic";
type P = { params: Promise<{ path?: string[] }> };
const load = cache(async () => readPublic());
export async function generateMetadata({ params }: P) {
  const v = await load(),
    path = (await params).path || [],
    s = v.site;
  const item = [
    ...s.departments,
    ...s.articles,
    ...s.locations,
    ...v.doctors,
  ].find((x) => x.id === path[1]);
  const title = [
    item?.name ||
      resources[path[0]]?.[0] ||
      path[0]?.replace(/^./, (c) => c.toUpperCase()),
    s.name + " Hospital",
  ]
    .filter(Boolean)
    .join(" | ");
  const canonical = (process.env.APP_ORIGIN || "") + "/" + path.join("/");
  return {
    title,
    description: s.seo,
    icons: { icon: s.logo },
    alternates: { canonical },
    openGraph: { title, description: s.seo },
    robots: {
      index:
        !demo &&
        process.env.NEXT_PUBLIC_HOSPITAL_STAGING !== "true" &&
        !["portal", "appointment"].includes(path[0]),
    },
  };
}
export default async function Page({ params }: P) {
  const path = (await params).path || [],
    v = await load();
  if (
    ![
      ...routes,
      ...Object.keys(resources),
      "portal",
      "appointment",
      "faq",
    ].includes(path[0] || "") ||
    path.length > 2
  )
    notFound();
  if (
    path[1] &&
    path[0] !== "portal" &&
    !(
      {
        doctors: v.doctors,
        locations: v.site.locations,
        services: v.site.departments,
        wellness: v.site.articles,
      } as Record<string, { id: string }[]>
    )[path[0]]?.some((x) => x.id === path[1])
  )
    notFound();
  const person =
    path[0] === "doctors" ? v.doctors.find((d) => d.id === path[1]) : undefined;
  const schema =
    process.env.APP_ORIGIN &&
    !demo &&
    process.env.PUBLISH_VERIFIED_DIRECTORY === "yes" &&
    (person || !path.length)
      ? {
          "@context": "https://schema.org",
          "@type": person ? "Physician" : "Hospital",
          name: person?.name || v.site.name + " Hospital",
          url: process.env.APP_ORIGIN + "/" + path.join("/"),
          telephone: v.site.phone,
        }
      : null;
  return (
    <>
      {schema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(schema).replaceAll("<", "\\u003c"),
          }}
        />
      )}
      <App start={"/" + path.join("/")} initial={v} browserDemo={browserDemo} />
    </>
  );
}
