"use client";
/** The styles may be what failed, so this page brings its own. */
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0, minHeight: "100vh", background: "#ff5230", color: "#320823", lineHeight: 1.5 }}>
        <title>Something broke | Thresh</title>
        <main style={{ padding: "18vh 1.5rem 2rem", maxWidth: "40rem" }}>
          <h1 style={{ fontSize: "clamp(3rem, 11vw, 6rem)", lineHeight: 0.95, letterSpacing: "-.03em", margin: 0 }}>Something broke</h1>
          <p style={{ fontSize: "1.2rem" }}>Your saved work has not been touched. Reload to carry on.</p>
          <button onClick={reset} style={{ font: "inherit", fontWeight: 700, padding: ".8rem 1.6rem", border: 0, borderRadius: 99, background: "#320823", color: "#fff" }}>Reload</button>
        </main>
      </body>
    </html>
  );
}
