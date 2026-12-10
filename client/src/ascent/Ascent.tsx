import React, { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import Lenis from "lenis";


import { Hero } from "./Hero";
import { SHEET, useRevealObserver } from "./parts";
import { EASE } from "./atlas";
import { TheClimb, TheSummit } from "./sections";
import { TheQuestions, FAQ_CSS } from "./faq";
import { LandingMusic, MUSIC_CSS } from "./music";
import { TheProblem, TheFix, TheHow, STORY_CSS } from "./story";
import { Companion, COMPANION_CSS } from "./companion";

const Ascent: React.FC = () => {
  const navigate = useNavigate();
  const lenis = useRef<Lenis | null>(null);
  useRevealObserver();

  useEffect(() => {
    if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const scroller = new Lenis({
      duration: 1.5,
      easing: (t: number) => 1 - Math.pow(1 - t, 3),
      wheelMultiplier: 0.5,
      smoothWheel: true,
      touchMultiplier: 0.75,
    });
    lenis.current = scroller;

    if (process.env.NODE_ENV !== "production") {
      const q = new URLSearchParams(window.location.search);
      const at = q.get("at");
      const el = at ? document.getElementById(at) : null;
      if (el) {
        const pin = Math.min(1, Math.max(0, Number(q.get("pin") ?? 0) || 0));
        window.setTimeout(() => {
          const y = el.getBoundingClientRect().top + window.scrollY + pin * Math.max(0, el.offsetHeight - window.innerHeight);
          scroller.scrollTo(y, { immediate: true, force: true });
        }, 700);
      }
    }

    let frame = requestAnimationFrame(function step(time: number) {
      scroller.raf(time);
      frame = requestAnimationFrame(step);
    });

    return () => {
      cancelAnimationFrame(frame);
      scroller.destroy();
      lenis.current = null;
    };
  }, []);

  const go = (to: string) => navigate(to);

  return (
    <div className="as">
      <style>{SHEET}</style>
      <style>{PAGE_CSS}</style>
      <style>{STORY_CSS}</style>
      <style>{COMPANION_CSS}</style>
      <style>{FAQ_CSS}</style>
      <style>{MUSIC_CSS}</style>

      <div className="as-doc">
        <Hero go={go} />
        <TheProblem />
        <TheFix />
        <TheHow />
        <TheClimb />
        <TheQuestions />
        <TheSummit go={go} />
      </div>

      <Companion />
      <LandingMusic />
    </div>
  );
};

const PAGE_CSS = `
html.lenis, html.lenis body { height: auto; }
.lenis.lenis-smooth { scroll-behavior: auto !important; }
.lenis.lenis-smooth [data-lenis-prevent] { overscroll-behavior: contain; }
.lenis.lenis-stopped { overflow: hidden; }

.as-summit__signin { margin-top: 1.1rem; color: var(--as-ink-soft); }
@media (hover: hover) { .as-summit__signin:hover { color: var(--as-route); } }

.as-block { padding-top: clamp(5rem, 12vh, 9rem); padding-bottom: clamp(5rem, 12vh, 9rem); }
.as-block__grid { display: grid; grid-template-columns: minmax(0, 12rem) minmax(0, 1fr); gap: clamp(1rem, 4vw, 3rem); align-items: start; }
.as-block__aside { padding-top: 0.7rem; }
.as-block__body { margin-top: clamp(1.2rem, 3vh, 2rem); }

.as-disc { list-style: none; margin: clamp(1.6rem, 4vh, 2.6rem) 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(210px, 100%), 1fr)); max-width: 62rem; }
.as-disc li { display: flex; align-items: baseline; gap: 12px; padding: 0.85rem 0; border-top: 1px solid var(--line); font-size: 0.98rem; font-variation-settings: 'wdth' 100, 'wght' 550; }

.as-st__rule { transform: scaleX(0); transform-origin: left center; opacity: 0; transition: transform 420ms ${EASE}, opacity 200ms linear; }
.as-st.is-live .as-st__rule { transform: scaleX(1); opacity: 0.5; }
.as-st__core { transform-box: fill-box; transform-origin: center; transform: scale(0); transition: transform 260ms ${EASE}; }
.as-st.is-live .as-st__core { transform: scale(1); }
.as-st__t { opacity: 0; clip-path: inset(0 100% 0 0); transition: opacity 200ms linear 80ms, clip-path 420ms ${EASE} 80ms; }
.as-st.is-live .as-st__t { opacity: 1; clip-path: inset(0 0 0 0); }
.as-st circle:first-of-type { transition: r 220ms ${EASE}; }

.as-climb__stage {
  position: relative; display: flex; flex: 1 1 auto; min-height: 0;
}

.as-climb__stage { flex-direction: row; align-items: stretch; gap: clamp(2rem, 5vw, 5rem); padding-top: clamp(2.4rem, 7vh, 4.5rem); padding-bottom: clamp(2rem, 6vh, 4rem); }
.as-climb__readout { flex: 1 1 0; display: flex; flex-direction: column; justify-content: space-between; gap: 2rem; min-width: 0; }
.as-climb__h { max-width: 13ch; }
.as-climb__big { display: flex; flex-direction: column; gap: clamp(0.5rem, 1.6vh, 1.1rem); }
.as-climb__station {
  font-family: 'JetBrains Mono', monospace; font-weight: 500; text-transform: uppercase;
  font-size: clamp(0.78rem, 1.1vw, 1.05rem); letter-spacing: 0.22em; color: var(--as-route);
}
.as-climb__num { display: flex; align-items: baseline; gap: 0.6rem; }
.as-climb__n { font-variation-settings: 'wdth' 112, 'wght' 860; font-size: clamp(4rem, 13.5vw, 15rem); line-height: 0.8; letter-spacing: -0.05em; font-variant-numeric: tabular-nums; color: var(--fg); }
.as-climb__u { font-family: 'JetBrains Mono', monospace; font-size: clamp(1.1rem, 2.2vw, 2.2rem); color: var(--as-route); letter-spacing: 0.08em; }
.as-climb__profile { flex: 0 0 clamp(300px, 38%, 600px); display: flex; align-items: center; min-height: 0; }
.as-climb__profile > svg { width: 100%; height: 100%; max-height: 92vh; overflow: visible; }

.as-summit { position: relative; }

.as-summit__panel {
  position: relative;
  display: grid;
  flex: 1 1 auto;
  min-height: 0;
}

.as-summit__in {
  position: absolute; inset: 0; z-index: 2;
  display: flex; flex-direction: column; align-items: center;
  text-align: center;
  padding-top: clamp(4rem, 11vh, 7rem);
  pointer-events: none;
}
.as-summit__in a { pointer-events: auto; }
.as-summit__act {
  position: absolute; left: 0; right: 0;
  top: calc(var(--plate-foot, 40%) + clamp(1.6rem, 4.5vh, 2.8rem));
  display: flex; justify-content: center;
}
.as-water {
  position: absolute; left: 0; right: 0; bottom: 0; z-index: 1;
  height: clamp(15rem, 40vh, 26rem); pointer-events: none;
  background: linear-gradient(180deg, rgba(11, 11, 12, 0) 0%, rgba(8, 8, 10, 0.95) 18%, #050506 50%);
}
.as-water::before {
  content: ""; position: absolute; left: 0; right: 0; top: 18%; height: 1px;
  background: linear-gradient(90deg, transparent, rgba(239, 236, 230, 0.16) 18%, rgba(239, 236, 230, 0.16) 82%, transparent);
}
.as-water__fx { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.as-water__fx line { stroke: var(--as-ink); stroke-width: 1; }
.as-water__ring { fill: none; stroke: var(--as-ink); stroke-width: 1.2; opacity: 0; }
.as-water__drop { fill: var(--as-ink); opacity: 0; }
.as-water__refl { opacity: 0; fill: var(--as-ink); }
.as-foot.as-foot--water {
  position: absolute; inset: 0; z-index: 2; border-top: 0;
  padding: 0 clamp(1.25rem, 5vw, 5rem) clamp(1rem, 2.6vh, 1.6rem);
  display: flex; flex-direction: column; justify-content: flex-end; pointer-events: auto;
}
.as-foot--water .as-wide { width: 100%; display: flex; flex-direction: column; gap: clamp(0.7rem, 1.8vh, 1.1rem); }
.as-foot__row { display: flex; justify-content: space-between; align-items: flex-end; gap: 1rem 2rem; flex-wrap: wrap; }
.as-foot__act { display: flex; }
@media (max-width: 620px) { .as-water { height: clamp(20rem, 44vh, 26rem); } }
@media (max-width: 620px) { .as-foot__act { width: 100%; } .as-foot__act > * { width: 100%; justify-content: center; } }
.as-foot--water .as-foot__contact { margin: 0; padding: 0; border: 0; }
.as-foot--water .as-foot__contact-a { font-size: clamp(1.05rem, 1.7vw, 1.6rem); margin-top: 0.3rem; }
.as-lock {
  position: absolute; left: 50%; top: 18%; z-index: 1;
  transform: translate(-50%, -100%);
  display: flex; align-items: flex-end; gap: 0.3em;
  font-size: clamp(2.4rem, 8vw, 8.4rem);
  pointer-events: none;
}
.as-lock__word, .as-lock__mirror {
  display: flex; line-height: 0.7; letter-spacing: -0.045em; white-space: nowrap;
  font-variation-settings: 'wdth' 112, 'wght' 820;
  clip-path: inset(-40% -6% 0 -6%);
  user-select: none;
}
.as-lock .as-foot__ch, .as-lock__ch { display: inline-block; }
.as-lock .as-foot__ch {
  font-variation-settings: 'wdth' 112, 'wght' 820;
  color: color-mix(in srgb, var(--as-route) calc(var(--p) * 100%), var(--as-ink));
}
.as-lock__rise { display: inline-block; transform: translateY(108%); will-change: transform; }
.as-lock__mirror {
  position: absolute; left: 0; bottom: 0;
  transform: scaleY(-0.8); transform-origin: 50% 100%;
  opacity: 0.13; color: var(--as-ink);
  -webkit-mask-image: linear-gradient(to top, #000 0%, transparent 85%);
          mask-image: linear-gradient(to top, #000 0%, transparent 85%);
}
.as-lock__logo { flex: none; width: 1.05em; height: 1.05em; margin-bottom: -0.235em; }
.as-lock__logo svg { display: block; width: 100%; height: 100%; fill: var(--as-ink); clip-path: inset(0 0 22.4% 0); }
[data-companion="on"] .as-lock__logo svg { opacity: 0; }
.as-foot--water .as-foot__base { padding-top: 0.8rem; }
@media (max-width: 620px) { .as-summit__in { padding-top: 1.4rem; } .as-lock { font-size: 11vw; } }


.as-sr {
  position: absolute; width: 1px; height: 1px;
  margin: -1px; padding: 0; border: 0;
  clip-path: inset(50%); overflow: hidden; white-space: nowrap;
}

.as-sheet {
  position: relative; margin-top: -100vh;
  box-shadow: 0 -1px 0 rgba(239, 236, 230, 0.09), 0 -36px 80px rgba(0, 0, 0, 0.55);
}
.as-sec.as-climb, .as-sec.as-summit { background: transparent; }

.as-foot { position: relative; z-index: 1; padding-top: clamp(3rem, 8vh, 6rem); padding-bottom: clamp(1.5rem, 4vh, 2.5rem); border-top: 1px solid var(--as-contour-faint); }

.as-foot__contact {
  display: block; position: relative;
  margin-top: clamp(1rem, 3vh, 2rem);
  padding-top: clamp(0.9rem, 2.4vh, 1.4rem);
  border-top: 1px solid var(--as-contour-faint);
  color: var(--as-ink-faint);
  text-decoration: none;
  transition: color 260ms var(--ease);
}
@media (hover: hover) { .as-foot__contact:hover { color: var(--as-route); } }

.as-foot__contact-a {
  display: block;
  margin-top: 0.5rem;
  font-variation-settings: 'wdth' 106, 'wght' 720;
  font-size: clamp(1.5rem, 4.4vw, 3.4rem);
  letter-spacing: -0.03em; line-height: 1.05;
  color: var(--as-ink);
  transition: color 260ms var(--ease);
}
@media (hover: hover) { .as-foot__contact:hover .as-foot__contact-a { color: var(--as-route); } }
.as-foot__col--act p { margin: 0; font-size: 0.92rem; line-height: 1.55; color: var(--as-ink-mid); max-width: 34ch; }
.as-foot__col--act { gap: 1.1rem; align-items: flex-start; }
.as-foot__signin {
  font-size: 0.84rem; padding: 0;
  color: var(--as-ink-mid);
  text-decoration: underline;
  text-decoration-color: var(--as-contour-faint);
  text-underline-offset: 4px;
}
@media (hover: hover) { .as-foot__signin:hover { color: var(--as-ink); text-decoration-color: currentColor; } }
.as-foot__ch {
  --p: 0;
  display: inline-block;
  font-variation-settings:
    'wdth' calc(112 + var(--p) * 7),
    'wght' calc(760 + var(--p) * 90);
  color: color-mix(in srgb, var(--as-ink) calc(var(--p) * 100%), var(--as-paper-deep));
  transform: translateY(calc(var(--p) * -0.03em)) scale(calc(1 + var(--p) * 0.015));
  will-change: transform, font-variation-settings;
}

@media (prefers-reduced-motion: reduce) {
  .as-foot__ch { transform: none; }
}
.as-foot__base { display: flex; justify-content: space-between; gap: 1rem; padding-top: 1.2rem; border-top: 1px solid var(--as-contour-faint); flex-wrap: wrap; }
.as-foot__social {
  display: inline-flex; align-items: center; gap: 0.45rem;
  margin-top: clamp(0.8rem, 2vh, 1.2rem);
  color: var(--as-ink-faint); text-decoration: none;
  transition: color 220ms var(--ease);
}
.as-foot__social svg { flex: none; transform: translateY(-2.1%); }
.as-foot__social .as-mono { line-height: 1; transform: translateY(0.057em); }
@media (hover: hover) { .as-foot__social:hover { color: var(--as-route); } }

.as-foot__legal { color: var(--as-ink-soft); text-decoration: underline; text-underline-offset: 3px; }
@media (hover: hover) { .as-foot__legal:hover { color: var(--as-route); } }
.as-foot__legals { display: inline-flex; gap: 1.2rem; flex-wrap: wrap; }

@media (pointer: coarse) {
  .as-summit__signin { padding-block: 0.8rem; margin-block: -0.8rem; }
  .as-foot__legal { display: inline-block; padding-block: 0.7rem; margin-block: -0.7rem; }
  .as-foot__contact, .as-foot__signin { padding-block: 0.5rem; margin-block: -0.5rem; }
  .as-foot__social { min-height: 44px; }
}

@media (max-width: 1024px) and (max-aspect-ratio: 1/1) {
  .as-climb__stage { flex-direction: column; gap: 1.4rem; }
  .as-climb__readout { flex: 0 0 auto; gap: 1.4rem; }
  .as-climb__profile { flex: 1 1 auto; }
}
@media (max-width: 620px) {
  .as-climb__n { font-size: clamp(3.6rem, 21vw, 6rem); }
}
`;

export default Ascent;
