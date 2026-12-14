import React from "react";
import { Link } from "react-router-dom";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(ScrollTrigger, SplitText);

export const WIDE = "(min-width: 1024px) and (min-height: 600px)";

export const stillMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const Roll: React.FC<{ children: string }> = ({ children }) => (
  <span className="as-roll">
    <span>{children}</span>
    <span aria-hidden="true">{children}</span>
  </span>
);

const Arrow = () => (
  <svg className="as-pill__arrow" width="12" height="12" viewBox="0 0 14 14" aria-hidden="true">
    <path d="M2 7h9.2M7.6 2.8 11.8 7l-4.2 4.2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square" />
  </svg>
);

export const Pill: React.FC<{
  to: string;
  children: string;
  tone?: "light" | "ghost";
  size?: "sm" | "lg";
  arrow?: boolean;
}> = ({ to, children, tone = "light", size = "sm", arrow = false }) => (
  <Link to={to} className={`as-pill as-pill--${tone} as-pill--${size}`}>
    <Roll>{children}</Roll>
    {arrow && <Arrow />}
  </Link>
);

export const Words: React.FC<{ text: string; char?: string }> = ({ text, char = "as-ch" }) => (
  <>
    {text.split(" ").map((w, i) => (
      <React.Fragment key={i}>
        {i > 0 && " "}
        <span className="as-word">
          {Array.from(w).map((c, j) => <span key={j} className={char}>{c}</span>)}
        </span>
      </React.Fragment>
    ))}
  </>
);

export const lineReveal = (el: Element | null, start = "top 85%") => {
  if (!el) return;
  SplitText.create(el, {
    type: "lines", mask: "lines", linesClass: "as-ln", autoSplit: true,
    onSplit: (self) => gsap.from(self.lines, {
      yPercent: 110, duration: 1.15, ease: "expo.out", stagger: 0.08,
      scrollTrigger: { trigger: el, start },
    }),
  });
};

export const scatter = (el: Element | null, start = "top 78%") => {
  if (!el) return;
  const split = SplitText.create(el, { type: "words,chars" });
  gsap.from(split.chars, {
    opacity: 0, duration: 0.12, ease: "none",
    stagger: { each: 0.016, from: "random" },
    scrollTrigger: { trigger: el, start },
  });
};

export const fitWidth = (el: HTMLElement, rows: HTMLElement[], cap = Infinity) => {
  const box = el.clientWidth;
  if (!box || !rows.length) return;
  el.style.fontSize = "100px";
  const widest = Math.max(...rows.map((r) => r.getBoundingClientRect().width));
  if (!widest) return;
  el.style.fontSize = `${Math.min(cap, Math.floor((box / widest) * 100 * 100) / 100)}px`;
};

export const SHEET = `
.as {
  --bg: #0A0A0B;
  --raise: #111113;
  --card: #161618;
  --text: #F2F1EE;
  --dim: rgba(242, 241, 238, 0.58);
  --faint: rgba(242, 241, 238, 0.36);
  --line: rgba(255, 255, 255, 0.085);
  --line-2: rgba(255, 255, 255, 0.14);
  --accent: #E2703F;
  --pad: clamp(18px, 2.4vw, 40px);
  --head: 76px;
  --body: 'Commissioner', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif;
  --mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
  --ease: cubic-bezier(0.65, 0, 0.35, 1);
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
  position: relative;
  isolation: isolate;
  overflow-x: clip;
  background: var(--bg);
  color: var(--text);
  font-family: var(--body);
  font-size: 16px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-rendering: optimizeLegibility;
}
:where(.as) *, :where(.as) *::before, :where(.as) *::after { box-sizing: border-box; }
:where(.as) :where(h1, h2, h3, p, ul, ol, li, pre) { margin: 0; padding: 0; }
:where(.as) :where(ul, ol) { list-style: none; }
:where(.as) a { color: inherit; text-decoration: none; }
:where(.as) button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }
.as ::selection { background: var(--text); color: var(--bg); }
.as a:focus-visible, .as button:focus-visible { outline: 2px solid var(--text); outline-offset: 3px; border-radius: 8px; }

.as-pad { padding-inline: var(--pad); }
.as-sr {
  position: absolute !important; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
}
.as-label {
  font-family: var(--mono); font-size: 12px; font-weight: 500;
  letter-spacing: 0.02em; text-transform: uppercase; line-height: 1.4;
}
.as-h2 {
  font-size: clamp(40px, 4.8vw, 76px); font-weight: 500;
  letter-spacing: -0.04em; line-height: 1.02; text-wrap: balance;
}
.as-ln-mask { padding-bottom: 0.1em; margin-bottom: -0.1em; }
.as-word { display: inline-block; white-space: nowrap; }
.as-ch { display: inline-block; }

.as-roll { display: inline-grid; overflow: hidden; vertical-align: top; line-height: 1.3; }
.as-roll > span { grid-area: 1 / 1; transition: transform 600ms var(--ease); }
.as-roll > span + span { transform: translateY(105%); }
.as a:hover .as-roll > span:first-child, .as button:hover .as-roll > span:first-child { transform: translateY(-105%); }
.as a:hover .as-roll > span + span, .as button:hover .as-roll > span + span { transform: translateY(0); }

.as-pill {
  display: inline-flex; align-items: center; justify-content: center; gap: 10px;
  height: 40px; padding: 0 18px; border-radius: 999px;
  font-family: var(--mono); font-size: 12px; font-weight: 500; letter-spacing: 0.02em; text-transform: uppercase;
  white-space: nowrap;
  transition: background-color 300ms ease, box-shadow 300ms ease, transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
.as-pill:active { transform: scale(0.94); transition-duration: 300ms, 300ms, 90ms; transition-timing-function: ease, ease, cubic-bezier(0.2, 0, 0.4, 1); }
.as-pill--lg { height: 50px; padding: 0 24px; font-size: 12.5px; }
.as-pill--light { background: var(--text); color: var(--bg); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8), inset 0 -2px 0 rgba(0, 0, 0, 0.1); }
.as-pill--light:hover { background: #FFFFFF; }
.as-pill--ghost { background: rgba(255, 255, 255, 0.06); color: var(--text); box-shadow: inset 0 0 0 1px var(--line-2); }
.as-pill--ghost:hover { background: rgba(255, 255, 255, 0.11); }
.as-pill__arrow { transition: transform 380ms cubic-bezier(0.34, 1.8, 0.64, 1); }
.as-pill:hover .as-pill__arrow { transform: translateX(3px); }
.as-pill:active .as-pill__arrow { transform: translateX(-2px); transition-duration: 90ms; }

html.lenis, html.lenis body { height: auto; }
.lenis.lenis-smooth { scroll-behavior: auto !important; }
.lenis.lenis-smooth [data-lenis-prevent] { overscroll-behavior: contain; }
.lenis.lenis-stopped { overflow: hidden; }

@media (prefers-reduced-motion: reduce) {
  .as *, .as *::before, .as *::after { transition-duration: 1ms !important; animation: none !important; }
}
`;
