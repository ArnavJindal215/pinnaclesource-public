import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  motion, useScroll, useMotionValue, useTransform, useMotionValueEvent, useReducedMotion, MotionValue,
} from "framer-motion";

import { DISCIPLINES } from "../types/player";
import { labelLines } from "../design/labelLines";
import { Pin, Mono } from "./parts";
import { clamp01 } from "./atlas";
import { useCompanion, presence, held } from "./companion";

const span = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function useEntry(ref: React.RefObject<HTMLElement | null>) {
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "start start"] });
  const v = useMotionValue(0);
  useEffect(() => { v.set(scrollYProgress.get()); }, [v, scrollYProgress]);
  useMotionValueEvent(scrollYProgress, "change", (x) => v.set(x));
  return v;
}

const PROBLEM: string[][] = [
  "Tutorials make coding look easy.".split(" "),
  "Then you open a blank file and freeze.".split(" "),
];
const PROBLEM_WORDS = PROBLEM.reduce((n, line) => n + line.length, 0);
const SHEET_FROM = 1 - 100 / 280;

export const TheProblem: React.FC = () => (
  <Pin vh={380} className="as-problem" id="problem">
    {(p) => <ProblemStage p={p} />}
  </Pin>
);

const ProblemStage: React.FC<{ p: MotionValue<number> }> = ({ p }) => {
  const reduce = useReducedMotion();
  const words = useRef<Array<HTMLSpanElement | null>>([]);

  const paint = (v: number) => {
    const sweep = reduce ? PROBLEM_WORDS : span(v, 0.03, 0.4) * PROBLEM_WORDS;
    words.current.forEach((el, i) => el?.style.setProperty("--fill", clamp01(sweep - i).toFixed(3)));
  };
  useMotionValueEvent(p, "change", paint);
  useEffect(() => { paint(p.get()); });

  const sink = useTransform(p, (v) => {
    const t = reduce ? 0 : easeInOut(span(v, SHEET_FROM, 1));
    return `translateY(${(-7 * t).toFixed(2)}vh) scale(${(1 - 0.1 * t).toFixed(4)})`;
  });
  const dim = useTransform(p, (v) => (reduce ? 1 : 1 - 0.7 * span(v, SHEET_FROM, 1)));

  let n = 0;
  return (
    <div className="as-problem__stage as-pad">
      <motion.h2 className="as-problem__text" style={{ transform: sink, opacity: dim }}>
        {PROBLEM.map((line, l) => (
          <span className="as-problem__line" key={l}>
            {line.map((w, i) => {
              const idx = n++;
              const hot = l === PROBLEM.length - 1 && i === line.length - 1;
              return (
                <React.Fragment key={i}>
                  <span className={`as-pw${hot ? " as-pw--hot" : ""}`} ref={(el) => { words.current[idx] = el; }}>{w}</span>
                  {i < line.length - 1 ? " " : ""}
                </React.Fragment>
              );
            })}
          </span>
        ))}
      </motion.h2>
    </div>
  );
};

const REEL: Array<{ src: string; alt: string }> = [
  { src: "/about/record.jpg", alt: "The Record: your altitude on Olympus and the stages of the climb" },
  { src: "/shots/foundations.jpg", alt: "The Foundations module on the Ascent page" },
  { src: "/about/ascent.jpg", alt: "The Ascent page: modules in order, with lives and difficulty levels" },
  { src: "/shots/collections.jpg", alt: "The Collections module on the Ascent page" },
  { src: "/about/expeditions.jpg", alt: "Trials: six timed games, one in each temple of the gods" },
  { src: "/shots/abstraction.jpg", alt: "The Abstraction module on the Ascent page" },
  { src: "/about/bosses.jpg", alt: "Monsters: one for each module, Chimera to Hades" },
  { src: "/shots/objects.jpg", alt: "The Objects module on the Ascent page" },
  { src: "/shots/systems.jpg", alt: "The Systems module on the Ascent page" },
  { src: "/shots/craft.jpg", alt: "The Craft module on the Ascent page" },
];

const FIX_SCROLL = 990;
const at = (a: number, b: number): [number, number] => [a / FIX_SCROLL, b / FIX_SCROLL];
const FIX = {
  card: at(90, 160),
  gone: at(185, 215),
  type: at(228, 288),
  stream: at(330, 560),
  settle: at(520, 570),
  introUp: at(545, 590),
  markIn: at(560, 600),
  spread: at(610, 680),
  carve: at(684, 738),
  uncarve: at(818, 858),
  introOut: at(818, 848),
  gather: at(862, 912),
  handoff: at(912, 936),
  shrink: at(936, 990),
};
const INTRO = "Introducing";
const NAME = "PINNACLE";

export const TheFix: React.FC = () => {
  const reduce = useReducedMotion();
  const wrap = useRef<HTMLDivElement>(null);
  const entry = useEntry(wrap);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      REEL.forEach((r) => {
        const img = new Image();
        img.src = r.src;
        img.decode?.().catch(() => {});
      });
    }, { rootMargin: "150% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div className="as-fix" ref={wrap} id="fix">
      <Pin vh={reduce ? 100 : FIX_SCROLL + 100} className="as-fix__pin">
        {(p) => <FixStage p={p} entry={entry} reduce={!!reduce} />}
      </Pin>
      {reduce && (
        <>
          <div className="as-fix__still">
            <p className="as-fix__still-k">Introducing</p>
            <h2 className="as-fix__still-h">PINNACLE</h2>
          </div>
          <div className="as-stream" role="region" aria-label="Screens from the Pinnacle app" data-still>
            {REEL.map((shot) => <StreamShot key={shot.src} shot={shot} />)}
          </div>
        </>
      )}
    </div>
  );
};

