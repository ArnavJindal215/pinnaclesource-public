import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion, useTransform, useMotionValueEvent, useReducedMotion, MotionValue } from "framer-motion";
import { Link } from "react-router-dom";

import { CAMPS, SUMMIT_ALTITUDE } from "../services/summitService";
import { Mono, Pin, Action } from "./parts";
import { clamp01 } from "./atlas";
import { useCompanion, held } from "./companion";
import { useEntry, howHub } from "./story";


const CONTACT_EMAIL = "support@climbpinnacle.org";

const spanOf = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
const easeOut3 = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function useSheet(entry: MotionValue<number>, reduce: boolean) {
  const r = useTransform(entry, (v) => `${(reduce ? 0 : 56 * (1 - v)).toFixed(1)}px`);
  const bg = useTransform(entry, (v) => {
    const t = reduce ? 1 : v;
    const c = (a: number, b: number) => Math.round(a + (b - a) * t);
    return `rgb(${c(22, 11)}, ${c(22, 11)}, ${c(25, 12)})`;
  });
  return { borderTopLeftRadius: r, borderTopRightRadius: r, backgroundColor: bg };
}

const PW = 620;
const PH = 900;
const FLOOR = 852;
const CEIL = 64;

const yFor = (alt: number) => FLOOR - (alt / SUMMIT_ALTITUDE) * (FLOOR - CEIL);

const ROUTE_PTS = CAMPS.map((camp, i) => {
  const sway = [0, 44, -38, 30, -26, 34, -18, 0][i] ?? 0;
  return [PW / 2 + sway, yFor(camp.altitude)] as [number, number];
});

const climbPath = (() => {
  let d = `M${ROUTE_PTS[0][0]} ${ROUTE_PTS[0][1]}`;
  for (let i = 0; i < ROUTE_PTS.length - 1; i++) {
    const a = ROUTE_PTS[i];
    const b = ROUTE_PTS[i + 1];
    const my = (a[1] + b[1]) / 2;
    d += `C${a[0]} ${my} ${b[0]} ${my} ${b[0]} ${b[1]}`;
  }
  return d;
})();

const TICKS = [0, 1000, 2000, 3000, 4000];

const CLIMB_SCROLL = 490;
const cat = (a: number, b: number): [number, number] => [a / CLIMB_SCROLL, b / CLIMB_SCROLL];
const RIDE = cat(20, 230);
const STAND = cat(232, 255);
const TEETER = cat(255, 365);
const TIP = cat(365, 390);
const SWINGS = 2.25;
const INK_HALF = 13 / 32;

export const climbSize = () => Math.max(24, Math.min(34, window.innerWidth * 0.024));

export const peakOf = (dot: SVGCircleElement) => {
  const r = dot.getBoundingClientRect();
  const k = r.width / 12;
  return { x: r.left + r.width / 2, y: r.top + held(dot) + r.height / 2 - 12 * k };
};

export const fallDir = (x: number) => {
  const slot = document.querySelector(".as-lock__logo");
  if (!slot) return 1;
  const r = slot.getBoundingClientRect();
  return r.left + r.width / 2 < x ? -1 : 1;
};

export const onPeak = (pk: { x: number; y: number }, size: number, deg: number) => {
  const th = (deg * Math.PI) / 180;
  const a = size * INK_HALF;
  return { x: pk.x + a * Math.sin(th), y: pk.y - a * Math.cos(th), size, alpha: 1, rot: deg };
};

const leanAt = (v: number, dir: number) => {
  if (v <= TEETER[0]) return 0;
  if (v < TEETER[1]) {
    const t = spanOf(v, TEETER[0], TEETER[1]);
    return dir * (5 + 19 * Math.pow(t, 1.4)) * Math.sin(2 * Math.PI * SWINGS * t);
  }
  const u = spanOf(v, TIP[0], TIP[1]);
  return dir * (24 + 66 * u * u);
};

