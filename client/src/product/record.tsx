import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { labelLines } from "../design/labelLines";
import { Camp, Skill } from "./types";
import { useReducedMotion } from "./visuals";

const W = 1000, H = 560;
const BASE_Y = H - 54, PEAK_Y = 62;

function ridge(seed: number, peakX: number, spread: number, lift: number, rough: number): string {
  let a = seed >>> 0;
  const rnd = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const top = PEAK_Y + lift;
  const pts: Array<[number, number]> = [[peakX - spread, BASE_Y + 40]];
  const steps = 7;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    pts.push([
      peakX - spread + t * spread,
      BASE_Y + 40 - Math.pow(t, 1.5) * (BASE_Y + 40 - top) + (rnd() - 0.5) * rough,
    ]);
  }
  pts.push([peakX, top]);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    pts.push([
      peakX + t * spread * 0.92,
      top + Math.pow(t, 1.4) * (BASE_Y + 40 - top) + (rnd() - 0.5) * rough,
    ]);
  }
  pts.push([peakX + spread * 0.92, BASE_Y + 40]);
  return `M${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join("L")}Z`;
}

export const Mountain: React.FC<{
  camps: Camp[];
  altitude: number;
  summitAltitude: number;
  challengesCompleted: number;
}> = ({ camps, altitude, summitAltitude, challengesCompleted }) => {
  const reduced = useReducedMotion();

  const svgRef = useRef<SVGSVGElement>(null);
  const [k, setK] = useState(1);
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const w = e.contentRect.width || W;
      setK(Math.min(2.6, Math.max(1, (W * 0.95) / w)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const lo = camps.length ? Math.min(...camps.map((c) => c.altitude)) : 0;
  const hi = summitAltitude || (camps.length ? Math.max(...camps.map((c) => c.altitude)) : 1);
  const TOP = PEAK_Y + 6;
  const yOf = useCallback(
    (alt: number) => BASE_Y - ((alt - lo) / Math.max(1, hi - lo)) * (BASE_Y - TOP),
    [lo, hi, TOP]);
  const half = (y: number) => ((y - TOP) / (BASE_Y - TOP)) * 400;

  const stops = useMemo(() => camps.map((c, i) => {
    const y = yOf(c.altitude);
    const last = i === camps.length - 1;
    return { camp: c, x: last ? 500 : 500 + (i % 2 === 0 ? -1 : 1) * half(y) * 0.5, y };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [camps, yOf]);

  const path = useMemo(() => {
    if (!stops.length) return "";
    let d = `M${stops[0].x},${stops[0].y}`;
    for (let i = 1; i < stops.length; i++) {
      const p = stops[i - 1], c = stops[i];
      const my = (p.y + c.y) / 2;
      d += ` C${p.x},${my} ${c.x},${my} ${c.x},${c.y}`;
    }
    return d;
  }, [stops]);

  const me = useMemo(() => {
    if (!stops.length) return null;
    if (altitude <= stops[0].camp.altitude) return { x: stops[0].x, y: stops[0].y };
    for (let i = 1; i < stops.length; i++) {
      const a = stops[i - 1], b = stops[i];
      if (altitude <= b.camp.altitude) {
        const t = (altitude - a.camp.altitude) / Math.max(1, b.camp.altitude - a.camp.altitude);
        return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      }
    }
    return { x: stops[stops.length - 1].x, y: stops[stops.length - 1].y };
  }, [stops, altitude]);

  const reachedIdx = stops.reduce((n, s, i) => (altitude >= s.camp.altitude ? i : n), -1);

  const stars = useMemo(() => {
    let a = 7;
    const rnd = () => { a = (a * 9301 + 49297) % 233280; return a / 233280; };
    return Array.from({ length: 70 }, () => ({ x: rnd() * W, y: rnd() * H * 0.55, r: 0.4 + rnd() * 1.1, o: 0.2 + rnd() * 0.6 }));
  }, []);

  const ridgeX = (y: number) => 500 + Math.sin(y / 37) * 10;
  const westFace = `M500,${TOP} L430,${TOP + 70} L455,${TOP + 95} L370,${TOP + 170} L300,${TOP + 250} L240,${TOP + 330} L100,${BASE_Y + 40} L${ridgeX(BASE_Y)},${BASE_Y + 40} Z`;
  const eastFace = `M500,${TOP} L560,${TOP + 60} L545,${TOP + 85} L640,${TOP + 180} L700,${TOP + 250} L780,${TOP + 340} L900,${BASE_Y + 40} L${ridgeX(BASE_Y)},${BASE_Y + 40} Z`;
  const ridgeLine = `M500,${TOP} L505,${TOP + 80} L490,${TOP + 160} L510,${TOP + 250} L495,${TOP + 340} L505,${BASE_Y + 40}`;
  const snow = `M500,${TOP} L538,${TOP + 40} L531,${TOP + 52} L548,${TOP + 66} L527,${TOP + 62} L516,${TOP + 78} L503,${TOP + 64} L489,${TOP + 82} L478,${TOP + 66} L462,${TOP + 72} L470,${TOP + 56} L455,${TOP + 46} Z`;

  return (
    <svg ref={svgRef} className="pn-mountain" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet"
         role="img" aria-label={`Altitude ${altitude} metres of ${hi}`}>
      <defs>
        <linearGradient id="pn-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#07080C" />
          <stop offset="0.6" stopColor="#10121A" />
          <stop offset="1" stopColor="#15161C" />
        </linearGradient>
        <radialGradient id="pn-glow" cx="0.5" cy="0.18" r="0.45">
          <stop offset="0" stopColor="#E2703F" stopOpacity="0.22" />
          <stop offset="1" stopColor="#E2703F" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="pn-west" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#555866" />
          <stop offset="1" stopColor="#22242C" />
        </linearGradient>
        <linearGradient id="pn-east" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2E3039" />
          <stop offset="1" stopColor="#15161B" />
        </linearGradient>
        <linearGradient id="pn-snow" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F4F1EA" />
          <stop offset="1" stopColor="#B9BCC8" />
        </linearGradient>
        <linearGradient id="pn-mist" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#15161C" stopOpacity="0" />
          <stop offset="1" stopColor="#15161C" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id="pn-walked" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#E2703F" />
          <stop offset="1" stopColor="#FFB37A" />
        </linearGradient>
        <filter id="pn-soft"><feGaussianBlur stdDeviation="3" /></filter>
        <clipPath id="pn-clip"><rect x="0" y={me ? me.y : BASE_Y} width={W} height={H} /></clipPath>
      </defs>

      <rect width={W} height={H} fill="url(#pn-sky)" />
      <rect width={W} height={H} fill="url(#pn-glow)" />
      {stars.map((st, i) => (
        <circle key={i} cx={st.x} cy={st.y} r={st.r} fill="#EFECE6" opacity={st.o}
                style={reduced ? undefined : { animation: `pn-twinkle ${3 + (i % 5)}s ease-in-out ${i % 7}s infinite` }} />
      ))}

      <path d={ridge(11, 180, 330, 150, 26)} fill="#1A1C25" />
      <path d={ridge(29, 840, 300, 140, 22)} fill="#1A1C25" />
      <path d={ridge(47, 300, 300, 210, 24)} fill="#14151C" />
      <path d={ridge(83, 740, 290, 220, 20)} fill="#14151C" />

      <path d={westFace} fill="url(#pn-west)" />
      <path d={eastFace} fill="url(#pn-east)" />
      <path d={ridgeLine} fill="none" stroke="#4A4B55" strokeWidth="1.2" opacity="0.6" />
      {[0.35, 0.5, 0.65, 0.8].map((f) => {
        const y = TOP + (BASE_Y - TOP) * f;
        return <path key={f} d={`M${500 - half(y) * 0.9},${y + 8} q${half(y) * 0.4},-14 ${half(y) * 0.8},-4`}
                     fill="none" stroke="#2C2D35" strokeWidth="1.2" />;
      })}
      <path d={snow} fill="url(#pn-snow)" />
      <path d={snow} fill="none" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1" />

      <rect x="0" y={BASE_Y - 70} width={W} height={H - BASE_Y + 70} fill="url(#pn-mist)" />

      {path && <path d={path} fill="none" stroke="#5A5B66" strokeWidth={1.6} strokeDasharray="5 6" />}
      {path && me && (
        <>
          <path d={path} fill="none" stroke="#E2703F" strokeWidth={7} strokeLinecap="round" opacity="0.25"
                filter="url(#pn-soft)" clipPath="url(#pn-clip)" />
          <path d={path} fill="none" stroke="url(#pn-walked)" strokeWidth={2.8} strokeLinecap="round"
                pathLength={1} clipPath="url(#pn-clip)"
                style={reduced ? undefined : { animation: "pn-draw 1600ms var(--ease) both" }} />
        </>
      )}

      {stops.map((s, i) => {
        const reached = i <= reachedIdx;
        const isSummit = i === stops.length - 1;
        const col = reached ? "#E2703F" : "#6C6A72";
        const left = i % 2 === 0;
        const label = `${s.camp.name} · ${s.camp.altitude}m`;
        const lw = label.length * 6.4 * k + 16 * k;
        const lx = left ? s.x - 16 * k - lw : s.x + 16 * k;
        return (
          <g key={s.camp.slug}>
            <line x1={s.x} y1={s.y} x2={s.x} y2={s.y - (isSummit ? 30 : 20) * k} stroke="#D8D5CF" strokeWidth={1.4 * k} />
            <path d={`M${s.x},${s.y - (isSummit ? 30 : 20) * k} l${(isSummit ? 20 : 13) * k},${(isSummit ? 6 : 4) * k} l${-(isSummit ? 20 : 13) * k},${(isSummit ? 6 : 4) * k} Z`}
                  fill={col} />
            <circle cx={s.x} cy={s.y} r={3.2 * k} fill={col} stroke="#0B0B0C" strokeWidth={1.2 * k} />
            <g transform={`translate(${lx} ${s.y - 22 * k})`}>
              <rect width={lw} height={20 * k} rx={10 * k} fill="#0B0B0C" fillOpacity="0.78"
                    stroke={reached ? "rgba(226,112,63,0.6)" : "#2E2E33"} strokeWidth={k} />
              <text x={lw / 2} y={13.6 * k} textAnchor="middle" fontSize={10.5 * k} fontWeight="600"
                    fill={reached ? "#EFECE6" : "#9C9A95"} fontFamily="ui-monospace, monospace">
                {label}
              </text>
            </g>
          </g>
        );
      })}

      {me && (
        <g transform={`translate(${me.x} ${me.y})`}>
          {!reduced && (
            <circle r={16 * k} fill="none" stroke="#FFB37A" strokeWidth={k} opacity="0.5"
                    style={{ animation: "pn-pulse 2.6s ease-out infinite" }} />
          )}
          <circle r={9 * k} fill="#E2703F" opacity="0.35" filter="url(#pn-soft)" />
          <circle r={6 * k} fill="#FFB37A" stroke="#0B0B0C" strokeWidth={2 * k} />
          <g transform={`translate(0 ${-26 * k})`}>
            <rect x={-34 * k} y={-12 * k} width={68 * k} height={20 * k} rx={10 * k} fill="#E2703F" />
            <text y={2.6 * k} textAnchor="middle" fontSize={10.5 * k} fontWeight="700" fill="#140904"
                  fontFamily="ui-monospace, monospace">You · {altitude}m</text>
          </g>
        </g>
      )}

      <text x={W - 16} y={H - 14} textAnchor="end" fill="#6C6A72" fontSize={9.5 * k}
            letterSpacing={1.4 * k} fontFamily="ui-monospace, monospace">
        {challengesCompleted} QUESTIONS PASSED
      </text>
    </svg>
  );
};

const WS = 640, WC = WS / 2, WR = 200;
const angle = (i: number, n: number) => (i / n) * Math.PI * 2 - Math.PI / 2;
const at = (i: number, n: number, r: number): [number, number] =>
  [WC + Math.cos(angle(i, n)) * r, WC + Math.sin(angle(i, n)) * r];
const ring = (n: number, r: number) =>
  Array.from({ length: n }, (_, i) => at(i, n, r))
    .map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("") + "Z";

export const SkillWeb: React.FC<{ skills: Skill[] }> = ({ skills }) => {
  const reduced = useReducedMotion();
  const n = Math.max(3, skills.length);
  const [t, setT] = useState(reduced ? 1 : 0);

  useEffect(() => {
    if (reduced) { setT(1); return; }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / 1400);
      setT(1 - Math.pow(1 - k, 3));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduced]);

  const pts = skills.map((s, i) => at(i, n, WR * (0.04 + (Math.min(100, Math.max(0, s.mastery)) / 100 - 0.04) * t)));
  const shape = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("") + "Z";

  return (
    <svg viewBox={`-90 -10 ${WS + 180} ${WS + 20}`} className="pn-sweb" role="img"
         aria-label={`Skill web: ${skills.map((s) => `${s.name} ${Math.round(s.mastery)}%`).join(", ")}`}>
      <g className="pn-sweb-frame">
        {[0.25, 0.5, 0.75, 1].map((s, i) => (
          <path key={s} d={ring(n, WR * s)} className={i === 3 ? "is-outer" : undefined} />
        ))}
        {skills.map((s, i) => {
          const [x, y] = at(i, n, WR);
          return <path key={s.id} d={`M${WC} ${WC}L${x.toFixed(1)} ${y.toFixed(1)}`} />;
        })}
      </g>
      <path d={shape} className="pn-sweb-shape" style={{ opacity: Math.min(1, t * 2) }} />
      {pts.map(([x, y], i) => (
        <rect key={skills[i].id} x={x - 6} y={y - 6} width={12} height={12} className="pn-sweb-node"
              transform={`rotate(45 ${x.toFixed(1)} ${y.toFixed(1)})`} style={{ opacity: t }} />
      ))}
      {skills.map((s, i) => {
        const [x, y] = at(i, n, WR + 44);
        const anchor = Math.abs(x - WC) < 4 ? "middle" : x > WC ? "start" : "end";
        const name = labelLines(s.name);
        const y0 = y > WC + 40 ? y - 4 : y - 4 - (name.length - 1) * 24;
        return (
          <g key={s.id}>
            <text textAnchor={anchor} className="pn-sweb-k">
              {name.map((l, k) => <tspan key={k} x={x} y={y0 + k * 24}>{l}</tspan>)}
            </text>
            <text x={x} y={y0 + (name.length - 1) * 24 + 22} textAnchor={anchor} className="pn-sweb-v">
              {Math.round(s.mastery * t)}% · Lv {s.level}
            </text>
          </g>
        );
      })}
    </svg>
  );
};
