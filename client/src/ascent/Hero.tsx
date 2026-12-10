import React, { useEffect, useRef, useState } from "react";
import { motion, MotionValue, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import { Mark } from "../design/Mark";
import { CAMPS } from "../services/summitService";
import { Action, Mono } from "./parts";
import { EASE } from "./atlas";
import { AsciiMountain } from "./AsciiMountain";

const TOP = CAMPS[CAMPS.length - 1].altitude;

const AT = [0.06, 0.3, 0.5, 0.7, 0.93];
const ARRIVE = 0.95;
const SCENES: Array<{ camp: number; from: number; to: number; line: string }> = [
  { camp: 1, from: 0.13, to: 0.8, line: "One line at a time." },
];
const altitudeAt = (p: number) => {
  if (p <= AT[0]) return 0;
  for (let i = 1; i < AT.length; i++) {
    if (p <= AT[i]) {
      const u = (p - AT[i - 1]) / (AT[i] - AT[i - 1]);
      return CAMPS[i - 1].altitude + (CAMPS[i].altitude - CAMPS[i - 1].altitude) * u;
    }
  }
  return TOP;
};
const metres = (n: number) => n.toLocaleString("en-US");

const CURTAIN = '.pn-gate:not([data-leaving="true"])';
const useCurtain = () => {
  const [up, setUp] = useState(() => !!document.querySelector(CURTAIN));
  useEffect(() => {
    if (!up) return;
    const check = () => { if (!document.querySelector(CURTAIN)) setUp(false); };
    const mo = new MutationObserver(check);
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-leaving"] });
    const cap = setTimeout(() => setUp(false), 4000);
    check();
    return () => { mo.disconnect(); clearTimeout(cap); };
  }, [up]);
  return up;
};

const NOISE = "!<>-_\\/[]{}=+*^?#%01";
const Decode: React.FC<{ text: string; at: number; live: boolean; reduce: boolean; className?: string }> =
  ({ text, at, live, reduce, className }) => {
    const ref = useRef<HTMLSpanElement>(null);
    useEffect(() => {
      const el = ref.current;
      if (!el || !live || reduce) return;
      let raf = 0;
      const t0 = performance.now() + at;
      const step = (now: number) => {
        const t = now - t0;
        let out = "", done = true;
        for (let i = 0; i < text.length; i++) {
          const c = text[i];
          if (c === " " || t > i * 16 + 240) out += c;
          else { done = false; out += t < i * 16 ? " " : NOISE[(Math.random() * NOISE.length) | 0]; }
        }
        el.textContent = out;
        if (!done) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
      return () => cancelAnimationFrame(raf);
    }, [live, reduce, text, at]);
    return <span ref={ref} className={`as-mono ${className ?? ""}`}>{text}</span>;
  };

const Magnetic: React.FC<{ children: React.ReactNode; strength?: number }> = ({ children, strength = 0.3 }) => {
  const ref = useRef<HTMLDivElement>(null);
  const x = useSpring(0, { stiffness: 260, damping: 18, mass: 0.5 });
  const y = useSpring(0, { stiffness: 260, damping: 18, mass: 0.5 });
  return (
    <motion.div ref={ref} className="as-hx__mag" style={{ x, y }}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || !ref.current) return;
        const r = ref.current.getBoundingClientRect();
        x.set((e.clientX - (r.left + r.width / 2)) * strength);
        y.set((e.clientY - (r.top + r.height / 2)) * strength);
      }}
      onPointerLeave={() => { x.set(0); y.set(0); }}>
      {children}
    </motion.div>
  );
};

const Caption: React.FC<{ p: MotionValue<number>; scene: (typeof SCENES)[number] }> = ({ p, scene }) => {
  const { from, to } = scene;
  const o = useTransform(p, [from, from + 0.035, to - 0.035, to], [0, 1, 1, 0]);
  const y = useTransform(p, [from, from + 0.05], [18, 0]);
  return (
    <motion.div className="as-hx__cap" style={{ opacity: o, y }}>
      <p className="as-hx__cap-l">{scene.line}</p>
    </motion.div>
  );
};

