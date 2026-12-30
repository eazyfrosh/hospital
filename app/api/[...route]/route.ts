import { handle, json, error, rate } from "../../../lib/api";
import {
  browserDemo,
  store,
  identity,
  demo,
  hasPay,
  readPublic,
} from "../../../lib/storage";
import { integrations } from "../../../lib/integrations";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const url = new URL(request.url);
  if (
    request.method === "GET" &&
    url.pathname === "/api/view" &&
    !url.searchParams.has("portal")
  ) {
    try {
      rate((request.headers.get("x-real-ip") || "anonymous") + "public", 250);
      return json({ view: await readPublic() });
    } catch (e) {
      return error(e);
    }
  }
  if (browserDemo)
    return json({ error: "This demo runs in the browser only." }, 403);
  return (
    (await integrations(request)) ||
    handle(request, {
      store,
      identity,
      demo,
      pay: hasPay,
      origin: process.env.APP_ORIGIN,
    })
  );
}
export const POST = GET;
