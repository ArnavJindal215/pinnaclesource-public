import React from "react";

type Props = { children: React.ReactNode; fallback?: React.ReactNode };
type State = { error: Error | null };

const RELOAD_FLAG = "pn:chunk-reloaded";

const isStaleChunk = (error: Error): boolean =>
  error.name === "ChunkLoadError" ||
  /loading chunk|loading css chunk|dynamically imported module|failed to fetch dynamically/i
    .test(error.message ?? "");

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    if (isStaleChunk(error)) {
      let already = "1";
      try { already = sessionStorage.getItem(RELOAD_FLAG) ?? ""; } catch {  }
      if (!already) {
        try { sessionStorage.setItem(RELOAD_FLAG, "1"); } catch {  }
        window.location.reload();
      }
    }
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (this.props.fallback) return this.props.fallback;

    const stale = isStaleChunk(error);

    return (
      <main style={S.page}>
        <p style={S.kicker}>{stale ? "The page is out of date" : "Something broke"}</p>
        <h1 style={S.title}>
          {stale ? "There is a newer version of Pinnacle." : "This page stopped working."}
        </h1>
        <p style={S.body}>
          {stale
            ? "We updated the site while this tab was open. Reload to get the new version. Your progress is saved."
            : "Something broke on our end. Your progress is saved, so reloading is safe."}
        </p>
        <div style={S.row}>
          <button style={{ ...S.btn, ...S.primary }} onClick={() => window.location.reload()}>
            Reload the page
          </button>
          <button style={{ ...S.btn, ...S.ghost }} onClick={() => { window.location.href = "/"; }}>
            Back to the start
          </button>
        </div>
        <p style={S.foot}>
          If it keeps happening, tell us at{" "}
          <a href="mailto:support@climbpinnacle.org" style={S.link}>support@climbpinnacle.org</a>.
        </p>
      </main>
    );
  }
}

const S: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100svh", display: "flex", flexDirection: "column",
    alignItems: "center", justifyContent: "center", textAlign: "center",
    gap: "0.35rem", padding: "2rem 1.4rem",
    background: "var(--bg, #0B0B0C)", color: "var(--text, #EFECE6)",
    fontFamily: "'Commissioner', system-ui, -apple-system, sans-serif",
  },
  kicker: {
    margin: 0, fontFamily: "'JetBrains Mono', ui-monospace, monospace",
    fontSize: "0.62rem", letterSpacing: "0.22em", textTransform: "uppercase",
    color: "var(--accent-2, #F2926C)",
  },
  title: {
    margin: "0.5rem 0 0", fontSize: "clamp(1.5rem, 4vw, 2.1rem)",
    fontWeight: 620, letterSpacing: "-0.026em", lineHeight: 1.1,
  },
  body: {
    margin: "0.7rem 0 0", maxWidth: "46ch", lineHeight: 1.6,
    fontSize: "0.95rem", color: "var(--text-soft, #A2A09B)",
  },
  row: { display: "flex", flexWrap: "wrap", gap: "0.6rem", marginTop: "1.6rem", justifyContent: "center" },
  btn: {
    font: "inherit", fontSize: "0.9rem", fontWeight: 560, minHeight: "42px",
    padding: "0 1.1rem", borderRadius: "5px", cursor: "pointer",
    transition: "background 180ms ease, border-color 180ms ease",
  },
  primary: { background: "var(--accent, #E2673F)", color: "#0B0C0E", border: "none", fontWeight: 620 },
  ghost: {
    background: "transparent", color: "var(--text, #EFECE6)",
    border: "1px solid var(--line-strong, rgba(232,227,218,0.16))",
  },
  foot: {
    margin: "1.8rem 0 0", fontSize: "0.82rem",
    color: "var(--text-faint, #6E6C67)",
  },
  link: { color: "var(--accent-2, #F2926C)" },
};
