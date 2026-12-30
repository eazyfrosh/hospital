import { demo } from "../lib/storage";
export default function robots() {
  return {
    rules: {
      userAgent: "*",
      disallow: demo ? ["/"] : ["/api/", "/portal", "/appointment"],
    },
    sitemap: process.env.APP_ORIGIN
      ? process.env.APP_ORIGIN + "/sitemap.xml"
      : undefined,
  };
}
