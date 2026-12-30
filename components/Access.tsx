import { useState } from "react";
import { UserRound, Stethoscope, Building2 } from "lucide-react";
import { useForm } from "react-hook-form";
import type { Props } from "./App";
import { roles } from "../lib/model";
export function Access({ v, send }: { v: Props["v"]; send: Props["send"] }) {
  const [mode, M] = useState("Sign in"),
    [message, N] = useState(""),
    [factor, F] = useState<(code: string) => Promise<string>>();
  const { register, handleSubmit } = useForm<{
    email: string;
    password: string;
    name: string;
    code: string;
  }>();
  if (v.demo)
    return (
      <div className="panel login">
        <div className="kicker">Hospital demonstration</div>
        <h2>Explore the portal</h2>
        <p>
          Choose a test account. Use fictional details only.{" "}
          {v.browserDemo
            ? "Changes stay in this tab."
            : "Demo profiles share saved changes."}
        </p>
        {(
          [
            ["Patient", UserRound, "Ayo Lawson"],
            ["Doctor", Stethoscope, v.doctors[0]?.name || "Clinician"],
            ["Super Administrator", Building2, "Hospital operations"],
          ] as const
        ).map(([role, I, name]) => (
          <button
            className="rowlink"
            key={role}
            onClick={() => send("login", { role })}
          >
            <I />
            <span>
              {role}
              <small>{name}</small>
            </span>
          </button>
        ))}
        <details>
          <summary>Other staff and doctors</summary>
          <div className="stack">
            {v.doctors.map((d) => (
              <button
                key={d.id}
                onClick={() => send("login", { role: "Doctor", id: d.id })}
              >
                {d.name}
              </button>
            ))}
            {roles.slice(3).map((role) => (
              <button onClick={() => send("login", { role })} key={role}>
                {role}
              </button>
            ))}
          </div>
        </details>
      </div>
    );
  return (
    <form
      className="panel login stack"
      onSubmit={handleSubmit(async (values) => {
        N("");
        try {
          const { authenticate } = await import("../lib/clientAuth");
          const result = factor
            ? { token: await factor(values.code), enrollment: undefined }
            : await authenticate(mode, values);
          if (factor && !result.token) {
            F(undefined);
            M("Sign in");
            N("Authenticator enrolled. Sign in with your new code.");
            return;
          }
          if (result.factor) {
            F(() => result.factor);
            N(
              result.enrollment
                ? "Enter this setup key in a private authenticator app, then submit its code. " +
                    result.enrollment
                : "Enter the code from your authenticator.",
            );
            return;
          }
          if (result.token) {
            await send("login", { token: result.token, consent: true });
            return;
          }
          N("Check your email, then sign in.");
          M("Sign in");
        } catch {
          N(
            "Unable to sign in. Verify your email and credentials or request a password reset.",
          );
        }
      })}
    >
      <h2>{mode}</h2>
      {process.env.NEXT_PUBLIC_HOSPITAL_STAGING === "true" && (
        <p>
          Test site. Use a test account and fictional details only. Changes are
          saved.
        </p>
      )}
      {factor ? (
        <label>
          Authentication code
          <input {...register("code")} required />
        </label>
      ) : (
        <>
          {mode === "Register" && (
            <label>
              Full name
              <input {...register("name")} required />
            </label>
          )}
          <label>
            Email
            <input type="email" required {...register("email")} />
          </label>
          {mode !== "Reset password" && (
            <label>
              Password
              <input
                type="password"
                required
                minLength={10}
                {...register("password")}
              />
            </label>
          )}
          <label>
            <input type="checkbox" required />I agree to the{" "}
            <a href="/privacy">privacy notice</a>.
          </label>
        </>
      )}
      {message && <p role="status">{message}</p>}
      <button className="btn">{factor ? "Verify" : mode}</button>
      {["Register", "Sign in", "Reset password", "Set up authenticator"]
        .filter((x) => x !== mode)
        .map((x) => (
          <button
            type="button"
            key={x}
            onClick={() => {
              N("");
              M(x);
              F(undefined);
            }}
          >
            {x}
          </button>
        ))}
    </form>
  );
}
