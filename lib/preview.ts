import { error, json, runAction } from "./api";
import { seed, normalizeCurrency, type State } from "./engine";

const key = "alderwell.demo.v1";
type Snapshot = { db: State; token: string };

// Never read a real session cookie or send the tab's sample data to a server.
export function preview(
  action: string,
  data: object,
  portal: string | null = null,
): Response {
  let saved: string | null;
  try {
    saved = sessionStorage.getItem(key);
  } catch {
    saved = null;
  }
  const fresh = () => ({ db: seed(true), token: "" });
  let snapshot: Snapshot;
  try {
    snapshot = saved ? JSON.parse(saved) : fresh();
  } catch {
    snapshot = fresh();
  }
  const { db, token } = snapshot;
  try {
    normalizeCurrency(db, true);
    const { result, session } = runAction(
      db,
      { demo: true, pay: false },
      token,
      action,
      { ...data },
      portal,
    );
    result.view.browserDemo = true;
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({ db, token: session ?? token }),
      );
    } catch {
      if (action !== "view")
        return json(
          { error: "Allow browser storage to use the demo portal." },
          503,
        );
    }
    return json(result);
  } catch (e) {
    return error(e);
  }
}
