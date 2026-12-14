import React, { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, readableError, tracked } from "./api";

type IconProps = React.SVGProps<SVGSVGElement>;
const svg = (d: React.ReactNode) => (props: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7}
       strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{d}</svg>
);

export const Icons = {
  Dashboard: svg(<><path d="M3 12l9-8 9 8" /><path d="M5 10v10h14V10" /></>),
  Challenges: svg(<><path d="M4 5h16" /><path d="M4 12h16" /><path d="M4 19h10" /></>),
  Explore: svg(<><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></>),
  Progress: svg(<><path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M22 20H2" /></>),
  Summit: svg(<><path d="M3 20l6.5-13L13 14l2.5-4L21 20z" /><path d="M7.6 12.5h3.4" /></>),
  Settings: svg(<><circle cx="12" cy="12" r="3.2" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1" /></>),
  ArrowRight: svg(<><path d="M5 12h14" /><path d="M13 5l7 7-7 7" /></>),
  ArrowLeft: svg(<><path d="M19 12H5" /><path d="M11 19l-7-7 7-7" /></>),
  Check: svg(<path d="M4 12.5l5 5L20 6.5" />),
  Eye: svg(<><path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" /></>),
  EyeOff: svg(<><path d="M10.6 5.6A9.6 9.6 0 0112 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 01-2.6 3.4M6.4 6.9C3.9 8.6 2.5 12 2.5 12s3.5 6.5 9.5 6.5c1.6 0 3-.4 4.2-1" /><path d="M3.5 3.5l17 17" /></>),
  Copy: svg(<><rect x="8.5" y="8.5" width="11" height="11" rx="2" /><path d="M15.5 8.5V6.5a2 2 0 00-2-2h-7a2 2 0 00-2 2v7a2 2 0 002 2h2" /></>),
  Key: svg(<><circle cx="8" cy="15" r="3.6" /><path d="M10.6 12.4L19 4M15.5 7.5l2.5 2.5M17.5 5.5l2 2" /></>),
  X: svg(<><path d="M6 6l12 12" /><path d="M18 6L6 18" /></>),
  Alert: svg(<><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5" /><path d="M12 16.2v.2" /></>),
  Clock: svg(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5.2l3.2 1.9" /></>),
  Menu: svg(<><path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h16" /></>),
  SignOut: svg(<><path d="M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3" /><path d="M10 17l-5-5 5-5" /><path d="M5 12h11" /></>),
  Refresh: svg(<><path d="M20 12a8 8 0 11-2.6-5.9" /><path d="M20 4v4.5h-4.5" /></>),
  Inbox: svg(<><path d="M3 13h5l1.5 3h5L16 13h5" /><path d="M4.5 6h15l1.5 7v5H3v-5z" /></>),
  Record: svg(<><path d="M3 19l6-9 4 5 3-4 5 8z" /><circle cx="9" cy="10" r="1.4" /></>),
  Ascent: svg(<><path d="M5 20v-4l4-3 3 2 3-5 4 3" /><circle cx="12" cy="15" r="1.5" /><path d="M19 4v3" /></>),
  Expedition: svg(<><path d="M12 3l7 4v6c0 4-3 6.5-7 8-4-1.5-7-4-7-8V7z" /><path d="M9.5 12l1.8 1.8L15 10" /></>),
  Boss: svg(<><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /><circle cx="12" cy="12" r="2.6" /></>),
  Profile: svg(<><circle cx="12" cy="8.5" r="3.4" /><path d="M4.8 20a7.4 7.4 0 0114.4 0" /></>),
  Layers: svg(<><path d="M12 3l9 5-9 5-9-5 9-5z" /><path d="M3 13l9 5 9-5" /></>),
  Flag: svg(<><path d="M5 21V4" /><path d="M5 5h13l-2.5 4L18 13H5" /></>),
  Flame: svg(<path d="M12 3c.8 3.4 5 5.6 5 10.2A5 5 0 0 1 7 13.4c0-2.4 1.4-3.7 2.4-5.4.4 1.5 1.2 2.4 2.4 2.6C11.4 8 11.3 5.5 12 3z" />),
  Lock: svg(<><rect x="4.5" y="10.5" width="15" height="10" rx="2.2" /><path d="M8 10.5V7.6a4 4 0 018 0v2.9" /></>),
  Heart: svg(<path d="M12 20s-7.2-4.5-7.2-9.4A4.1 4.1 0 0112 8.4a4.1 4.1 0 017.2 2.2C19.2 15.5 12 20 12 20z" />),
  Play: svg(<path d="M7 4.8l12 7.2-12 7.2z" />),
  Book: svg(<><path d="M4 5.2A2.2 2.2 0 016.2 3H20v15H6.2A2.2 2.2 0 004 20.2z" /><path d="M4 18.6h16" /></>),
  Sparkle: svg(<><path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z" /><path d="M18.5 16.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" /></>),
};

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "boss";
  size?: "lg" | "md" | "sm";
  block?: boolean;
  busy?: boolean;
};

export const Button: React.FC<ButtonProps> = ({
  variant = "secondary", size = "md", block, busy, disabled, className = "", children, ...rest
}) => (
  <button
    className={[
      "pn-btn", `pn-btn--${variant}`,
      size === "md" ? "" : `pn-btn--${size}`,
      block ? "pn-btn--block" : "", className,
    ].filter(Boolean).join(" ")}
    disabled={disabled || busy}
    {...rest}
  >
    {busy && <span className="pn-spin" />}
    {children}
  </button>
);

export const Tag: React.FC<{
  tone?: "neutral" | "accent" | "done" | "warn" | "boss";
  children: React.ReactNode;
}> = ({ tone = "neutral", children }) => (
  <span className={`pn-tag${tone === "neutral" ? "" : ` pn-tag--${tone}`}`}>{children}</span>
);

export const Skeleton: React.FC<{ w?: string | number; h?: string | number; style?: React.CSSProperties }> =
  ({ w = "100%", h = 14, style }) => (
    <span className="pn-skel" style={{ display: "block", width: w, height: h, ...style }} />
  );

export const ErrorState: React.FC<{ message: string; onRetry?: () => void; compact?: boolean }> =
  ({ message, onRetry, compact }) =>
    compact ? (
      <div className="pn-notice pn-notice--error" role="alert">
        <Icons.Alert />
        <span className="pn-grow">{message}</span>
        {onRetry && <Button size="sm" variant="ghost" onClick={onRetry}><Icons.Refresh />Retry</Button>}
      </div>
    ) : (
      <div className="pn-empty" role="alert">
        <span className="pn-empty-mark" style={{ color: "var(--boss)", borderColor: "var(--boss-line)" }}>
          <Icons.Alert width={17} height={17} />
        </span>
        <p className="pn-empty-title">That did not load</p>
        <p className="pn-empty-text">{message}</p>
        {onRetry && (
          <div style={{ marginTop: "0.7rem" }}>
            <Button variant="secondary" onClick={onRetry}><Icons.Refresh />Try again</Button>
          </div>
        )}
      </div>
    );

export const Notice: React.FC<{ tone?: "error" | "success" | "warn" | "neutral"; children: React.ReactNode }> =
  ({ tone = "neutral", children }) => (
    <div className={`pn-notice${tone === "neutral" ? "" : ` pn-notice--${tone}`}`}
         role={tone === "error" ? "alert" : "status"}>
      {tone === "error" || tone === "warn" ? <Icons.Alert /> : tone === "success" ? <Icons.Check /> : null}
      <span>{children}</span>
    </div>
  );

export interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
  setData: React.Dispatch<React.SetStateAction<T | null>>;
}

export function useAsync<T>(fn: () => Promise<T>, deps: React.DependencyList): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const runId = useRef(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    const id = ++runId.current;
    let alive = true;
    setLoading(true);
    setError(null);

    tracked(fnRef.current())
      .then((result) => { if (alive && id === runId.current) setData(result); })
      .catch((cause) => {
        if (alive && id === runId.current) {
          setError(cause instanceof ApiError ? cause.message : readableError(cause));
        }
      })
      .finally(() => { if (alive && id === runId.current) setLoading(false); });

    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data, loading, error, reload, setData };
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (seconds < 60) return "just now";
  const units: Array<[number, string]> = [
    [60, "min"], [3600, "hr"], [86400, "day"], [604800, "wk"], [2629800, "mo"], [31557600, "yr"],
  ];
  for (let i = units.length - 1; i >= 0; i--) {
    const [size, name] = units[i];
    if (seconds >= size) {
      const n = Math.floor(seconds / size);
      return `${n} ${name}${n === 1 ? "" : "s"} ago`;
    }
  }
  return "just now";
}

export function duration(totalSeconds: number | null | undefined): string {
  if (totalSeconds == null) return "";
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return s ? `${m}m ${s}s` : `${m}m`;
}

export const countWords = (text: string): number =>
  text.trim() ? text.trim().split(/\s+/).length : 0;

export const difficultyTone = (key: string): "neutral" | "done" | "warn" | "boss" =>
  ({ Beginner: "done", Medium: "neutral", Intermediate: "warn",
     Advanced: "warn", Expert: "boss" } as const)[key as "Beginner"] ?? "neutral";


export type CodeShape = "function" | "class" | "repair" | "output" | "none";

export const shapeOfCode = (kind?: string | null, starter?: string | null): CodeShape =>
  kind ? codeShape({ question_type: "code_response", metadata: { kind } })
       : (starter ?? "").trim() ? "function" : "output";

export const codeShape = (q: {
  question_type: string;
  title?: string;
  expected_response?: { entryPoint?: string } | null;
  metadata?: { kind?: string } | null;
}): CodeShape => {
  if (q.question_type !== "code_response") return "none";
  switch (q.metadata?.kind) {
    case "cls": return "class";
    case "fix": return "repair";
    case "match": return "output";
    case "fn": return "function";
    default: {
      const entry = q.expected_response?.entryPoint;
      if (!entry) return "output";
      if (/^Fix\b/.test(q.title ?? "")) return "repair";
      return /^[A-Z]/.test(entry) ? "class" : "function";
    }
  }
};

export const Inline: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split(/(`[^`\n]+`)/g).map((part, i) =>
      part.length > 2 && part.startsWith("`") && part.endsWith("`")
        ? <code key={i} className="pn-icode">{part.slice(1, -1)}</code>
        : <React.Fragment key={i}>{part}</React.Fragment>)}
  </>
);

export const Prompt: React.FC<{ text: string; shape?: CodeShape }> = ({
  text, shape = "none",
}) => {
  const paras = text.split("\n\n");
  return (
    <div className="pn-prose">
      {paras.map((para, i) => {
        const breaks = /[\n\t]/.test(para);
        const announced = i > 0 && paras[i - 1].trimEnd().endsWith(":");
        return shape === "output" && (breaks || announced)
          ? <pre key={i} className="pn-literal">{para}</pre>
          : <p key={i} className={breaks ? "pn-lines" : undefined}><Inline text={para} /></p>;
      })}
    </div>
  );
};
