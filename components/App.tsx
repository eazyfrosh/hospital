"use client";
import React, { useState, useEffect, lazy, Suspense } from "react";
import { blank, View } from "../lib/model";
import { Home, Content, Header, Footer } from "./Public";
import { motion } from "framer-motion";
const Booking = lazy(() => import("./Booking"));
const Portal = lazy(() => import("./Portal"));
export type Send = (
  action: string,
  x?: object,
) => Promise<{ target: string; view: View } | undefined>;
export type Props = { v: View; send: Send; query: URLSearchParams };
export default function App({
  start,
  initial,
  browserDemo = false,
}: {
  start: string;
  initial?: Partial<View>;
  browserDemo?: boolean;
}) {
  const [v, set] = useState<View>({ ...blank, ...initial }),
    [loaded, ready] = useState(false),
    [err, report] = useState(""),
    [wait, busy] = useState(false),
    [query, Q] = useState(new URLSearchParams());
  const [path, id] = start.slice(1).split("/");
  const send: Send = async (action, x = {}) => {
    report("");
    busy(true);
    try {
      const r = browserDemo
        ? (await import("../lib/preview")).preview(action, x)
        : await fetch("/api/" + action, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(x),
          });
      const data = await r.json();
      if (!r.ok) throw Error(data.error || "Could not save changes.");
      set(data.view);
      return data;
    } catch (e) {
      report(
        e instanceof Error
          ? e.message
          : "Connection interrupted. Please retry.",
      );
    } finally {
      busy(false);
    }
  };
  useEffect(() => {
    Q(new URLSearchParams(location.search));
    let alive = true;
    let first = true;
    const refresh = async () => {
      try {
        const portal =
          path === "portal" || path === "appointment"
            ? first
              ? "1"
              : "0"
            : null;
        const r = browserDemo
          ? (await import("../lib/preview")).preview("view", {}, portal)
          : await fetch(
              "/api/view" + (portal === null ? "" : "?portal=" + portal),
              { cache: "no-store" },
            );
        if (!r.ok) throw Error();
        const data = await r.json();
        if (alive) {
          first = false;
          set(data.view);
          ready(true);
        }
      } catch {
        if (alive) report("Unable to load hospital data. Refresh to retry.");
      }
    };
    refresh();
    const t = setInterval(() => {
      if (
        !document.hidden &&
        ["appointment", "portal", "doctors"].includes(path)
      )
        refresh();
    }, 15000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [path, browserDemo]);
  const s = v.site,
    props = { v, send, query },
    privatePage = path === "portal";
  const loading = (
    <div className="wrap block" role="status">
      Opening your hospital…
    </div>
  );
  return (
    <div
      style={{ "--green": s.accent, "--ink": s.navy } as React.CSSProperties}
      className="shell"
    >
      <a href="#main" className="skip">
        Skip to content
      </a>
      {(!privatePage || !v.user) && <Header v={v} path={path} />}
      {err && (
        <button className="error" role="alert" onClick={() => report("")}>
          {err} ×
        </button>
      )}
      {wait && (
        <div role="status" className="saving">
          Working…
        </div>
      )}
      <motion.main
        id="main"
        initial={false}
        animate={{ opacity: 1 }}
        aria-busy={wait}
      >
        <Suspense fallback={loading}>
          {path === "appointment" || privatePage ? (
            !loaded ? (
              loading
            ) : privatePage ? (
              <Portal {...props} tab={id || "overview"} />
            ) : (
              <Booking {...props} />
            )
          ) : path ? (
            <div className={path === "doctors" ? "tint" : ""}>
              <div className="wrap block">
                <Content v={v} path={path} id={id} />
              </div>
            </div>
          ) : (
            <Home v={v} />
          )}
        </Suspense>
      </motion.main>
      {!privatePage && <Footer s={s} />}
    </div>
  );
}