const FixStage: React.FC<{ p: MotionValue<number>; entry: MotionValue<number>; reduce: boolean }> = ({ p, entry, reduce }) => {
  const corner = useTransform(entry, (v) => `${(reduce ? 0 : 64 * (1 - v)).toFixed(1)}px`);

  const line1 = useTransform(entry, (v) => `translateY(${(reduce ? 0 : 105 * (1 - easeOut(span(v, 0.35, 0.85)))).toFixed(2)}%)`);
  const line2 = useTransform(entry, (v) => `translateY(${(reduce ? 0 : 105 * (1 - easeOut(span(v, 0.45, 0.95)))).toFixed(2)}%)`);
  const sub = useTransform(entry, (v) => (reduce ? 1 : span(v, 0.75, 1)));

  const shrink = (v: number) => {
    if (reduce) return { s: 1, r: 0 };
    const k = easeInOut(span(v, FIX.card[0], FIX.card[1]));
    const g = span(v, FIX.gone[0], FIX.gone[1]);
    const s = Math.max(0.0005, (1 - 0.7 * k) * (1 - g * g * g));
    return { s, r: (28 * k * Math.min(1, s / 0.3)) / s };
  };
  const cardScale = useTransform(p, (v) => shrink(v).s);
  const cardRadius = useTransform(p, (v) => `${shrink(v).r.toFixed(2)}px`);

  const ground = useTransform(p, (v) => {
    const t = span(v, FIX.settle[0], FIX.settle[1]);
    const c = (a: number, b: number) => Math.round(a + (b - a) * t);
    return `rgb(${c(29, 11)}, ${c(29, 11)}, ${c(33, 12)})`;
  });

  return (
    <motion.div className="as-fix__frame" style={{ borderTopLeftRadius: corner, borderTopRightRadius: corner, backgroundColor: ground }}>
      {!reduce && <Stream p={p} />}
      {!reduce && <Name p={p} />}

      <motion.div className="as-fix__card as-sec--route" style={{ scale: cardScale, borderRadius: cardRadius }}>
        <div className="as-fix__in as-pad">
          <h2 className="as-fix__h">
            <span className="as-fix__line"><motion.span style={{ transform: line1 }}>Stop watching.</motion.span></span>
            <span className="as-fix__line"><motion.span style={{ transform: line2 }}>Start writing.</motion.span></span>
          </h2>
          <motion.p className="as-fix__sub" style={{ opacity: sub }}>
            No videos and no copying along. You write the code yourself.
          </motion.p>
        </div>
      </motion.div>
    </motion.div>
  );
};

type Pt = [number, number];
const HANGING_WALL: Pt[] = [[6, 10], [29, 3], [29, 13], [6, 19.5]];
const FOOT_WALL: Pt[] = [[3, 23.5], [29, 16.5], [29, 29], [3, 29]];
const PIECES = NAME.length;

type Geo = {
  w: number; h: number;
  mx: number; my: number; M: number;
  F: number; capH: number; base: number;
  split: number; gap: number;
  xs: Array<[number, number]>;
};

