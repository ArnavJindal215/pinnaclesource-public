import React, { useEffect, useRef } from "react";
import { useScroll, useMotionValue, useMotionValueEvent, MotionValue } from "framer-motion";
import { EASE } from "./atlas";

export const SEQ = { routeIn: 180, routeDur: 900, markIn: 1140 };

export const Mono: React.FC<{
  children: React.ReactNode;
  color?: string;
  size?: string;
  className?: string;
  style?: React.CSSProperties;
}> = ({ children, color, size = "0.7rem", className, style }) => (
  <span
    className={`as-mono ${className || ""}`}
    style={{ color: color || "var(--fg-soft)", fontSize: size, ...style }}
  >
    {children}
  </span>
);

export function useRevealObserver() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.querySelectorAll("[data-rv]").forEach((el) => el.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.12 }
    );
    const scan = () => document.querySelectorAll("[data-rv]:not(.is-in)").forEach((el) => io.observe(el));
    scan();
    const t = window.setTimeout(scan, 400);

    let queued = false;
    const sweep = () => {
      queued = false;
      document.querySelectorAll<HTMLElement>("[data-rv]:not(.is-in)").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.bottom > 0 && r.top < window.innerHeight * 0.92) el.classList.add("is-in");
      });
    };
    const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(sweep); } };
    window.addEventListener("scroll", onScroll, { passive: true });
    const t2 = window.setTimeout(sweep, 1500);
    return () => {
      io.disconnect();
      window.clearTimeout(t);
      window.clearTimeout(t2);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);
}

export const Action: React.FC<{
  to: string;
  children: React.ReactNode;
  navigate: (to: string) => void;
  tone?: "accent" | "invert";
  size?: "lg" | "md";
}> = ({ to, children, navigate, tone = "accent", size = "lg" }) => (
  <a
    href={to}
    className={`as-action as-action--${tone} ${size === "lg" ? "as-action--lg" : ""}`}
    onClick={(e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      navigate(to);
    }}
  >
    <span>{children}</span>
    <svg width="15" height="11" viewBox="0 0 15 11" fill="none" aria-hidden="true">
      <path d="M0 5.5h13M9 1l4.5 4.5L9 10" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  </a>
);

export const Pin: React.FC<{
  vh?: number;
  className?: string;
  id?: string;
  children: (progress: MotionValue<number>) => React.ReactNode;
}> = ({ vh = 300, className, id, children }) => {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const p = useMotionValue(0);
  useEffect(() => { p.set(scrollYProgress.get()); }, [p, scrollYProgress]);
  useMotionValueEvent(scrollYProgress, "change", (v) => p.set(v));
  return (
    <section ref={ref} id={id} className={`as-sec as-pin ${className || ""}`} style={{ height: `${vh}vh` }}>
      <div className="as-pin__stage">{children(p)}</div>
    </section>
  );
};