export const TheClimb: React.FC = () => {
  const reduce = useReducedMotion();
  const wrap = useRef<HTMLDivElement>(null);
  const entry = useEntry(wrap);
  const sheet = useSheet(entry, !!reduce);
  return (
    <motion.div className="as-sheet" ref={wrap} style={sheet}>
      <Pin vh={CLIMB_SCROLL + 100} className="as-climb" id="climb">
        {(p) => <ClimbStage p={p} entry={entry} />}
      </Pin>
    </motion.div>
  );
};

const ClimbStage: React.FC<{ p: MotionValue<number>; entry: MotionValue<number> }> = ({ p, entry }) => {
  const [alt, setAlt] = useState(0);
  const [station, setStation] = useState(0);
  const dotRef = useRef<SVGCircleElement>(null);
  const pathRef = useRef<SVGPathElement>(null);

  const k = useTransform(p, [RIDE[0], RIDE[1]], [0, 1]);
  const drawn = useTransform(k, (v) => clamp01(v));

  useMotionValueEvent(k, "change", (v) => {
    const t = clamp01(v);
    const a = Math.round(t * SUMMIT_ALTITUDE);
    setAlt((prev) => (Math.abs(prev - a) >= 8 || a === 0 || a === SUMMIT_ALTITUDE ? a : prev));

    let idx = 0;
    for (let i = 0; i < CAMPS.length; i++) if (a >= CAMPS[i].altitude) idx = i;
    setStation((prev) => (prev === idx ? prev : idx));

    const path = pathRef.current;
    const dot = dotRef.current;
    if (path && dot) {
      const L = path.getTotalLength();
      const pt = path.getPointAtLength(L * t);
      dot.setAttribute("cx", String(pt.x));
      dot.setAttribute("cy", String(pt.y));
    }
  });

  const camp = CAMPS[station];

  useCompanion("climb", () => {
    const dot = dotRef.current;
    const sec = dot?.closest(".as-pin");
    if (!dot || !sec) return null;
    const v = p.get();
    if (sec.getBoundingClientRect().top >= window.innerHeight || v > TIP[1] + 0.002) return null;
    const r = dot.getBoundingClientRect();
    const size = climbSize();
    const x = r.left + r.width / 2;
    const y = r.top + held(dot) + r.height / 2;

    const e = entry.get();
    const hub = e < 1 ? howHub() : null;
    if (hub) {
      const t = easeInOut(spanOf(e, 0.25, 1));
      const arc = window.innerHeight * 0.22 * 4 * t * (1 - t);
      return {
        w: 1,
        pose: {
          x: hub.x + (x - hub.x) * t, y: hub.y + (y - hub.y) * t - arc,
          size: hub.size + (size - hub.size) * t, alpha: 1,
          rot: Math.sign(x - hub.x) * 14 * Math.sin(Math.PI * t), slip: 0.5 * Math.sin(Math.PI * t),
        },
      };
    }

    if (v < STAND[0]) return { w: 1, pose: { x, y, size, alpha: 1 } };

    const pk = peakOf(dot);
    const on = onPeak(pk, size, leanAt(v, fallDir(pk.x)));
    const t = easeInOut(spanOf(v, STAND[0], STAND[1]));
    return { w: 1, pose: { ...on, x: x + (on.x - x) * t, y: y + (on.y - y) * t } };
  });

  const under = (v: number) => easeInOut(spanOf(v, TIP[1], 1));
  const dim = useTransform(p, (v) => 1 - 0.72 * under(v));
  const sink = useTransform(p, (v) => `translateY(${(-6 * under(v)).toFixed(2)}vh)`);

  return (
    <motion.div className="as-climb__stage as-pad" style={{ opacity: dim }}>
      <motion.div className="as-climb__readout" style={{ transform: sink }}>
        <h2 className="as-h2 as-climb__h">Every right answer<br />is altitude gained.</h2>
        <div className="as-climb__big">
          <span className="as-climb__station">{camp.name}</span>
          <div className="as-climb__num">
            <span className="as-climb__n">{alt.toLocaleString()}</span>
            <span className="as-climb__u">M</span>
          </div>
        </div>
      </motion.div>

      <div className="as-climb__profile">
        <svg viewBox={`0 0 ${PW} ${PH}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          {TICKS.map((m) => (
            <g key={m}>
              <line x1={0} y1={yFor(m)} x2={PW} y2={yFor(m)} stroke="var(--line)" strokeWidth={1} />
              <text x={0} y={yFor(m) - 10} fill="var(--fg-faint)" fontFamily="'JetBrains Mono', monospace" fontSize={17} letterSpacing="1.6">
                {m}M
              </text>
            </g>
          ))}

          <path d={climbPath} fill="none" stroke="var(--line-strong)" strokeWidth={2} strokeDasharray="2 10" strokeLinecap="round" />

          <motion.path
            ref={pathRef}
            d={climbPath}
            fill="none"
            stroke={"var(--as-route)"}
            strokeWidth={4.5}
            strokeLinecap="round"
            style={{ pathLength: drawn }}
          />

          {CAMPS.map((cp, i) => {
            const [x, y] = ROUTE_PTS[i];
            const live = station >= i && alt >= cp.altitude;
            return (
              <g key={cp.id} className={`as-st ${live ? "is-live" : ""}`}>
                <line className="as-st__rule" x1={x} y1={y} x2={PW} y2={y} stroke={"var(--as-route)"} strokeWidth={1} />
                <circle cx={x} cy={y} r={i === CAMPS.length - 1 ? 11 : 8} fill="var(--bg)" stroke={"var(--as-route)"} strokeWidth={2} />
                <circle className="as-st__core" cx={x} cy={y} r={i === CAMPS.length - 1 ? 4.5 : 3.4} fill={"var(--as-route)"} />
                <text className="as-st__t" x={x + 34} y={y - 14} fill="var(--fg)" fontFamily="'JetBrains Mono', monospace" fontSize={19} fontWeight={500} letterSpacing="1.5">
                  {cp.name.toUpperCase()}
                </text>
              </g>
            );
          })}

          <circle ref={dotRef} className="as-climb__dot" cx={ROUTE_PTS[0][0]} cy={ROUTE_PTS[0][1]} r={6} fill={"var(--as-route)"} />
        </svg>
      </div>
    </motion.div>
  );
};

const SURFACE = 0.18;
const SPLASH: [number, number] = [0, 0.1];
const GROW: [number, number] = [0.04, 0.3];
const RISE: [number, number] = [0.12, 0.3];
const RISE_STAGGER = 0.022;
const SUMMIT_SCROLL = 170;
const RIDE_HIGH = 0.276;
const MARK_PATH = "M3 29 H29 V16.5 L3 23.5 Z M6 19.5 L29 13 V3 L6 10 Z";
const NAME_LETTERS = "PINNACLE".split("");

const drift = { g: 0, at: 0, v: -1 };
const BOB_PERIOD = 3.6;
const SWAY_PERIOD = 5.4;
const SETTLE = 0.42;
const floatOf = (v: number, from: number, to: number) => {
  const now = performance.now();
  if (now - drift.at > 4 || v !== drift.v) {
    const dt = drift.at ? Math.min(0.1, (now - drift.at) / 1000) : 1;
    const want = easeOut3(spanOf(v, GROW[0], GROW[1]));
    drift.g += (want - drift.g) * (1 - Math.exp(-dt / SETTLE));
    if (Math.abs(want - drift.g) < 0.001) drift.g = want;
    drift.at = now;
    drift.v = v;
  }
  const g = drift.g;
  const size = from + (to - from) * g;
  const dip = Math.sin(Math.PI * spanOf(v, SPLASH[0], SPLASH[1])) * from * 0.4;
  const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? 0 : 1;
  const sec = now / 1000;
  return {
    g, size,
    lift: size * RIDE_HIGH * g - dip,
    bob: Math.sin((sec * 2 * Math.PI) / BOB_PERIOD) * 2.4 * g * calm,
    rot: Math.sin((sec * 2 * Math.PI) / SWAY_PERIOD + 0.9) * 3.2 * g * calm,
  };
};
const RINGS = [0, 1, 2];
const DROPS: Array<[number, number]> = [[-0.9, 1], [-0.45, 1.5], [0.05, 1.8], [0.5, 1.4], [0.95, 1], [0.25, 1.2]];

const Water: React.FC<{
  p: MotionValue<number>; band: React.RefObject<HTMLDivElement | null>;
  slot: React.RefObject<HTMLSpanElement | null>; children?: React.ReactNode;
}> = ({ p, band, slot, children }) => {
  const rings = useRef<Array<SVGEllipseElement | null>>([]);
  const drops = useRef<Array<SVGCircleElement | null>>([]);
  const refl = useRef<SVGGElement>(null);
  const under = useRef<SVGRectElement>(null);
  const paint = (v: number) => {
    const el = band.current;
    const sl = slot.current;
    if (!el || !sl) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    const lr = sl.getBoundingClientRect();
    const cx = lr.left - el.getBoundingClientRect().left + lr.width / 2;
    const cy = h * SURFACE;
    RINGS.forEach((k) => {
      const ring = rings.current[k];
      if (!ring) return;
      const t = spanOf(v, k * 0.035, 0.2 + k * 0.035);
      const rx = 8 + easeOut3(t) * w * 0.2;
      ring.setAttribute("cx", cx.toFixed(1));
      ring.setAttribute("cy", cy.toFixed(1));
      ring.setAttribute("rx", rx.toFixed(1));
      ring.setAttribute("ry", (rx * 0.16).toFixed(1));
      ring.style.opacity = t > 0 && t < 1 ? ((1 - t) * 0.55).toFixed(3) : "0";
    });
    DROPS.forEach(([dx, up], k) => {
      const drop = drops.current[k];
      if (!drop) return;
      const t = spanOf(v, 0, 0.07);
      drop.setAttribute("cx", (cx + dx * t * 70).toFixed(1));
      drop.setAttribute("cy", (cy - (up * t - (up + 0.5) * t * t) * 90).toFixed(1));
      drop.style.opacity = t > 0 && t < 1 ? (1 - t).toFixed(3) : "0";
    });
    const fl = floatOf(v, climbSize(), lr.width);
    under.current?.setAttribute("y", cy.toFixed(1));
    if (refl.current) {
      const m = cy + fl.lift - fl.bob;
      refl.current.setAttribute("transform",
        `rotate(${(-fl.rot).toFixed(2)} ${cx.toFixed(1)} ${m.toFixed(1)}) ` +
        `translate(${(cx - fl.size / 2).toFixed(1)} ${(m + fl.size * 0.4).toFixed(1)}) ` +
        `scale(${(fl.size / 32).toFixed(4)} ${((-fl.size / 32) * 0.8).toFixed(4)})`);
      refl.current.style.opacity = (v > 0 ? 0.16 * fl.g : 0).toFixed(3);
    }
  };
  useMotionValueEvent(p, "change", paint);
  useEffect(() => { paint(p.get()); });

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const el = band.current;
      const r = el?.getBoundingClientRect();
      if (r && r.top < window.innerHeight && r.bottom > 0 && p.get() > 0) paint(p.get());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  });
  return (
    <div className="as-water" ref={band} aria-hidden="true">
      <svg className="as-water__fx">
        <defs>
          <clipPath id="as-water-under"><rect ref={under} x="0" y="0" width="100%" height="100%" /></clipPath>
        </defs>
        {[0.3, 0.38].map((y, i) => (
          <line key={y} x1="0" x2="100%" y1={`${y * 100}%`} y2={`${y * 100}%`} style={{ opacity: 0.04 + i * 0.015 }} />
        ))}
        {RINGS.map((k) => <ellipse key={k} ref={(el) => { rings.current[k] = el; }} className="as-water__ring" />)}
        {DROPS.map((_, k) => <circle key={k} ref={(el) => { drops.current[k] = el; }} r={2.2} className="as-water__drop" />)}
        <g clipPath="url(#as-water-under)"><g ref={refl} className="as-water__refl"><path d={MARK_PATH} /></g></g>
      </svg>
      {children}
    </div>
  );
};

export const TheSummit: React.FC<{ go: (to: string) => void }> = ({ go }) => {
  const reduce = useReducedMotion();
  const wrap = useRef<HTMLDivElement>(null);
  const entry = useEntry(wrap);
  const sheet = useSheet(entry, !!reduce);
  return (
    <motion.div className="as-sheet" ref={wrap} style={sheet}>
      <Pin vh={SUMMIT_SCROLL + 100} className="as-summit" id="summit">
        {(p) => <SummitStage p={p} entry={entry} go={go} reduce={!!reduce} />}
      </Pin>
    </motion.div>
  );
};

const SummitStage: React.FC<{
  p: MotionValue<number>; entry: MotionValue<number>; go: (to: string) => void; reduce: boolean;
}> = ({ p, entry, go, reduce }) => {
  const mark = useRef<HTMLDivElement>(null);
  const mirror = useRef<HTMLDivElement>(null);
  const water = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLSpanElement>(null);

  useCompanion("summit", () => {
    const band = water.current;
    const sl = slot.current;
    const sec = band?.closest(".as-pin");
    if (!band || !sl || !sec || sec.getBoundingClientRect().top >= window.innerHeight) return null;
    const b = band.getBoundingClientRect();
    const iy = b.top + b.height * SURFACE;
    const lr = sl.getBoundingClientRect();
    const lx = lr.left + lr.width / 2;
    const s0 = climbSize();
    const e = entry.get();
    if (e < 1 && document.querySelector(".as-faq")) {
      return { w: 1, pose: { x: lx, y: -s0 + (iy + s0) * e * e, size: s0, alpha: 1, rot: 360 * e, clip: iy } };
    }
    const dot = e < 1 ? document.querySelector<SVGCircleElement>(".as-climb__dot") : null;
    if (dot) {
      const pk = peakOf(dot);
      const dir = fallDir(pk.x);
      const st = onPeak(pk, s0, dir * 90);
      return {
        w: 1,
        pose: { x: st.x + (lx - st.x) * e, y: st.y + (iy - st.y) * e * e, size: s0, alpha: 1, rot: dir * (90 + 270 * e), clip: iy },
      };
    }
    const f = floatOf(p.get(), s0, lr.width);
    return { w: 1, pose: { x: lx, y: iy - f.lift + f.bob, size: f.size, alpha: 1, rot: f.rot, clip: iy, live: true } };
  });

  const rise = (v: number) => {
    [mark.current, mirror.current].forEach((el) => {
      if (!el) return;
      for (let i = 0; i < el.children.length; i++) {
        const t = reduce ? 1 : easeOut3(spanOf(v, RISE[0] + i * RISE_STAGGER, RISE[1] + i * RISE_STAGGER));
        const ch = el.children[i].firstElementChild as HTMLElement | null;
        if (ch) ch.style.transform = `translateY(${(108 * (1 - t)).toFixed(2)}%)`;
      }
    });
  };
  useMotionValueEvent(p, "change", rise);
  useEffect(() => { rise(p.get()); });

  const actO = useTransform(entry, (v) => (reduce ? 1 : spanOf(v, 0.55, 0.92)));
  const actY = useTransform(entry, (v) => `translateY(${(reduce ? 0 : 18 * (1 - easeOut3(spanOf(v, 0.55, 0.95)))).toFixed(2)}px)`);

  const want = useRef<number[]>(Array(8).fill(0));
  const have = useRef<number[]>(Array(8).fill(0));
  const waveRaf = useRef<number | null>(null);
  const waving = useRef(false);

  const paint = useCallback(() => {
    const el = mark.current;
    if (!el) { waving.current = false; return; }
    let moving = false;
    for (let i = 0; i < el.children.length; i++) {
      const cur = have.current[i];
      const tgt = want.current[i];
      const next = cur + (tgt - cur) * (tgt > cur ? 0.045 : 0.03);
      have.current[i] = next;
      if (Math.abs(tgt - next) > 0.002) moving = true;
      (el.children[i] as HTMLElement).style.setProperty("--p", next.toFixed(4));
    }
    if (moving) waveRaf.current = requestAnimationFrame(paint);
    else waving.current = false;
  }, []);

  const rouse = useCallback(() => {
    if (waving.current) return;
    waving.current = true;
    waveRaf.current = requestAnimationFrame(paint);
  }, [paint]);

  const boxes = useRef<DOMRect[]>([]);
  const measure = () => {
    const el = mark.current;
    boxes.current = el ? Array.from(el.children, (ch) => (ch as HTMLElement).getBoundingClientRect()) : [];
  };
  const press = (e: React.PointerEvent<HTMLElement>) => {
    const el = mark.current;
    if (!el) return;
    if (boxes.current.length !== el.children.length) measure();
    for (let i = 0; i < el.children.length; i++) {
      const r = boxes.current[i];
      const dx = (e.clientX - (r.left + r.width / 2)) / Math.max(1, r.width);
      const dy = (e.clientY - (r.top + r.height / 2)) / Math.max(1, r.height * 1.6);
      want.current[i] = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / 1.7);
    }
    rouse();
  };
  const release = () => { want.current.fill(0); boxes.current = []; rouse(); };

  useEffect(() => () => { if (waveRaf.current) cancelAnimationFrame(waveRaf.current); }, []);

  return (
    <div className="as-summit__panel">
      <Water p={p} band={water} slot={slot}>
        <footer className="as-foot as-foot--water" onPointerEnter={measure} onPointerMove={press} onPointerLeave={release}
                onPointerDown={press} onPointerCancel={release}
                onPointerUp={(e) => { if (e.pointerType !== "mouse") release(); }}>
          <div className="as-lock" aria-hidden="true">
            <div className="as-lock__word" ref={mark}>
              {NAME_LETTERS.map((ch, i) => (
                <span key={i} className="as-foot__ch"><span className="as-lock__rise">{ch}</span></span>
              ))}
            </div>
            <span className="as-lock__logo" ref={slot}>
              <svg viewBox="0 0 32 32"><path d={MARK_PATH} /></svg>
            </span>
            <div className="as-lock__mirror" ref={mirror}>
              {NAME_LETTERS.map((ch, i) => (
                <span key={i} className="as-lock__ch"><span className="as-lock__rise">{ch}</span></span>
              ))}
            </div>
          </div>
          <div className="as-wide">
            <div className="as-foot__row">
              <a className="as-foot__contact" href={`mailto:${CONTACT_EMAIL}`}>
                <Mono color="inherit" size="0.58rem">Get in touch</Mono>
                <span className="as-foot__contact-a">{CONTACT_EMAIL}</span>
              </a>
              <motion.div className="as-foot__act" style={{ opacity: actO, transform: actY }}>
                <Action to="/auth" navigate={go}>START CLIMBING</Action>
              </motion.div>
            </div>
            <div className="as-foot__base">
              <Mono color={"var(--as-ink-faint)"} size="0.58rem">Pinnacle Code · climbpinnacle.org</Mono>
              <span className="as-foot__legals">
                <Link to="/terms" className="as-foot__legal">
                  <Mono color="inherit" size="0.62rem">Terms of Use</Mono>
                </Link>
                <Link to="/privacy" className="as-foot__legal">
                  <Mono color="inherit" size="0.62rem">Privacy Policy</Mono>
                </Link>
              </span>
            </div>
          </div>
        </footer>
      </Water>
      <div className="as-summit__in as-pad">

        <h2 className="as-sr">Start climbing</h2>
      </div>
    </div>
  );
};
