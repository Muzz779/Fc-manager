"use client";
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "4rem 1.5rem", maxWidth: "36rem", margin: "0 auto", lineHeight: 1.5 }}>
        <title>Something broke | Thresh</title>
        <h1>Something broke</h1>
        <p>Your saved work has not been touched. Reload to carry on.</p>
        <button onClick={reset} style={{ font: "inherit", fontWeight: 600, padding: ".7rem 1.1rem" }}>Reload</button>
      </body>
    </html>
  );
}