const Name: React.FC<{ p: MotionValue<number> }> = ({ p }) => {
  const stage = useRef<HTMLDivElement>(null);
  const shape = useRef<SVGPathElement>(null);
  const overlay = useRef<SVGGElement>(null);
  const tops = useRef<Array<SVGTextElement | null>>([]);
  const bots = useRef<Array<SVGTextElement | null>>([]);
  const intro = useRef<HTMLParagraphElement>(null);
  const caret = useRef<HTMLElement>(null);
  const geoRef = useRef<Geo | null>(null);
  const [geo, setGeo] = useState<Geo | null>(null);
  const [typed, setTyped] = useState(0);

  const measure = useCallback(() => {
    const host = stage.current;
    if (!host) return;
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (w < 10 || h < 10) return;
    const c = document.createElement("canvas").getContext("2d") as
      (CanvasRenderingContext2D & { fontStretch?: string; letterSpacing?: string }) | null;
    if (!c) return;
    c.font = "860 100px Archivo, system-ui, sans-serif";
    c.fontStretch = "semi-expanded";
    c.letterSpacing = "-3px";
    const full = c.measureText(NAME);
    const F = (100 * w * (w > 700 ? 0.74 : 0.88)) / Math.max(1, full.width);
    const k = F / 100;
    const capH = full.actualBoundingBoxAscent * k;
    const x0 = w / 2 - (full.width * k) / 2;
    const xs = NAME.split("").map((_, i): [number, number] => [
      x0 + c.measureText(NAME.slice(0, i)).width * k,
      x0 + c.measureText(NAME.slice(0, i + 1)).width * k,
    ]);
    const base = h / 2 + capH / 2 + h * 0.05;
    const g: Geo = {
      w, h, mx: w / 2, my: base - capH / 2, M: Math.min(h * 0.38, w * 0.42),
      F, capH, base, split: base - capH * 0.53, gap: capH * 0.07, xs,
    };
    geoRef.current = g;
    setGeo(g);
  }, []);

  const paint = useCallback((v: number) => {
    const g = geoRef.current;
    if (!g) return;
    const n = Math.round(span(v, FIX.type[0], FIX.type[1]) * INTRO.length);
    setTyped((prev) => (prev === n ? prev : n));

    const el = intro.current;
    if (el) {
      const ih = el.offsetHeight;
      const overMark = g.my - (g.M * 13) / 32 - ih * 0.9;
      const overName = g.base - g.capH - ih * 1.1;
      const y = g.h / 2
        + (overMark - g.h / 2) * easeInOut(span(v, FIX.introUp[0], FIX.introUp[1]))
        + (overName - overMark) * easeInOut(span(v, FIX.spread[0], FIX.spread[1]));
      el.style.transform = `translate(-50%, ${(y - ih / 2).toFixed(1)}px)`;
      el.style.opacity = (span(v, FIX.type[0] - 0.004, FIX.type[0]) * (1 - span(v, FIX.introOut[0], FIX.introOut[1]))).toFixed(3);
    }
    if (caret.current) caret.current.style.opacity = (1 - span(v, FIX.introUp[0], FIX.introUp[0] + 0.01)).toFixed(2);

    const appear = easeOut(span(v, FIX.markIn[0], FIX.markIn[1]));
    const handoff = span(v, FIX.handoff[0], FIX.handoff[1]);
    overlay.current?.style.setProperty("opacity", (appear * (1 - handoff)).toFixed(3));
    const sp = span(v, FIX.spread[0], FIX.spread[1]);
    const ga = span(v, FIX.gather[0], FIX.gather[1]);
    const cv = span(v, FIX.carve[0], FIX.carve[1]);
    const uc = span(v, FIX.uncarve[0], FIX.uncarve[1]);
    const fan = (k: number, t: number) => easeInOut(clamp01(t * 1.5 - (Math.abs(k - 3.5) / 3.5) * 0.5));
    const cut = (k: number, t: number) => easeInOut(clamp01(t * 1.6 - (k / (PIECES - 1)) * 0.6));
    const moved = (k: number) => (ga > 0 ? fan(k, 1 - ga) : fan(k, sp));
    const carved = (k: number) => (uc > 0 ? cut(k, 1 - uc) : cut(k, cv));

    const s = 0.72 + 0.28 * appear;
    const X = (u: number) => g.mx + ((u - 16) * g.M * s) / 32;
    const Y = (vv: number) => g.my + ((vv - 16) * g.M * s) / 32;
    const quad = (q: Pt[]) => `M${q.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;
    let d = "";
    if (sp <= 0 || ga >= 1) {
      [HANGING_WALL, FOOT_WALL].forEach((slab) => { d += quad(slab.map(([u, vv]) => [X(u), Y(vv)] as Pt)); });
    } else {
      const pad = g.capH * 0.02;
      [HANGING_WALL, FOOT_WALL].forEach((slab, half) => {
        const [tl, tr, br, bl] = slab;
        const edge = (a: Pt, b: Pt, u: number) => a[1] + ((b[1] - a[1]) * (u - tl[0])) / (tr[0] - tl[0]);
        for (let k = 0; k < PIECES; k++) {
          const u0 = tl[0] + ((tr[0] - tl[0]) * k) / PIECES;
          const u1 = tl[0] + ((tr[0] - tl[0]) * (k + 1)) / PIECES;
          const from: Pt[] = [[X(u0), Y(edge(tl, tr, u0))], [X(u1), Y(edge(tl, tr, u1))], [X(u1), Y(edge(bl, br, u1))], [X(u0), Y(edge(bl, br, u0))]];
          const c = carved(k);
          const [xa, xb] = g.xs[k];
          let top: number;
          let bot: number;
          if (half === 0) {
            const edgeIn = g.split - g.gap / 2;
            top = g.base - g.capH - g.gap / 2 - pad;
            top += (edgeIn - top) * c;
            bot = edgeIn;
          } else {
            const edgeIn = g.split + g.gap / 2;
            top = edgeIn;
            bot = g.base + g.gap / 2 + pad;
            bot -= (bot - edgeIn) * c;
          }
          const to: Pt[] = [[xa, top], [xb, top], [xb, bot], [xa, bot]];
          const m = moved(k);
          if (c >= 1) continue;
          d += quad(from.map(([x, y], j) => [x + (to[j][0] - x) * m, y + (to[j][1] - y) * m] as Pt));
        }
      });
    }
    shape.current?.setAttribute("d", d);

    for (let k = 0; k < PIECES; k++) {
      const c = carved(k);
      const shown = c > 0 && moved(k) >= 1 ? "1" : "0";
      const off = (g.gap * (1 - c)) / 2;
      const t = tops.current[k];
      const b = bots.current[k];
      if (t) { t.style.opacity = shown; t.setAttribute("transform", `translate(0 ${(-off).toFixed(2)})`); }
      if (b) { b.style.opacity = shown; b.setAttribute("transform", `translate(0 ${off.toFixed(2)})`); }
    }
  }, []);

  useEffect(() => {
    const go = () => { measure(); paint(p.get()); };
    go();
    document.fonts?.ready.then(go, () => {});
    const ro = new ResizeObserver(go);
    if (stage.current) ro.observe(stage.current);
    return () => ro.disconnect();
  }, [measure, paint, p]);
  useEffect(() => { paint(p.get()); }, [geo, paint, p]);
  useMotionValueEvent(p, "change", paint);

  useCompanion("fix", () => {
    const g = geoRef.current;
    const st = stage.current;
    if (!g || !st) return null;
    const r = st.getBoundingClientRect();
    const v = p.get();
    const small = Math.max(40, Math.min(72, window.innerWidth * 0.05));
    const k = easeInOut(span(v, FIX.shrink[0], FIX.shrink[1]));
    return {
      w: presence(st.closest(".as-pin")),
      pose: { x: r.left + g.mx, y: r.top + held(st) + g.my, size: g.M + (small - g.M) * k, alpha: span(v, FIX.handoff[0], FIX.handoff[1]) },
    };
  });

  return (
    <div className="as-name" ref={stage}>
      <p className="as-name__intro" ref={intro} aria-hidden="true">
        {INTRO.slice(0, typed)}<i className="as-name__caret" ref={caret} />
      </p>
      <h2 className="as-sr">Introducing Pinnacle</h2>
      {geo && (
        <svg className="as-name__svg" viewBox={`0 0 ${geo.w} ${geo.h}`} aria-hidden="true">
          <defs>
            <clipPath id="as-name-top" clipPathUnits="userSpaceOnUse"><rect x={0} y={0} width={geo.w} height={geo.split} /></clipPath>
            <clipPath id="as-name-bot" clipPathUnits="userSpaceOnUse"><rect x={0} y={geo.split} width={geo.w} height={geo.h - geo.split} /></clipPath>
          </defs>
          <g ref={overlay} className="as-name__ink">
            {NAME.split("").map((ch, k) => (
              <React.Fragment key={k}>
                <text ref={(el) => { tops.current[k] = el; }} x={geo.xs[k][0]} y={geo.base} fontSize={geo.F} clipPath="url(#as-name-top)" className="as-name__t">{ch}</text>
                <text ref={(el) => { bots.current[k] = el; }} x={geo.xs[k][0]} y={geo.base} fontSize={geo.F} clipPath="url(#as-name-bot)" className="as-name__t">{ch}</text>
              </React.Fragment>
            ))}
            <path ref={shape} />
          </g>
        </svg>
      )}
    </div>
  );
};

const STREAM_STAGGER = 0.1;
const STREAM_DRIFT: number[] = (() => {
  let seed = 1337;
  return REEL.map(() => {
    seed = (seed * 16807) % 2147483647;
    return ((seed / 2147483647) - 0.5) * 160;
  });
})();
const inOut = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);

const StreamShot: React.FC<{ shot: (typeof REEL)[number]; style?: { transform: MotionValue<string> } }> = ({ shot, style }) => (
  <motion.figure className="as-stream__shot" style={style}>
    <img src={shot.src} alt={shot.alt} decoding="async" loading="lazy" />
  </motion.figure>
);

const MovingShot: React.FC<{ shot: (typeof REEL)[number]; i: number; t: MotionValue<number> }> = ({ shot, i, t }) => {
  const transform = useTransform(t, (v) => {
    const u = clamp01(v - i * STREAM_STAGGER);
    const k = u < 0.5 ? inOut(u / 0.5) : 1 - inOut((u - 0.5) / 0.5);
    const y = STREAM_DRIFT[i] * k - 50;
    return `translate(calc(${(-u).toFixed(4)} * (var(--stream-w) - var(--shot-w))), ${y.toFixed(2)}%) scale(${k.toFixed(4)})`;
  });
  return <StreamShot shot={shot} style={{ transform }} />;
};

const Stream: React.FC<{ p: MotionValue<number> }> = ({ p }) => {
  const total = 1 + (REEL.length - 1) * STREAM_STAGGER;
  const t = useTransform(p, (v) => span(v, FIX.stream[0], FIX.stream[1]) * total);
  return (
    <div className="as-stream" role="region" aria-label="Screens from the Pinnacle app">
      {REEL.map((shot, i) => <MovingShot key={shot.src} shot={shot} i={i} t={t} />)}
    </div>
  );
};

const STEPS = [
  { title: "Write it.", body: "Every lesson is a real Python problem. You write every line." },
  { title: "Run it.", body: "Instant feedback shows exactly what broke, so you fix it and go again." },
  { title: "Grow.", body: "The trials of the gods train your six skills. Get strong enough, then go after the monsters." },
];
const STEP_AT: Array<[number, number, number, number]> = [
  [-1, 0, 0.3, 0.34],
  [0.32, 0.36, 0.56, 0.6],
  [0.58, 0.62, 2, 3],
];

const LINE: Array<{ t: string; c: "fn" | "str" | "punc" }> = [
  { t: "print", c: "fn" }, { t: "(", c: "punc" }, { t: "\"hello, world\"", c: "str" }, { t: ")", c: "punc" },
];
const CHARS = LINE.flatMap((tk) => tk.t.split("").map((ch) => ({ ch, c: tk.c })));
const TYPE: [number, number] = [0.05, 0.28];
const RUNBAR: [number, number] = [0.37, 0.44];
const OUT: [number, number] = [0.44, 0.47];
const TESTS: [number, number] = [0.47, 0.54];
const CLEAR: [number, number] = [0.57, 0.61];
const FLY: [number, number] = [0.62, 0.74];
const TO_HUB: [number, number] = [0.62, 0.7];
const WEB_DRAW: [number, number] = [0.6, 0.7];

const EXAMPLE: Record<string, number> = {
  "Python Fundamentals": 88, "Data Structures": 72, "Functions & Data Processing": 66,
  "Object-Oriented Programming": 54, "Backend Development": 41, "Software Engineering": 60,
};

const WS = 640;
const WC = WS / 2;
const WR = 200;
const ang = (i: number) => (i / DISCIPLINES.length) * Math.PI * 2 - Math.PI / 2;
const wpt = (i: number, r: number): [number, number] => [WC + Math.cos(ang(i)) * r, WC + Math.sin(ang(i)) * r];
const SHELLS = [0.25, 0.5, 0.75, 1].map((s) =>
  DISCIPLINES.map((_, i) => wpt(i, WR * s)).map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("") + "Z");

const reach = (i: number, v: number) =>
  0.04 + (EXAMPLE[DISCIPLINES[i]] / 100 - 0.04) * easeOut(span(v, 0.68 + i * 0.02, 0.8 + i * 0.02));
const landing = (k: number): [number, number] => wpt(k % 6, WR * (0.33 + Math.floor(k / 6) * 0.165));

const HOW_RUN = 860;
const HOW_SHEET = 100;
const HOW_Q = HOW_RUN / (HOW_RUN + HOW_SHEET);
const howT = (v: number) => Math.min(1, v / HOW_Q);

export function howHub() {
  const s = document.querySelector<SVGSVGElement>(".as-how__web svg");
  if (!s) return null;
  const sr = s.getBoundingClientRect();
  const k = sr.width / WS;
  return { x: sr.left + WC * k, y: sr.top + held(s) + WC * k, size: Math.max(28, Math.min(46, sr.width * 0.07)) };
}

export const TheHow: React.FC = () => {
  const wrap = useRef<HTMLDivElement>(null);
  const entry = useEntry(wrap);
  return (
    <div ref={wrap}>
      <Pin vh={HOW_RUN + HOW_SHEET + 100} className="as-how" id="how">
        {(p) => <HowStage p={p} entry={entry} />}
      </Pin>
    </div>
  );
};

const HowStage: React.FC<{ p: MotionValue<number>; entry: MotionValue<number> }> = ({ p }) => {
  const reduce = useReducedMotion();
  const line = useRef<HTMLDivElement>(null);
  const chars = useRef<Array<HTMLSpanElement | null>>([]);
  const bar = useRef<HTMLSpanElement>(null);
  const out = useRef<HTMLDivElement>(null);
  const ticks = useRef<Array<HTMLSpanElement | null>>([]);
  const verdict = useRef<HTMLSpanElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const frame = useRef<SVGGElement>(null);
  const shape = useRef<SVGPathElement>(null);
  const nodes = useRef<Array<SVGGElement | null>>([]);
  const labels = useRef<Array<SVGGElement | null>>([]);
  const cap = useRef<HTMLSpanElement>(null);

  const paint = (raw: number) => {
    const v = reduce ? 1 : howT(raw);

    const n = Math.round(span(v, TYPE[0], TYPE[1]) * CHARS.length);
    const lr = line.current?.getBoundingClientRect();
    const sr = svg.current?.getBoundingClientRect();
    const cw = lr ? lr.width / CHARS.length : 0;
    const k = sr ? sr.width / WS : 1;
    CHARS.forEach((_, i) => {
      const el = chars.current[i];
      if (!el) return;
      const t = easeInOut(span(v, FLY[0] + i * 0.004, FLY[1] + i * 0.004));
      let tx = 0;
      let ty = 0;
      if (t > 0 && lr && sr) {
        const [lx, ly] = landing(i);
        tx = (sr.left + lx * k - (lr.left + (i + 0.5) * cw)) * t;
        ty = (sr.top + ly * k - (lr.top + lr.height / 2)) * t;
      }
      el.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${(1 - 0.55 * t).toFixed(3)})`;
      const gone = span(v, FLY[1] - 0.03 + i * 0.004, FLY[1] + 0.04 + i * 0.004);
      el.style.opacity = i < n ? (1 - gone).toFixed(3) : "0";
    });

    const clear = 1 - span(v, CLEAR[0], CLEAR[1]);
    if (bar.current) {
      bar.current.style.transform = `scaleX(${span(v, RUNBAR[0], RUNBAR[1]).toFixed(4)})`;
      bar.current.style.opacity = clear.toFixed(3);
    }
    if (out.current) out.current.style.opacity = (span(v, OUT[0], OUT[1]) * clear).toFixed(3);
    ticks.current.forEach((el, i) => {
      if (!el) return;
      el.style.opacity = (span(v, TESTS[0] + i * 0.012, TESTS[0] + i * 0.012 + 0.01) * clear).toFixed(3);
      el.classList.toggle("is-on", v >= TESTS[0] + i * 0.016 + 0.012);
    });
    if (verdict.current) verdict.current.style.opacity = (span(v, TESTS[1] - 0.01, TESTS[1]) * clear).toFixed(3);

    frame.current?.style.setProperty("--draw", easeOut(span(v, WEB_DRAW[0], WEB_DRAW[1])).toFixed(4));
    const pts = DISCIPLINES.map((_, i) => wpt(i, WR * reach(i, v)));
    shape.current?.setAttribute("d", pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("") + "Z");
    shape.current?.style.setProperty("--show", span(v, 0.66, 0.72).toFixed(3));
    shape.current?.style.setProperty("--deep", span(v, 0.82, 0.92).toFixed(3));
    DISCIPLINES.forEach((d, i) => {
      const node = nodes.current[i];
      if (node) {
        const [x, y] = pts[i];
        node.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
        node.style.setProperty("--show", (span(v, 0.68, 0.74) * span(reach(i, v), 0.06, 0.14)).toFixed(3));
      }
      const label = labels.current[i];
      if (label) {
        label.style.setProperty("--show", span(v, 0.68 + i * 0.012, 0.76 + i * 0.012).toFixed(3));
        const num = label.querySelector(".as-web__v");
        if (num) num.textContent = String(Math.round(reach(i, v) * 100));
      }
    });
    cap.current?.style.setProperty("opacity", span(v, 0.88, 0.93).toFixed(3));
  };
  useMotionValueEvent(p, "change", paint);
  useEffect(() => { paint(p.get()); });

  useCompanion("how", () => {
    const el = line.current;
    const hub = howHub();
    if (!el || !hub) return null;
    const raw = p.get();
    const v = reduce ? 1 : howT(raw);
    const lr = el.getBoundingClientRect();
    const cw = lr.width / CHARS.length;
    const n = Math.round(span(v, TYPE[0], TYPE[1]) * CHARS.length);
    const cs = Math.max(26, Math.min(56, cw * 1.55));
    const cx = lr.left + n * cw + cw * 0.25 + cs / 2;
    const cy = lr.top + held(el) + lr.height / 2;
    const t = easeInOut(span(v, TO_HUB[0], TO_HUB[1]));
    return {
      w: raw < HOW_Q + 0.002 ? presence(el.closest(".as-pin")) : 0,
      pose: { x: cx + (hub.x - cx) * t, y: cy + (hub.y - cy) * t, size: cs + (hub.size - cs) * t, alpha: 1 },
    };
  });

  const under = (v: number) => (reduce ? 0 : easeInOut(span(v, HOW_Q, 1)));
  const sink = useTransform(p, (v) => `translateY(${(-6 * under(v)).toFixed(2)}vh)`);
  const dim = useTransform(p, (v) => 1 - 0.72 * under(v));

  return (
    <motion.div className="as-how__stage as-pad" style={{ opacity: dim }}>
      <motion.div className="as-how__copy" style={{ transform: sink }}>
        <h2 className="as-how__label"><Mono color="var(--as-route)" size="0.72rem">How it works</Mono></h2>
        <div className="as-how__steps">
          {STEPS.map((s, i) => <Step key={s.title} i={i} p={p} reduce={!!reduce} />)}
        </div>
        <ol className="as-how__dots" aria-hidden="true">
          {STEPS.map((s, i) => <Dot key={s.title} i={i} p={p} />)}
        </ol>
      </motion.div>

      <div className="as-how__web">
        <svg ref={svg} viewBox={`0 0 ${WS} ${WS}`} role="img" aria-label="An example skill web across the six skills">
          <g ref={frame} className="as-web__frame">
            {SHELLS.map((d, i) => <path key={i} d={d} pathLength={1} className={i === SHELLS.length - 1 ? "is-outer" : undefined} />)}
            {DISCIPLINES.map((d, i) => {
              const [x, y] = wpt(i, WR);
              return <path key={d} d={`M${WC} ${WC}L${x.toFixed(1)} ${y.toFixed(1)}`} pathLength={1} />;
            })}
          </g>
          <path ref={shape} className="as-web__shape" />
          {DISCIPLINES.map((d, i) => (
            <g key={d} ref={(el) => { nodes.current[i] = el; }} className="as-web__node">
              <rect x={-6} y={-6} width={12} height={12} transform="rotate(45)" />
            </g>
          ))}
          {DISCIPLINES.map((d, i) => {
            const [x, y] = wpt(i, WR + 44);
            const anchor = Math.abs(x - WC) < 4 ? "middle" : x > WC ? "start" : "end";
            const name = labelLines(d);
            const y0 = y > WC + 40 ? y - 4 : y - 4 - (name.length - 1) * 22;
            return (
              <g key={d} ref={(el) => { labels.current[i] = el; }} className="as-web__label">
                <text textAnchor={anchor} className="as-web__k">
                  {name.map((l, k) => <tspan key={k} x={x} y={y0 + k * 22}>{l}</tspan>)}
                </text>
                <text x={x} y={y0 + (name.length - 1) * 22 + 22} textAnchor={anchor} className="as-web__v">0</text>
              </g>
            );
          })}
        </svg>
        <span className="as-how__cap" ref={cap}>
          <Mono color="var(--fg-faint)" size="0.58rem">Your six skills, growing as you train</Mono>
        </span>
      </div>

      <div className="as-code" aria-hidden="true">
        <div className="as-code__line" ref={line}>
          {CHARS.map((c, i) => (
            <span key={i} ref={(el) => { chars.current[i] = el; }} className={`as-code__ch is-${c.c}`}>{c.ch === " " ? " " : c.ch}</span>
          ))}
          <span className="as-code__bar" ref={bar} />
        </div>
        <div className="as-code__out" ref={out}><span className="as-code__prompt">›</span>hello, world</div>
        <div className="as-code__tests">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} ref={(el) => { ticks.current[i] = el; }} className="as-code__tick">
              <svg viewBox="0 0 16 16" width="12" height="12"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </span>
          ))}
          <span className="as-code__verdict" ref={verdict}>4 / 4 tests passed</span>
        </div>
      </div>
      <p className="as-sr">print("hello, world"). Run it, and it works.</p>
    </motion.div>
  );
};

