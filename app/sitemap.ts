import { routes, resources } from "../lib/model";
import { readPublic } from "../lib/storage";
export const dynamic = "force-dynamic";
export default async function sitemap() {
  const db = await readPublic();
  const paths = [
    ...routes,
    ...Object.keys(resources),
    "faq",
    ...db.site.departments.map((d) => "services/" + d.id),
    ...db.site.articles.map((d) => "wellness/" + d.id),
    ...db.site.locations.map((d) => "locations/" + d.id),
    ...db.doctors.filter((d) => d.enabled).map((d) => "doctors/" + d.id),
  ];
  return [...new Set(paths)].map((p) => ({
    url: (process.env.APP_ORIGIN || "http://localhost:3000") + "/" + p,
  }));
}