const Letters: React.FC<{ text: string; from: number }> = ({ text, from }) => {
  let i = from;
  const words = text.split(" ");
  return (
    <>
      {words.map((w, wi) => (
        <React.Fragment key={wi}>
          <span className="as-hx__w">
            {w.split("").map((c) => {
              const k = i++;
              return <span key={k} className="as-hx__c" style={{ ["--i" as string]: k }}>{c}</span>;
            })}
          </span>
          {wi < words.length - 1 && " "}
        </React.Fragment>
      ))}
    </>
  );
};

export const Hero: React.FC<{ go: (to: string) => void }> = ({ go }) => {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<AsciiMountain | null>(null);
  const altRef = useRef<HTMLSpanElement>(null);
  const headRef = useRef<HTMLHeadingElement>(null);
  const sideRef = useRef<HTMLDivElement>(null);
  const campRef = useRef<HTMLSpanElement>(null);
  const [gl, setGl] = useState<"pending" | "on" | "off">("pending");
  const reduce = !!useReducedMotion();
  const curtain = useCurtain();
  const live = !curtain;

  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  const climb = useMotionValue(0);

  useEffect(() => {
    if (!AsciiMountain.supported()) { setGl("off"); return; }
    let alive = true;
    let eng: AsciiMountain | null = null;
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    const ready = fonts?.load ? fonts.load('500 16px "JetBrains Mono"').catch(() => []) : Promise.resolve([]);
    ready.then(() => {
      if (!alive || !canvas.current) return;
      try {
        eng = new AsciiMountain(canvas.current, reduce, {
          onCamp: () => {
            const v = altRef.current?.parentElement;
            if (v) { v.classList.remove("is-knock"); void v.offsetWidth; v.classList.add("is-knock"); }
            try { navigator.vibrate?.(14); } catch {  }
          },
        }, CAMPS.map((c) => c.altitude / TOP));
        const start = Number.isFinite(shot) ? shot : scrollYProgress.get();
        eng.setClimb(reduce ? 0 : Math.min(1, start / ARRIVE));
        eng.setBuild(reduce ? 1 : altitudeAt(start) / TOP);
        if (Number.isFinite(shot)) {
          const alt = Math.round(altitudeAt(shot) / 10) * 10;
          if (altRef.current) altRef.current.textContent = metres(alt);
          const camp = [...CAMPS].reverse().find((c) => alt >= c.altitude) ?? CAMPS[0];
          if (campRef.current) campRef.current.textContent = camp.name;
        }
        engine.current = eng;
        setGl("on");
      } catch {
        setGl("off");
      }
    });
    return () => { alive = false; eng?.dispose(); engine.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce, scrollYProgress]);

  const shot = process.env.NODE_ENV !== "production"
    ? Number(new URLSearchParams(window.location.search).get("shot") ?? NaN) : NaN;
  useEffect(() => { climb.set(Number.isFinite(shot) ? shot : scrollYProgress.get()); }, [climb, scrollYProgress, shot]);
  useMotionValueEvent(scrollYProgress, "change", (q) => {
    const p = Number.isFinite(shot) ? shot : q;
    climb.set(p);
    engine.current?.setClimb(reduce ? 0 : Math.min(1, p / ARRIVE));
    engine.current?.setBuild(reduce ? 1 : altitudeAt(p) / TOP);
    const alt = Math.round(altitudeAt(p) / 10) * 10;
    if (altRef.current) altRef.current.textContent = metres(alt);
    const camp = [...CAMPS].reverse().find((c) => alt >= c.altitude) ?? CAMPS[0];
    if (campRef.current && campRef.current.textContent !== camp.name) campRef.current.textContent = camp.name;
    measureHush();
  });
  const copyY = useTransform(climb, [0, 0.12], [0, reduce ? 0 : -70]);
  const copyO = useTransform(climb, [0.015, 0.1], [1, 0]);

  const hushRaf = useRef(0);
  const measureHush = () => {
    cancelAnimationFrame(hushRaf.current);
    hushRaf.current = requestAnimationFrame(() => {
      const eng = engine.current, cv = canvas.current;
      if (!eng || !cv) return;
      const c = cv.getBoundingClientRect();
      type Box = { left: number; top: number; right: number; bottom: number };
      const box = (els: Element[]): Box | null => {
        let b: Box | null = null;
        for (const el of els) {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          b = b ? { left: Math.min(b.left, r.left), top: Math.min(b.top, r.top),
                    right: Math.max(b.right, r.right), bottom: Math.max(b.bottom, r.bottom) }
                : { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
        }
        return b && { left: b.left - c.left, top: b.top - c.top, right: b.right - c.left, bottom: b.bottom - c.top };
      };
      const words = copyO.get() > 0.05;
      eng.setHush([
        words && headRef.current ? box([headRef.current]) : null,
        words && sideRef.current ? box([sideRef.current]) : null,
      ]);
    });
  };
  useEffect(() => {
    if (gl !== "on") return;
    measureHush();
    window.addEventListener("resize", measureHush);
    return () => { window.removeEventListener("resize", measureHush); cancelAnimationFrame(hushRaf.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, live]);
  const copyEvents = useTransform(copyO, (v) => (v > 0.5 ? "auto" : "none"));
  const hintO = useTransform(climb, [0, 0.06], [1, 0]);
  const bars = useTransform(climb, [0.02, 0.11], [0, 1]);

  const at = (e: React.PointerEvent) => {
    const r = canvas.current?.getBoundingClientRect();
    return r ? { x: e.clientX - r.left, y: e.clientY - r.top } : null;
  };
  const toAuth = (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    go("/auth");
  };

  return (
    <section ref={section} className="as-sec as-hx" data-live={live || undefined} data-gl={gl}>
      <style>{HERO_CSS}</style>

      <div className="as-hx__stage"
           onPointerMove={(e) => engine.current?.setPointer(at(e))}
           onPointerLeave={() => engine.current?.setPointer(null)}
           onPointerUp={(e) => { if (e.pointerType !== "mouse") window.setTimeout(() => engine.current?.setPointer(null), 900); }}
           onPointerDown={(e) => {
             if ((e.target as Element).closest("a, button")) return;
             const p = at(e);
             if (p) { engine.current?.pulse(p.x, p.y); if (e.pointerType !== "mouse") engine.current?.setPointer(p); }
           }}>
        <canvas ref={canvas} className="as-hx__gl" aria-hidden="true" />

        <div className="as-hx__frame" aria-hidden="true"><i /><i /><i /><i /></div>

        <header className="as-hx__top as-pad">
          <span className="as-hx__brand">
            <Mark size={24} />
            <span className="as-hx__name">PINNACLE</span>
          </span>
          <span className="as-hx__nav">
            <a className="as-hx__in" href="https://www.linkedin.com/in/arnavjindal1"
               target="_blank" rel="me noopener noreferrer" aria-label="Arnav Jindal on LinkedIn">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM2.4 21.5h5.2V9.6H2.4v11.9zM9.6 9.6h4.98v1.63h.07c.7-1.25 2.4-2.03 3.95-2.03 4.22 0 5 2.6 5 6v6.3h-5.2v-5.59c0-1.33-.02-3.05-1.95-3.05-1.95 0-2.25 1.45-2.25 2.95v5.69H9.6V9.6z" />
              </svg>
            </a>
            <a href="/auth" className="as-hx__signin" onClick={toAuth}>
              <Mono color="inherit" size="0.72rem">Sign in</Mono>
            </a>
          </span>
        </header>

        <motion.div className="as-hx__copy as-pad" style={{ y: copyY, opacity: copyO, pointerEvents: copyEvents }}>
          <p className="as-hx__eyebrow">
            <span className="as-hx__tick" aria-hidden="true" />
            <Decode text="LEARN PYTHON BY WRITING IT" at={120} live={live} reduce={reduce} />
          </p>

          <div className="as-hx__row">
            <h1 ref={headRef} className="as-hx__h" aria-label="Code your way to the top.">
              <span className="as-hx__line" aria-hidden="true"><Letters text={"Code your\u00a0way"} from={0} /></span>{" "}
              <span className="as-hx__line as-hx__line--route" aria-hidden="true"><Letters text={"to the\u00a0top."} from={8} /></span>
            </h1>

            <div ref={sideRef} className="as-hx__side">
              <p className="as-hx__lede">
                Climb Olympus in Python. Pass the trials of the gods, then hold the mountain against six monsters.
              </p>
              <div className="as-hx__acts">
                <Magnetic><Action to="/auth" navigate={go}>START CLIMBING</Action></Magnetic>
              </div>
            </div>
          </div>
        </motion.div>

        {!reduce && (
          <>
            <motion.i className="as-hx__bar as-hx__bar--t" style={{ scaleY: bars }} aria-hidden="true" />
            <motion.i className="as-hx__bar as-hx__bar--b" style={{ scaleY: bars }} aria-hidden="true" />

            <div className="as-hx__caps as-pad">
              {SCENES.map((sc) => <Caption key={sc.camp} p={climb} scene={sc} />)}
            </div>

          </>
        )}

        <div className="as-hx__hud as-pad">
          <motion.span className="as-hx__hint" style={{ opacity: hintO }}>
            <Decode text="CLICK THE MOUNTAIN" at={1000} live={live} reduce={reduce}
                    className="as-hx__hint--fine" />
            <Decode text="DRAG TO SEE THE CODE" at={1000} live={live} reduce={reduce}
                    className="as-hx__hint--touch" />
          </motion.span>
          <span className="as-hx__read as-hx__read--alt">
            <span ref={campRef} className="as-mono as-hx__label">{CAMPS[0].name}</span>
            <span className="as-mono as-hx__val"><span ref={altRef}>0</span> M</span>
          </span>
        </div>
      </div>
    </section>
  );
};

const HERO_CSS = `
.as-hx { height: 900vh; background: var(--as-paper); }
.as-hx__stage {
  position: sticky; top: 0;
  height: 100vh; height: 100svh; min-height: 560px;
  overflow: hidden; isolation: isolate;
  touch-action: pan-y;
}
.as-hx__gl {
  position: absolute; inset: 0; width: 100%; height: 100%; display: block; z-index: -1;
  opacity: 0; transition: opacity 1400ms ${EASE};
}
.as-hx[data-live][data-gl="on"] .as-hx__gl { opacity: 1; }
.as-hx[data-gl="off"] .as-hx__stage {
  background:
    radial-gradient(ellipse 60% 55% at 66% 38%, rgba(239,236,230,0.07), transparent 70%),
    var(--as-paper);
}

.as-hx__frame { position: absolute; inset: clamp(0.7rem, 1.6vw, 1.25rem); pointer-events: none; }
.as-hx__frame i { position: absolute; width: 14px; height: 14px; border-color: rgba(239,236,230,0.32); border-style: solid; border-width: 0;
  opacity: 0; transform: scale(0.4); transition: opacity 600ms ${EASE} 300ms, transform 700ms ${EASE} 300ms; }
.as-hx__frame i:nth-child(1) { top: 0; left: 0; border-top-width: 1px; border-left-width: 1px; transform-origin: 0 0; }
.as-hx__frame i:nth-child(2) { top: 0; right: 0; border-top-width: 1px; border-right-width: 1px; transform-origin: 100% 0; }
.as-hx__frame i:nth-child(3) { bottom: 0; left: 0; border-bottom-width: 1px; border-left-width: 1px; transform-origin: 0 100%; }
.as-hx__frame i:nth-child(4) { bottom: 0; right: 0; border-bottom-width: 1px; border-right-width: 1px; transform-origin: 100% 100%; }
.as-hx[data-live] .as-hx__frame i { opacity: 1; transform: none; }

.as-hx__top {
  position: absolute; top: 0; left: 0; right: 0; z-index: 5;
  display: flex; align-items: center; justify-content: space-between;
  padding-top: clamp(1.5rem, 3.6vh, 2.4rem);
  opacity: 0; transition: opacity 800ms ${EASE} 200ms;
}
.as-hx[data-live] .as-hx__top { opacity: 1; }
.as-hx__brand { display: inline-flex; align-items: center; gap: 0.75rem; color: var(--as-ink); }
.as-hx__name { font-variation-settings: 'wdth' 112, 'wght' 800; font-size: clamp(1rem, 1.25vw, 1.15rem); letter-spacing: 0.24em; line-height: 1; }
.as-hx__signin {
  display: inline-flex; align-items: center; min-height: 44px; padding: 0 1.35rem;
  color: var(--as-ink); text-decoration: none;
  border: 1px solid rgba(239,236,230,0.22); border-radius: 999px;
  background: rgba(11,11,12,0.55);
  transition: background 220ms var(--ease), color 220ms var(--ease), border-color 220ms var(--ease);
}
@media (hover: hover) { .as-hx__signin:hover { background: var(--as-ink); color: #0B0B0C; border-color: var(--as-ink); } }
.as-hx__nav { display: inline-flex; align-items: center; gap: 0.6rem; }
.as-hx__in {
  display: inline-grid; place-items: center; width: 44px; height: 44px;
  color: var(--as-ink); border: 1px solid rgba(239,236,230,0.22); border-radius: 50%;
  background: rgba(11,11,12,0.55);
  transition: background 220ms var(--ease), color 220ms var(--ease), border-color 220ms var(--ease);
}
.as-hx__in svg { transform: translateY(-0.5px); }
@media (hover: hover) { .as-hx__in:hover { background: var(--as-ink); color: #0B0B0C; border-color: var(--as-ink); } }

.as-hx__copy {
  position: absolute; left: 0; right: 0; z-index: 2;
  bottom: clamp(4.6rem, 11vh, 6.6rem);
  pointer-events: none;
}
.as-hx__copy a, .as-hx__copy button { pointer-events: auto; }
.as-hx__eyebrow { margin: 0 0 clamp(0.9rem, 2.2vh, 1.4rem); display: flex; align-items: center; gap: 0.7rem;
  font-size: 0.64rem; color: var(--as-ink-mid); min-height: 1em; }
.as-hx__tick { width: 18px; height: 1.5px; background: var(--as-route); transform: scaleX(0); transform-origin: left;
  transition: transform 700ms ${EASE} 100ms; }
.as-hx[data-live] .as-hx__tick { transform: none; }

.as-hx__row { display: flex; align-items: flex-end; justify-content: space-between; gap: 2rem 3.5rem; flex-wrap: wrap; }
.as-hx__h {
  margin: 0;
  font-variation-settings: 'wdth' 96, 'wght' 780;
  font-size: clamp(3rem, 8.9vw, 10.4rem);
  line-height: 0.94; letter-spacing: -0.022em; text-transform: uppercase;
  color: var(--as-ink);
}
.as-hx__line { display: block; overflow: hidden; padding-bottom: 0.06em; margin-bottom: -0.06em; white-space: nowrap; }
.as-hx__line--route { color: var(--as-route); }
.as-hx__w { display: inline-block; white-space: nowrap; }
.as-hx__c { display: inline-block; transform: translateY(108%) rotate(4deg); transform-origin: 0 100%; }
.as-hx[data-live] .as-hx__c { animation: as-hx-rise 1000ms ${EASE} calc(240ms + var(--i) * 32ms) forwards; }
@keyframes as-hx-rise { to { transform: none; } }

.as-hx__side { max-width: 23rem; padding-bottom: 0.4rem; }
.as-hx__lede {
  margin: 0; font-size: clamp(0.98rem, 1.05vw, 1.1rem); line-height: 1.6;
  font-variation-settings: 'wdth' 100, 'wght' 430; color: var(--as-ink-mid); text-wrap: balance;
}
.as-hx__acts { display: flex; align-items: center; flex-wrap: wrap; gap: 1rem 1.6rem; margin-top: 1.4rem; }
.as-hx__mag { display: inline-block; will-change: transform; }
.as-hx__side, .as-hx__hud { opacity: 0; transform: translateY(12px); transition: opacity 900ms ${EASE} 1000ms, transform 900ms ${EASE} 1000ms; }
.as-hx[data-live] .as-hx__side, .as-hx[data-live] .as-hx__hud { opacity: 1; transform: none; }

.as-hx__hud {
  position: absolute; left: 0; right: 0; bottom: 0; z-index: 5;
  display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 1rem;
  padding-bottom: clamp(1.4rem, 3.4vh, 2.1rem);
  font-size: 0.6rem; pointer-events: none;
}
.as-hx__read { display: inline-flex; align-items: baseline; gap: 0.8rem; white-space: nowrap; }
.as-hx__read--alt { justify-self: end; margin-right: 150px; }
.as-hx__label { color: var(--gold-2, #F0C878); }
.as-hx__val { color: var(--as-ink); font-variant-numeric: tabular-nums; letter-spacing: 0.12em; }
.as-hx__read--alt .as-hx__val { color: var(--as-route); display: inline-block; transform-origin: 100% 50%; }
.as-hx__val.is-knock { animation: as-hx-knock 520ms cubic-bezier(0.34, 1.56, 0.42, 1); }
@keyframes as-hx-knock { 0% { transform: scale(1); } 30% { transform: scale(1.22); } 100% { transform: scale(1); } }
.as-hx__hint { grid-column: 2; color: var(--as-ink-soft); text-align: center; }
.as-hx__hint--touch { display: none; }
@media (hover: none) {
  .as-hx__hint--fine { display: none; }
  .as-hx__hint--touch { display: inline; }
}

.as-hx__bar {
  position: absolute; left: 0; right: 0; z-index: 3; height: 10.5vh;
  background: #000; transform: scaleY(0); will-change: transform; pointer-events: none;
}
.as-hx__bar--t { top: 0; transform-origin: 50% 0; }
.as-hx__bar--b { bottom: 0; transform-origin: 50% 100%; }

.as-hx__caps { position: absolute; inset: 0; z-index: 4; pointer-events: none; }
.as-hx__cap {
  position: absolute; left: clamp(1.25rem, 5vw, 5rem); right: clamp(1.25rem, 5vw, 5rem);
  bottom: calc(10.5vh + clamp(1.6rem, 4.5vh, 3rem));
  display: flex; flex-direction: column; align-items: center; text-align: center;
  opacity: 0; will-change: transform, opacity;
}
.as-hx__cap-k { display: inline-flex; align-items: center; gap: 0.8rem; font-size: 0.62rem; color: var(--as-ink-mid); }
.as-hx__cap-n {
  display: inline-grid; place-items: center; min-width: 1.9rem; height: 1.25rem; padding: 0 0.35rem;
  border: 1px solid rgba(226,112,63,0.6); border-radius: 3px; color: var(--as-route);
}
.as-hx__cap-l {
  margin: 0.8rem 0 0; max-width: 22ch;
  font-variation-settings: 'wdth' 104, 'wght' 720;
  font-size: clamp(1.6rem, 3.3vw, 3.2rem); line-height: 1.02; letter-spacing: -0.03em;
  color: var(--as-ink);
  text-shadow: 0 2px 24px rgba(0,0,0,0.85);
}
.as-hx__cap .as-hx__cap-l { font-size: clamp(2rem, 4.6vw, 4.6rem); max-width: 18ch; text-wrap: balance; }


@media (max-width: 1180px) {
  .as-hx__side { max-width: 30rem; }
}
@media (max-width: 760px) {
  .as-hx { height: 760vh; }
  .as-hx__bar { height: 8vh; }
  .as-hx__cap { bottom: calc(8vh + 1.4rem); }
  .as-hx__h { font-variation-settings: 'wdth' 100, 'wght' 820; font-size: clamp(2rem, 9.4vw, 4.6rem); }
  .as-hx__line { white-space: normal; }
  .as-hx__copy { bottom: clamp(4rem, 10vh, 5rem); }
  .as-hx__eyebrow { font-size: 0.56rem; }
  .as-hx__hud { grid-template-columns: 1fr auto; }
  .as-hx__hint { grid-column: 1; text-align: left; }
}
@media (max-width: 620px) { .as-hx__read--alt { margin-right: 46px; } }
@media (max-width: 480px) {
  .as-hx__name { font-size: 0.92rem; letter-spacing: 0.2em; }
  .as-hx__signin { padding: 0 1.05rem; }
}

@media (prefers-reduced-motion: reduce) {
  .as-hx { height: auto; }
  .as-hx__stage { position: relative; }
  .as-hx__c { transform: none; animation: none !important; }
  .as-hx__gl, .as-hx__top, .as-hx__side, .as-hx__hud, .as-hx__frame i, .as-hx__tick { transition: none !important; }
}
`;

export default Hero;
