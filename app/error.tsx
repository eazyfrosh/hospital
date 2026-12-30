"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="wrap block">
      <h1>We couldn’t open this page</h1>
      <p>Check the connection or hospital configuration.</p>
      <button className="btn" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