const Step: React.FC<{ i: number; p: MotionValue<number>; reduce: boolean }> = ({ i, p, reduce }) => {
  const [a, b, c, d] = STEP_AT[i];
  const y = useTransform(p, (raw) => {
    if (reduce) return "translateY(0%)";
    const v = howT(raw);
    const inn = a < 0 ? 1 : easeOut(span(v, a, b));
    const out = easeInOut(span(v, c, d));
    return `translateY(${(60 * (1 - inn) - 60 * out).toFixed(2)}%)`;
  });
  const o = useTransform(p, (raw) => {
    if (reduce) return i === STEPS.length - 1 ? 1 : 0;
    const v = howT(raw);
    const inn = a < 0 ? 1 : span(v, a, b);
    return Math.min(inn, 1 - span(v, c, d));
  });
  const s = STEPS[i];
  return (
    <motion.div className="as-step" style={{ transform: y, opacity: o }}>
      <Mono color="var(--fg-faint)" size="0.7rem">{`0${i + 1} / 0${STEPS.length}`}</Mono>
      <h3 className="as-step__t">{s.title}</h3>
      <p className="as-step__b">{s.body}</p>
    </motion.div>
  );
};

const Dot: React.FC<{ i: number; p: MotionValue<number> }> = ({ i, p }) => {
  const [a, b, c] = STEP_AT[i];
  const fill = useTransform(p, (raw) => {
    const v = howT(raw);
    return `scaleX(${(a < 0 ? span(v, 0, c) : span(v, b, Math.min(1, c))).toFixed(4)})`;
  });
  return <li><motion.i style={{ transform: fill }} /></li>;
};

