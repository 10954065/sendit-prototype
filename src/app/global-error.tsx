"use client";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", background: "#FFF6EA", color: "#16121F", fontFamily: "system-ui, sans-serif", textAlign: "center", padding: 24 }}>
        <div>
          <h1 style={{ fontSize: 28 }}>Lowkie hit a snag</h1>
          <p>Please try again in a moment.</p>
          <button onClick={reset} style={{ minHeight: 48, padding: "0 24px", borderRadius: 999, border: 0, background: "#FF5B37", fontWeight: 800 }}>Reload</button>
        </div>
      </body>
    </html>
  );
}