export const SHEET = `
.as {
  position: relative;
  background: var(--as-paper);
  color: var(--as-ink);
  font-family: 'Archivo', system-ui, -apple-system, sans-serif;
  font-synthesis-weight: none;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  overflow-x: clip;
}
.as ::selection { background: var(--as-route); color: var(--as-paper); }
.as :focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }

.as {
  --ease: cubic-bezier(0.22, 1, 0.36, 1);

  --as-paper: #0B0B0C;
  --as-paper-warm: #101012;
  --as-paper-deep: #151517;

  --as-ink: #EFECE6;
  --as-ink-mid: #B4B1AC;
  --as-ink-soft: #8A8782;
  --as-ink-faint: #7E7C77;

  --as-contour: #3A3A3D;
  --as-contour-faint: #262628;
  --as-graticule: #1B1B1D;

  --as-route: #E2703F;
  --as-route-deep: #C0552B;
  --as-route-soft: #EBB597;

  --as-on-route: #F7F3EA;

  --as-deep: #050506;
  --as-deep-mid: #0D0D0F;
  --as-deep-line: #2A2A2D;
  --as-on-deep: #EFECE6;
  --as-on-deep-soft: #9C9A95;
}

.as-sec {
  position: relative;
  background: var(--bg);
  color: var(--fg);
  --bg: var(--as-paper);
  --fg: var(--as-ink);
  --fg-mid: var(--as-ink-mid);
  --fg-soft: var(--as-ink-soft);
  --fg-faint: var(--as-ink-faint);
  --line: var(--as-contour-faint);
  --line-strong: var(--as-contour);
  --accent: var(--as-route);
}
.as-sec--deep {
  --bg: var(--as-deep);
  --fg: var(--as-on-deep);
  --fg-mid: var(--as-on-deep-soft);
  --fg-soft: var(--as-on-deep-soft);
  --fg-faint: #6E7A72;
  --line: var(--as-deep-line);
  --line-strong: #4A5A52;
  --accent: var(--as-route-soft);
}
.as-sec--route {
  --bg: var(--as-route);
  --fg: var(--as-on-route);
  --fg-mid: rgba(242,238,228,0.86);
  --fg-soft: rgba(242,238,228,0.74);
  --fg-faint: rgba(242,238,228,0.56);
  --line: rgba(242,238,228,0.28);
  --line-strong: rgba(242,238,228,0.5);
  --accent: var(--as-on-route);
}

.as-pad { padding-left: clamp(1.25rem, 5vw, 5rem); padding-right: clamp(1.25rem, 5vw, 5rem); }
.as-wide { max-width: 1560px; margin: 0 auto; }
.as-doc { position: relative; z-index: 2; }

.as-mono {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
  font-weight: 500;
  letter-spacing: 0.19em;
  text-transform: uppercase;
  line-height: 1.4;
}
.as-h2 {
  font-variation-settings: 'wdth' 104, 'wght' 780;
  letter-spacing: -0.028em;
  line-height: 0.94;
  margin: 0;
  font-size: clamp(1.9rem, 4.4vw, 4.1rem);
  color: var(--fg);
}
.as-h3 {
  font-variation-settings: 'wdth' 100, 'wght' 700;
  letter-spacing: -0.02em;
  line-height: 1.06;
  margin: 0;
  font-size: clamp(1.2rem, 2vw, 1.8rem);
  color: var(--fg);
}
.as-body {
  font-weight: 400;
  font-size: clamp(0.95rem, 1.02vw, 1.1rem);
  line-height: 1.62;
  color: var(--fg-mid);
  margin: 0;
  max-width: 44ch;
}

.as-display {
  font-variation-settings: 'wdth' 112, 'wght' 860;
  letter-spacing: -0.035em;
  line-height: 0.86;
  margin: 0;
  color: var(--fg);
}

.as-pin { padding: 0; }
.as-pin__stage {
  position: sticky; top: 0;
  height: 100vh; height: 100svh;
  overflow: hidden;
  display: flex; flex-direction: column;
}

.as-rv { opacity: 0; transform: translateY(14px); transition: opacity 700ms ${EASE}, transform 700ms ${EASE}; }
.as-rv.is-in { opacity: 1; transform: none; }

.as-words .as-w { display: inline-block; overflow: hidden; vertical-align: bottom; }
.as-words .as-w > i {
  display: inline-block; font-style: normal;
  transform: translateY(104%);
  transition: transform 820ms ${EASE};
}
.as-words .as-w:not(:last-child)::after { content: " "; white-space: pre; }
.as-words.is-in .as-w > i { transform: translateY(0); }

.as-mark {
  margin: 0;
  position: relative;
  font-variation-settings: 'wdth' 112, 'wght' 860;
  letter-spacing: -0.035em;
  line-height: 0.86;
  color: var(--as-ink);
  display: flex;
}
.as-mark__ch { position: relative; display: inline-block; }
.as-mark__sz { visibility: hidden; font-weight: inherit; }
.as-mark__half { position: absolute; left: 0; width: 100%; overflow: hidden; }
.as-mark__half > i { position: absolute; left: 0; width: 100%; font-style: normal; display: block; }
.as-mark__half--t { top: 0; height: 47%; }
.as-mark__half--t > i { top: 0; transform: translateY(-0.5em); }
.as-mark__half--b { top: 47%; height: 53%; }
.as-mark__half--b > i { top: -88.7%; transform: translateY(0.5em); }
.as-mark__half > i {
  opacity: 0;
  transition: transform 560ms ${EASE} var(--d), opacity 200ms linear var(--d);
}
.as-mark.is-in .as-mark__half > i { transform: translateY(0); opacity: 1; }

.as-action {
  display: inline-flex; align-items: center; gap: 14px;
  padding: 1.05rem 1.6rem;
  font-family: 'Archivo', sans-serif;
  font-variation-settings: 'wdth' 100, 'wght' 700;
  font-size: 0.95rem;
  text-decoration: none;
  border-radius: 2px;
  white-space: nowrap;
  transition: background 200ms ease-out, color 200ms ease-out;
}
.as-action--lg { padding: 1.2rem 1.9rem; font-size: 1rem; }
.as-action--accent { background: var(--as-route); color: var(--as-paper); }
@media (hover: hover) { .as-action--accent:hover { background: var(--as-route-deep); } }
.as-action--invert { background: var(--as-paper); color: var(--as-ink); }
@media (hover: hover) { .as-action--invert:hover { background: #fff; } }
.as-action svg { transition: transform 320ms ${EASE}; }
@media (hover: hover) { .as-action:hover svg { transform: translateX(4px); } }

.as-hair { border: 0; border-top: 1px solid var(--line); margin: 0; }


.as-mk__ring {
  transform-box: fill-box; transform-origin: center;
  opacity: 0; transform: scale(1.9);
  animation: as-snap 260ms ${EASE} var(--at) forwards;
}
.as-mk__core {
  transform-box: fill-box; transform-origin: center;
  opacity: 0; transform: scale(0);
  animation: as-core 200ms ${EASE} calc(var(--at) + 120ms) forwards;
}
.as-mk__lead {
  transform-origin: var(--o) 0;
  transform: scaleX(0);
  animation: as-lead 240ms ${EASE} calc(var(--at) + 100ms) forwards;
}
.as-mk__t {
  opacity: 0;
  clip-path: inset(0 100% 0 0);
  animation: as-lock 340ms ${EASE} calc(var(--at) + 180ms) forwards;
}
@keyframes as-snap { to { opacity: 1; transform: scale(1); } }
@keyframes as-core { to { opacity: 1; transform: scale(1); } }
@keyframes as-lead { to { transform: scaleX(1); } }
@keyframes as-lock { to { opacity: 1; clip-path: inset(0 0 0 0); } }

.as-plot__live {
  animation: as-plot ${SEQ.routeDur}ms cubic-bezier(0.33, 0, 0.2, 1) ${SEQ.routeIn}ms forwards;
}
@keyframes as-plot { to { stroke-dashoffset: 0; } }

@media (prefers-reduced-motion: reduce) {
  .as *, .as *::before, .as *::after {
    transition-duration: 0.001ms !important;
    animation-duration: 0.001ms !important;
    animation-delay: 0ms !important;
  }
  .as-rv { opacity: 1; transform: none; }
  .as-words .as-w > i { transform: none; }
  .as-mark__half > i { opacity: 1; transform: none; }
  .as-mk__ring, .as-mk__core, .as-mk__t { opacity: 1; }
  .as-plot__live { stroke-dashoffset: 0; }
}
`;
