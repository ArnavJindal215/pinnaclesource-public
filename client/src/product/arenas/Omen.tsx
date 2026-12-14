import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Fragment } from "../types";

export type TickState = "now" | "hit" | "miss" | "frozen" | "landed" | "ahead";

const mmss = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;
const KIND: Record<string, string> = { pick: "Pick", order: "Order", fix: "Code", write: "Write" };
const R = 15;
const C = 2 * Math.PI * R;

export const spot = (e: React.PointerEvent<HTMLElement>) => {
  if (e.pointerType !== "mouse") return;
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--sx", `${Math.round(e.clientX - r.left)}px`);
  e.currentTarget.style.setProperty("--sy", `${Math.round(e.clientY - r.top)}px`);
};
export const unspot = (e: React.PointerEvent<HTMLElement>) => {
  e.currentTarget.style.removeProperty("--sx");
  e.currentTarget.style.removeProperty("--sy");
};

export const Words: React.FC<{ text: string }> = ({ text }) => {
  let n = 0;
  const at = () => ({ ["--i" as string]: Math.min(24, n++) } as React.CSSProperties);
  return (
    <>
      {text.split(/(`[^`\n]+`)/g).map((part, i) =>
        part.length > 2 && part.startsWith("`") && part.endsWith("`")
          ? <code key={i} className="pn-icode pn-word" style={at()}>{part.slice(1, -1)}</code>
          : part.split(/(\s+)/).map((w, j) => (!w || /^\s+$/.test(w)
            ? <React.Fragment key={`${i}.${j}`}>{w}</React.Fragment>
            : <span key={`${i}.${j}`} className="pn-word" style={at()}>{w}</span>)))}
    </>
  );
};

export const Ticks: React.FC<{ count: number; index: number; statusOf: (i: number) => TickState }> = ({ count, index, statusOf }) => {
  if (count < 2) return null;
  if (count > 24) return <span className="pn-ticks-n">{Math.min(index + 1, count)}<small>/{count}</small></span>;
  return (
    <span className="pn-ticks" role="img" aria-label={`Question ${Math.min(index + 1, count)} of ${count}`}>
      {Array.from({ length: count }, (_, i) => <i key={i} data-st={statusOf(i)} />)}
    </span>
  );
};

export const Fuse: React.FC<{ p: number; kind: "flare" | "fall"; low: boolean }> = ({ p, kind, low }) => (
  <span className="pn-fuse" data-kind={kind} data-low={low || undefined} aria-hidden="true"
        style={{ ["--p" as string]: Math.max(0, Math.min(1, p)).toFixed(4) } as React.CSSProperties}>
    <i className="pn-fuse-line" />
    <i className="pn-fuse-spark" />
  </span>
);

export const Secs: React.FC<{ value: number | null; low: boolean }> = ({ value, low }) =>
  value === null ? null : <b className="pn-omen-secs" data-low={low || undefined} aria-label={`${value} seconds left`}>{value}<small>s</small></b>;

export const Links: React.FC<{ run: number; mult: number }> = ({ run, mult }) => {
  const reduced = useReducedMotion();
  const n = 5;
  return (
    <span className="pn-links" aria-label={run > 1 ? `Chain of ${run}, ${mult} times damage` : run === 1 ? "Chain of 1" : "No chain yet"}>
      <svg viewBox={`0 0 ${n * 13 + 6} 14`} aria-hidden="true">
        {Array.from({ length: n }, (_, k) => {
          const on = k < run;
          return (
            <motion.rect key={k} x={3 + k * 13} y={k % 2 ? 4 : 2.5} width={15} height={k % 2 ? 6 : 9} rx={k % 2 ? 3 : 4.5}
              className="pn-link" data-on={on || undefined}
              initial={false}
              animate={on ? { opacity: 1, y: 0 } : { opacity: 0.32, y: 0 }}
              transition={{ duration: reduced ? 0 : 0.35, delay: reduced ? 0 : on ? k * 0.04 : 0 }} />
          );
        })}
      </svg>
      <AnimatePresence>
        {run > 1 && (
          <motion.b key={mult} className="pn-links-x" initial={reduced ? false : { opacity: 0, y: 6, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={{ type: "spring", stiffness: 520, damping: 22 }}>
            ×{mult % 1 ? mult.toFixed(2).replace(/0$/, "") : mult}
          </motion.b>
        )}
      </AnimatePresence>
    </span>
  );
};

export const Crystal: React.FC<{ armed: boolean }> = ({ armed }) => (
  <span className="pn-crystal" data-armed={armed || undefined} aria-label={armed ? "The next question freezes" : "Ice"}>
    <svg viewBox="-12 -12 24 24" aria-hidden="true">
      {[0, 60, 120].map((a) => (
        <g key={a} transform={`rotate(${a})`}>
          <line x1="0" y1="-10" x2="0" y2="10" />
          <path d="M-3 -7 L0 -4.5 L3 -7 M-3 7 L0 4.5 L3 7" />
        </g>
      ))}
    </svg>
  </span>
);

export const Frost: React.FC<{ left: number; total?: number }> = ({ left, total = 15 }) => {
  const reduced = useReducedMotion();
  const f = Math.max(0, Math.min(1, left / total));
  return (
    <motion.div className="pn-frost" role="status" aria-label={`Frozen for ${left} more seconds`}
      initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.6 } }}>
      <svg className="pn-frost-cracks" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 18 L14 22 L22 14 L34 20 M14 22 L12 36 L20 44" />
        <path d="M100 70 L86 66 L80 76 L66 72 M86 66 L90 52 L82 44" />
        <path d="M60 0 L58 10 L66 16 M30 100 L34 88 L26 80" />
      </svg>
      <span className="pn-frost-ring">
        <svg viewBox="0 0 40 40" aria-hidden="true">
          <circle className="pn-frost-track" cx="20" cy="20" r={R} />
          <circle className="pn-frost-bar" cx="20" cy="20" r={R} strokeDasharray={`${C} ${C}`} strokeDashoffset={C * (1 - f)} />
        </svg>
        <b>{left}</b>
      </span>
    </motion.div>
  );
};

export const Clock: React.FC<{ left: number | null; total: number; pulled?: number }> = ({ left, total, pulled = 0 }) => {
  const reduced = useReducedMotion();
  const was = useRef(pulled);
  const [bite, setBite] = useState<{ id: number; n: number } | null>(null);
  useEffect(() => {
    if (pulled > was.current) setBite({ id: Date.now(), n: pulled - was.current });
    was.current = pulled;
  }, [pulled]);
  const t = Math.max(1, total);
  const f = left === null ? 1 : Math.max(0, Math.min(1, left / t));
  const eaten = Math.max(0, Math.min(1 - f, pulled / t));
  const low = left !== null && left <= 60;
  return (
    <span className="pn-clock" data-low={low || undefined} data-bitten={pulled > 0 || undefined}>
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <circle className="pn-clock-track" cx="20" cy="20" r={R} />
        {eaten > 0 && (
          <circle className="pn-clock-bite" cx="20" cy="20" r={R} strokeDasharray={`${C * eaten} ${C}`}
                  strokeDashoffset={-C * f} />
        )}
        <circle className="pn-clock-bar" cx="20" cy="20" r={R} strokeDasharray={`${C * f} ${C}`} />
      </svg>
      <b>{left === null ? "--:--" : mmss(left)}</b>
      <AnimatePresence>
        {bite && (
          <motion.small key={bite.id} className="pn-clock-pull"
            initial={reduced ? false : { opacity: 0, y: -6 }} animate={{ opacity: [0, 1, 1, 0], y: [-6, 4, 6, 12] }}
            transition={{ duration: 2.4, times: [0, 0.12, 0.75, 1] }}>
            −{bite.n}s
          </motion.small>
        )}
      </AnimatePresence>
    </span>
  );
};

export const Rocks: React.FC<{
  wave: Fragment[]; state: "falling" | "shattered" | "landed"; p: number;
  onChoose?: (id: string) => void; choosing?: boolean;
}> = ({ wave, state, p, onChoose, choosing }) => {
  const reduced = useReducedMotion();
  const chosen = wave.find((f) => f.chosen);
  return (
    <div className="pn-rocks" data-state={state} style={{ ["--p" as string]: Math.max(0, Math.min(1, p)).toFixed(4) } as React.CSSProperties}>
      {wave.map((f, k) => {
        const st = state !== "falling" ? state : f.chosen ? "now" : chosen ? "doomed" : "ahead";
        const body = (
          <>
            <i className="pn-rock-stone" aria-hidden="true" style={{ ["--r" as string]: `${(k - 1) * 9}deg` } as React.CSSProperties} />
            <b className="pn-rock-hp">{f.hp}</b>
            <span className="pn-rock-k">{KIND[f.kind] ?? f.kind}</span>
          </>
        );
        const shared = {
          className: "pn-rock", "data-st": st,
          initial: reduced ? false : { opacity: 0, y: -40 },
          animate: { opacity: 1, y: 0 },
          transition: { type: "spring" as const, stiffness: 260, damping: 20, delay: reduced ? 0 : k * 0.08 },
        };
        return !chosen && state === "falling" && onChoose ? (
          <motion.button key={f.id} type="button" disabled={choosing} onClick={() => onChoose(f.id)}
            aria-label={`${KIND[f.kind] ?? f.kind}, ${f.hp} damage`} whileTap={{ scale: 0.96 }} {...shared}>{body}</motion.button>
        ) : (
          <motion.div key={f.id} {...shared}>{body}</motion.div>
        );
      })}
    </div>
  );
};