export const STORY_CSS = `
@property --fill { syntax: '<number>'; inherits: true; initial-value: 0; }

.as-problem__stage, .as-how__stage {
  position: relative; display: flex; flex: 1 1 auto; min-height: 0;
}

.as-problem__stage { flex-direction: column; justify-content: center; }
.as-problem__text {
  position: relative;
  margin: 0 auto; width: 100%; max-width: 1400px;
  font-variation-settings: 'wdth' 104, 'wght' 760;
  font-size: clamp(2.3rem, 6.4vw, 7rem);
  line-height: 1.02; letter-spacing: -0.04em;
  transform-origin: 50% 40%; will-change: transform, opacity;
}
.as-problem__line { display: block; text-wrap: balance; }
.as-problem__line + .as-problem__line { margin-top: 0.24em; }
.as-pw {
  --ink: var(--as-ink);
  color: transparent;
  background: linear-gradient(90deg,
    var(--ink) calc(var(--fill) * 104% - 4%),
    color-mix(in srgb, var(--as-ink) 14%, transparent) calc(var(--fill) * 104%));
  -webkit-background-clip: text; background-clip: text;
}
.as-pw--hot { --ink: var(--as-route); }

.as-fix { position: relative; margin-top: -100vh; }
.as-sec.as-fix__pin { background: transparent; }
.as-fix__frame {
  position: relative; flex: 1 1 auto; min-height: 0; overflow: hidden;
  background: #1D1D21;
}
.as-fix__card {
  position: absolute; inset: 0; z-index: 4;
  background: var(--as-route); color: var(--fg);
  transform-origin: 50% 50%; will-change: transform;
  overflow: hidden;
}
.as-fix__in {
  position: absolute; inset: 0;
  display: flex; flex-direction: column; justify-content: center; gap: clamp(1.4rem, 4vh, 2.6rem);
}
.as-fix__h {
  margin: 0; color: var(--fg);
  font-variation-settings: 'wdth' 112, 'wght' 830;
  font-size: clamp(2.6rem, 9.4vw, 10.5rem);
  line-height: 0.9; letter-spacing: -0.045em; text-transform: uppercase;
}
.as-fix__line { display: block; overflow: hidden; padding-bottom: 0.05em; }
.as-fix__line > span { display: block; will-change: transform; }
.as-fix__sub {
  margin: 0; max-width: 34ch;
  font-size: clamp(1.05rem, 1.6vw, 1.55rem); line-height: 1.45; color: var(--fg);
}

.as-name { position: absolute; inset: 0; z-index: 3; pointer-events: none; }
.as-name__intro {
  position: absolute; left: 50%; top: 0; margin: 0; opacity: 0; white-space: nowrap;
  display: flex; align-items: baseline;
  font-variation-settings: 'wdth' 104, 'wght' 620;
  font-size: clamp(1.4rem, 2.8vw, 2.8rem); letter-spacing: -0.02em; color: var(--as-ink);
  text-shadow: 0 2px 30px rgba(0, 0, 0, 0.6);
}
.as-name__caret { display: inline-block; width: 0.09em; height: 0.8em; margin-left: 0.08em; background: var(--as-route); align-self: center; }
.as-name__svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.as-name__ink { opacity: 0; fill: var(--as-ink); }
.as-name__t { font-family: 'Archivo', sans-serif; font-weight: 860; font-stretch: 112.5%; opacity: 0; }
.as-fix__still { display: grid; place-items: center; gap: 1rem; padding: 6rem 1.25rem 3rem; background: #0B0B0C; text-align: center; }
.as-fix__still-k { margin: 0; color: var(--as-ink-mid); font-size: clamp(1.2rem, 2.4vw, 2.2rem); }
.as-fix__still-h {
  margin: 0; color: var(--as-ink);
  font-variation-settings: 'wdth' 112, 'wght' 860; letter-spacing: -0.045em;
  font-size: clamp(3rem, 14vw, 14rem); line-height: 0.85;
}

.as-stream {
  --stream-w: 100vw; --shot-w: 21vw;
  position: absolute; top: 0; bottom: 0; left: 50%; z-index: 1;
  width: var(--stream-w); margin-left: calc(var(--stream-w) / -2);
}
.as-stream__shot {
  position: absolute; right: 0; top: 50%; margin: 0;
  width: var(--shot-w); aspect-ratio: 1;
  display: flex; align-items: center; justify-content: center;
  transform: translate(0, -50%) scale(0); transform-origin: 50% 50%;
  will-change: transform;
}
.as-stream__shot img {
  display: block; width: 100%; height: auto;
  border-radius: calc(var(--shot-w) * 0.035);
  box-shadow: 0 calc(var(--shot-w) * 0.07) calc(var(--shot-w) * 0.16) rgba(0, 0, 0, 0.55);
}
.as-stream[data-still] {
  --shot-w: clamp(14rem, 26vw, 22rem);
  position: relative; left: auto; width: auto; margin: 0;
  display: flex; align-items: center; gap: 1rem; overflow-x: auto;
  padding: 3rem clamp(1.25rem, 5vw, 5rem) 5rem; background: #0B0B0C;
}
.as-stream[data-still] .as-stream__shot { position: relative; top: auto; right: auto; flex: none; transform: none; }

.as-how__copy {
  position: absolute; z-index: 2;
  top: clamp(4rem, 11vh, 7rem); left: clamp(1.25rem, 5vw, 5rem);
  width: min(32rem, 36vw);
  display: flex; flex-direction: column; gap: clamp(1rem, 3vh, 1.8rem);
}
.as-how__label { margin: 0; line-height: 1; }
.as-how__steps { position: relative; display: grid; }
.as-step { grid-area: 1 / 1; display: flex; flex-direction: column; gap: clamp(0.6rem, 1.6vh, 1rem); will-change: transform, opacity; }
.as-step__t {
  margin: 0; color: var(--fg);
  font-variation-settings: 'wdth' 110, 'wght' 820;
  font-size: clamp(2.4rem, 5vw, 5.2rem); line-height: 0.92; letter-spacing: -0.045em;
}
.as-step__b { margin: 0; max-width: 28ch; color: var(--fg-mid); font-size: clamp(1rem, 1.3vw, 1.25rem); line-height: 1.5; }
.as-how__dots { list-style: none; margin: 0; padding: 0; display: flex; gap: 0.5rem; max-width: 12rem; }
.as-how__dots li { flex: 1; height: 2px; background: #2A2A2D; overflow: hidden; }
.as-how__dots i { display: block; height: 100%; background: var(--as-route); transform-origin: 0 50%; }

.as-how__web {
  position: absolute; left: 61%; top: 54%; transform: translate(-50%, -50%);
  width: min(62vh, 44vw); display: flex; flex-direction: column; align-items: center; gap: 0.3rem;
}
.as-how__web svg { width: 100%; height: auto; display: block; overflow: visible; }
.as-how__cap { opacity: 0; }

.as-code {
  position: absolute; left: 61%; top: 54%; transform: translate(-50%, -50%); z-index: 1;
  display: flex; flex-direction: column; align-items: center; gap: clamp(0.8rem, 2.4vh, 1.4rem);
  pointer-events: none;
}
.as-code__line {
  position: relative; display: flex; white-space: pre;
  font-family: 'JetBrains Mono', ui-monospace, monospace; font-weight: 500;
  font-size: clamp(1.1rem, 3.2vw, 3.1rem); line-height: 1.3; letter-spacing: 0;
}
.as-code__ch { display: inline-block; opacity: 0; will-change: transform, opacity; }
.as-code__ch.is-fn { color: var(--as-ink); }
.as-code__ch.is-punc { color: var(--as-ink-mid); }
.as-code__ch.is-str { color: var(--as-route-soft); }
.as-code__bar {
  position: absolute; left: 0; right: 0; bottom: -0.18em; height: 3px; border-radius: 3px;
  background: var(--as-route); transform-origin: 0 50%; transform: scaleX(0);
}
.as-code__out { font-family: 'JetBrains Mono', monospace; font-size: clamp(0.85rem, 1.5vw, 1.4rem); color: var(--as-ink-mid); opacity: 0; }
.as-code__prompt { color: var(--as-route); margin-right: 0.6em; }
.as-code__tests { display: flex; align-items: center; gap: 0.55rem; }
.as-code__tick {
  width: 1.5rem; height: 1.5rem; border-radius: 50%; display: grid; place-items: center;
  border: 1.5px solid #3A3A3D; color: transparent; opacity: 0;
  transition: background 180ms ease-out, border-color 180ms ease-out, color 180ms ease-out;
}
.as-code__tick.is-on { background: var(--as-route); border-color: var(--as-route); color: var(--as-paper); }
.as-code__verdict {
  margin-left: 0.6rem; opacity: 0;
  font-family: 'JetBrains Mono', monospace; font-size: 0.74rem; letter-spacing: 0.16em; text-transform: uppercase;
  color: var(--as-route);
}

.as-web__frame { --draw: 0; }
.as-web__frame path {
  fill: none; stroke: #2E2E33; stroke-width: 1.2;
  stroke-dasharray: 1 1; stroke-dashoffset: calc(1 - var(--draw));
}
.as-web__frame path.is-outer { stroke: #3C3C41; }
.as-web__shape {
  --show: 0; --deep: 0;
  fill: color-mix(in srgb, var(--as-route) calc(12% + var(--deep) * 14%), transparent);
  stroke: var(--as-route); stroke-width: 2; stroke-linejoin: round; vector-effect: non-scaling-stroke;
  opacity: var(--show);
}
.as-web__node { --show: 0; opacity: var(--show); }
.as-web__node rect { fill: var(--as-route); stroke: var(--as-paper); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
.as-web__label { --show: 0; opacity: var(--show); }
.as-web__k { font-family: 'Archivo', sans-serif; font-variation-settings: 'wdth' 104, 'wght' 640; font-size: 19px; letter-spacing: -0.01em; fill: var(--as-ink); }
.as-web__v { font-family: 'JetBrains Mono', monospace; font-size: 15px; letter-spacing: 0.08em; fill: var(--as-route); }

@media (max-width: 860px) {
  .as-how__copy { width: auto; right: clamp(1.25rem, 5vw, 5rem); top: clamp(3.5rem, 9vh, 5rem); }
  .as-how__web { left: 50%; top: 66%; width: min(80vw, 42svh); }
  .as-code { left: 50%; top: 64%; }
}
@media (max-width: 620px) {
  .as-problem__text { font-size: clamp(2rem, 10.4vw, 3.4rem); }
  .as-stream { --stream-w: 150vw; --shot-w: 44vw; }
  .as-fix__h { font-size: clamp(2.2rem, 12.4vw, 3.6rem); }
  .as-step__t { font-size: clamp(2.2rem, 11vw, 3.2rem); }
  .as-step__b { font-size: 1rem; }
  .as-code__line { font-size: 6.2vw; }
  .as-web__k { font-size: 24px; }
  .as-how__web { width: min(70vw, 42svh); }
  .as-web__frame path { stroke-width: 2; }
  .as-web__v { font-size: 19px; }
}
`;
