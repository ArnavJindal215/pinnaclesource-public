import React, { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

export type CairnMood = "idle" | "point" | "cheer" | "alarm" | "strike";

export type CairnOutfit = "hermes" | "artemis" | "hephaestus" | "hecate" | "asclepius" | "athena";

const CREAM = "#EFECE6", GOLD = "#D9A441", GOLD_HI = "#F3D28A", SILVER = "#D8DCE4";
const EDGE = "rgba(239,236,230,0.24)", HOLE = "#050506", CLOTH = "#121117", CLOTH_2 = "#17151C";

const HELMET = "M50 15 C63 15 73 24 73.5 38 C74 46 73 52 75.5 58 C72 61 68 62 65 62 L61 66 C59 68.5 55.5 69 53.5 68 "
  + "L53.5 58 L46.5 58 L46.5 68 C44.5 69 41 68.5 39 66 L35 62 C32 62 28 61 24.5 58 C27 52 26 46 26.5 38 C27 24 37 15 50 15 Z";
const HOLES = "M31.5 42.5 C35 40 42 40.2 46.8 44.2 C43 46.6 36 47 31.5 42.5 Z M68.5 42.5 C65 40 58 40.2 53.2 44.2 C57 46.6 64 47 68.5 42.5 Z";
const BROW = "M28.6 37 C36 31.2 64 31.2 71.4 37";
const KEY = (() => {
  const P = [[28.6, 37], [36, 31.2], [64, 31.2], [71.4, 37]];
  const at = (t: number) => {
    const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    return [a * P[0][0] + b * P[1][0] + c * P[2][0] + d * P[3][0], a * P[0][1] + b * P[1][1] + c * P[2][1] + d * P[3][1]];
  };
  const pts: number[][] = [], lens = [0];
  for (let i = 0; i <= 200; i++) pts.push(at(i / 200));
  for (let i = 1; i <= 200; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = lens[200], n = Math.round(total / 4);
  return Array.from({ length: n }, (_, k) => {
    const want = (k + 0.5) * total / n;
    let i = 1;
    while (i < 200 && lens[i] < want) i++;
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    return `translate(${x0.toFixed(2)} ${y0.toFixed(2)}) rotate(${(Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI).toFixed(1)}) scale(${(total / n / 4).toFixed(3)} 1)`;
  });
})();
const KEY_TURN = "M-2 1.45 H2 M1.2 1.45 V-1.45 H-1.1 V0.25 H0.2 V-0.55";

const EYE: Record<"open" | "narrow" | "blink" | "glad", string> = {
  open: "M34 43 C37 41.5 42 41.7 45.2 44.1 C42 45.5 37 45.6 34 43 Z",
  narrow: "M34 42.3 C37.5 41.7 42 42.5 45.5 45 C42 45.2 37.5 44.6 34 42.3 Z",
  blink: "M34.5 44 C38 44.3 42 44.4 45 44.6",
  glad: "M35 45.2 Q40 40.6 45 45.2",
};
const CORE = "M36.6 43.3 C39 42.6 41.6 42.9 43.3 44 C41.2 44.6 38.6 44.5 36.6 43.3 Z";

const leaf = (x: number, y: number, rot: number, k: number) =>
  <ellipse key={k} cx={x} cy={y} rx="3.1" ry="1.25" transform={`rotate(${rot} ${x} ${y})`} fill={GOLD} />;

const OUTFITS: Record<CairnOutfit, { crest: boolean; hat: (c: string) => React.ReactNode; wear: (c: string) => React.ReactNode }> = {
  hermes: {
    crest: true,
    hat: () => <>
      {[1, -1].map((s) => (
        <g key={s} transform={s < 0 ? "translate(100 0) scale(-1 1)" : undefined}>
          <path d="M27 40 C20 33 12 30 5 31.5 C10 33 11.5 34.6 11 36.2 C15 36 16.6 37.4 16.3 39.2 C20 39 23.5 40.6 26.6 44 Z" fill={CREAM} />
          <path d="M26 41 C20 36 14 34 9 34.5 M25.6 42.6 C21 39.4 17.4 38.4 14 38.6" fill="none" stroke="#9C968C" strokeWidth="0.5" />
        </g>
      ))}
    </>,
    wear: () => <>
      <line x1="86" y1="92" x2="86" y2="46" stroke={GOLD} strokeWidth="2" strokeLinecap="round" />
      <path d="M86 47 Q80 41 74.5 43 Q80 45 86 50 Z M86 47 Q92 41 97.5 43 Q92 45 86 50 Z" fill={CREAM} />
      <circle cx="86" cy="45" r="1.9" fill={GOLD_HI} />
      <path d="M86 86 Q92 81 86 75 Q80 69 86 63 Q92 57 86 51" fill="none" stroke={GOLD} strokeWidth="1.4" />
      <path d="M86 86 Q80 81 86 75 Q92 69 86 63 Q80 57 86 51" fill="none" stroke={GOLD} strokeWidth="1.4" />
    </>,
  },
  artemis: {
    crest: false,
    hat: () => <>
      <path d="M38.5 3 Q50 21 61.5 3 Q50 12.5 38.5 3 Z" fill={SILVER} />
      <path d="M41 5.5 Q50 15.5 59 5.5" fill="none" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="0.5" />
    </>,
    wear: () => <>
      <path d="M15 38 Q0 65 15 92" fill="none" stroke={SILVER} strokeWidth="2.2" strokeLinecap="round" />
      <line x1="15" y1="38" x2="15" y2="92" stroke={CREAM} strokeOpacity="0.45" strokeWidth="0.6" />
    </>,
  },
  hephaestus: {
    crest: false,
    hat: (c) => <>
      <path d="M50 15 Q37 9 43 -3 Q45.5 6 50 4 Q48.5 -5 56.5 -10 Q55 0 60.5 3.5 Q65 -1 63 -5.5 Q72 6 58.5 15 Z" style={{ fill: c }} />
      <path d="M50 15 Q45.5 8.5 50 3 Q53.5 9 56.5 7 Q57.5 12 54.5 15 Z" fill={GOLD_HI} />
    </>,
    wear: () => <>
      <line x1="75" y1="90" x2="86" y2="54" stroke="#6E5A48" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M78 50 L93 45 L96 55 L81 60 Z" fill="#2A2730" stroke={GOLD} strokeWidth="1.1" />
    </>,
  },
  hecate: {
    crest: false,
    hat: () => <>
      <path d="M22 62 C18 30 30 7 50 6 C70 7 82 30 78 62 L73 62 C74 40 66 21 50 20 C34 21 26 40 27 62 Z" fill={CLOTH} stroke={EDGE} strokeWidth="0.8" />
      <path d="M27 62 C26 40 34 21 50 20 C66 21 74 40 73 62" fill="none" stroke={GOLD} strokeOpacity="0.55" strokeWidth="0.6" />
    </>,
    wear: () => <>
      <circle cx="14" cy="54" r="4.6" fill="none" stroke={GOLD} strokeWidth="2" />
      <line x1="14" y1="58.6" x2="14" y2="84" stroke={GOLD} strokeWidth="2" />
      <path d="M14 78 H19 M14 83 H18" stroke={GOLD} strokeWidth="1.8" />
      <line x1="87" y1="58" x2="87" y2="64" stroke={CREAM} strokeOpacity="0.5" strokeWidth="1" />
      <rect x="82" y="64" width="10" height="13" rx="2" fill={CLOTH} stroke={GOLD} strokeWidth="0.8" />
      <rect x="84.5" y="66.5" width="5" height="8" rx="1" fill={GOLD_HI} />
    </>,
  },
  asclepius: {
    crest: true,
    hat: () => <>
      {[[27, 40, -70], [28.6, 34.6, -52], [32, 30, -34], [37, 27, -16], [73, 40, 70], [71.4, 34.6, 52], [68, 30, 34], [63, 27, 16]]
        .map(([x, y, r], k) => leaf(x, y, r, k))}
    </>,
    wear: () => <>
      <line x1="14" y1="92" x2="14" y2="42" stroke="#8A7458" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M9 86 Q20 80 14 73 Q8 66 19 60 Q23 54 14 48 Q11 44 16 41" fill="none" stroke={GOLD} strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="16.6" cy="40.6" r="1.6" fill={GOLD_HI} />
    </>,
  },
  athena: {
    crest: true,
    hat: () => null,
    wear: () => <>
      <line x1="13" y1="92" x2="13" y2="27" stroke="#8A7458" strokeWidth="2" strokeLinecap="round" />
      <path d="M13 14 L17 28 L9 28 Z" fill={CREAM} />
      <g>
        <ellipse cx="81" cy="55" rx="6.2" ry="7.4" fill="#2E2823" stroke={EDGE} strokeWidth="0.8" />
        <path d="M76.4 53 Q75.6 59 78.6 62.4 M85.6 53 Q86.4 59 83.4 62.4" fill="none" stroke="#FFE6CC" strokeOpacity="0.18" strokeWidth="0.7" />
        <ellipse cx="81" cy="46.4" rx="5.6" ry="5" fill="#2E2823" stroke={EDGE} strokeWidth="0.8" />
        <path d="M76.2 43.2 L76.8 41 L78.4 42.4 M85.8 43.2 L85.2 41 L83.6 42.4" fill="#2E2823" stroke={EDGE} strokeWidth="0.6" />
        <circle cx="78.8" cy="46.2" r="2.1" fill="#120F0D" /><circle cx="83.2" cy="46.2" r="2.1" fill="#120F0D" />
        <circle cx="78.8" cy="46.2" r="1.35" fill={GOLD_HI} /><circle cx="83.2" cy="46.2" r="1.35" fill={GOLD_HI} />
        <circle cx="78.8" cy="46.2" r="0.55" fill="#120F0D" /><circle cx="83.2" cy="46.2" r="0.55" fill="#120F0D" />
        <path d="M80.3 48.1 L81 50 L81.7 48.1 Z" fill={GOLD} />
      </g>
    </>,
  },
};

const EMBERS = [
  { x: 16, ch: "{", d: 4.6, w: 0 }, { x: 84, ch: "}", d: 5.2, w: 1.1 }, { x: 25, ch: ";", d: 4.2, w: 2.3 },
  { x: 76, ch: "/", d: 4.8, w: 3.0 }, { x: 10, ch: "<", d: 5.6, w: 1.7 }, { x: 90, ch: ">", d: 4.4, w: 3.6 },
];

export const Cairn: React.FC<{ mood?: CairnMood; size?: number; outfit?: CairnOutfit; colour?: string;
  armed?: boolean; shut?: boolean }> = ({
  mood = "idle", size = 92, outfit, colour, armed, shut,
}) => {
  const alarm = mood === "alarm";
  const reduced = useReducedMotion();
  const [blink, setBlink] = useState(false);
  const uid = React.useId().replace(/:/g, "");
  const id = (k: string) => `${k}-${uid}`;
  const fine = size >= 110;

  useEffect(() => {
    if (reduced) return;
    let t: number;
    const loop = () => {
      t = window.setTimeout(() => {
        setBlink(true);
        window.setTimeout(() => setBlink(false), 130);
        loop();
      }, 2600 + Math.random() * 3200);
    };
    loop();
    return () => window.clearTimeout(t);
  }, [reduced]);

  const sway = reduced ? {} : {
    animate: { rotate: alarm ? [0, -4, 4, -2, 2, 0] : mood === "cheer" ? [0, -3, 3, 0] : [0, 0.8, 0, -0.8, 0] },
    transition: { duration: alarm ? 0.45 : mood === "cheer" ? 0.7 : 6, repeat: Infinity, ease: "easeInOut" as const },
  };
  const nc = "var(--nc, var(--accent))";
  const tint = { fill: nc } as React.CSSProperties;
  const crest = !outfit || OUTFITS[outfit].crest;
  const eye = shut || blink ? EYE.blink : mood === "cheer" ? EYE.glad : alarm || mood === "strike" ? EYE.narrow : EYE.open;
  const stroked = eye === EYE.blink || eye === EYE.glad;
  const eyes = (glow: boolean) => [1, -1].map((s) => (
    <path key={s} d={eye} transform={s < 0 ? "translate(100 0) scale(-1 1)" : undefined}
      style={stroked ? { fill: "none", stroke: nc } : glow ? { fill: nc, stroke: nc } : { fill: nc }}
      strokeWidth={stroked ? (glow ? 2.6 : 1.5) : glow ? 1.4 : 0} strokeLinecap="round" />
  ));

  return (
    <motion.svg width={size} height={size} viewBox="0 0 100 100"
                className="pn-cairn" aria-hidden="true"
                style={{ transformOrigin: "50px 90px", transformBox: "view-box",
                         ...(colour ? { ["--nc" as string]: colour } : {}),
                         ...(alarm ? { ["--nc" as string]: "#E5484D" } : {}) } as React.CSSProperties} {...sway}>
      <defs>
        <radialGradient id={id("aura")} cx="50%" cy="44%" r="50%">
          <stop offset="0%" style={{ stopColor: nc, stopOpacity: 0.3 }} />
          <stop offset="55%" style={{ stopColor: nc, stopOpacity: 0.08 }} />
          <stop offset="100%" style={{ stopColor: nc, stopOpacity: 0 }} />
        </radialGradient>
        <linearGradient id={id("bronze")} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0%" stopColor="#4A3B2E" />
          <stop offset="38%" stopColor="#241E1E" />
          <stop offset="100%" stopColor="#0E0D11" />
        </linearGradient>
        <linearGradient id={id("crest")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" style={{ stopColor: nc }} />
          <stop offset="100%" style={{ stopColor: nc, stopOpacity: 0.55 }} />
        </linearGradient>
        <filter id={id("bloom")} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="1.7" />
        </filter>
        <clipPath id={id("holes")}><path d={HOLES} /></clipPath>
      </defs>

      <motion.circle cx="50" cy="46" r="46" fill={`url(#${id("aura")})`}
        animate={reduced ? undefined : { opacity: alarm ? [0.7, 1, 0.7] : [0.7, 1, 0.7], scale: [1, 1.03, 1] }}
        transition={{ duration: alarm ? 0.5 : 3.4, repeat: Infinity, ease: "easeInOut" }}
        style={{ transformOrigin: "50px 46px", transformBox: "view-box" }} />
      <ellipse cx="50" cy="92.5" rx="27" ry="3.4" style={{ fill: nc, opacity: 0.16 }} />
      <ellipse cx="50" cy="92.5" rx="17" ry="2" fill="#000" opacity="0.55" />

      {fine && !reduced && EMBERS.map((e, k) => (
        <motion.text key={k} x={e.x} y={88} textAnchor="middle" fontSize="5.4"
          fontFamily="'JetBrains Mono', ui-monospace, monospace" style={tint}
          initial={{ y: 0, opacity: 0 }}
          animate={{ y: [0, -46], opacity: [0, 0.75, 0] }}
          transition={{ duration: e.d, delay: e.w, repeat: Infinity, ease: "linear" }}>
          {e.ch}
        </motion.text>
      ))}

      <path d="M33 60 C28 70 24 80 20 92 Q27 89.5 33 92 Q41 89 50 92 Q59 89 67 92 Q73 89.5 80 92 C76 80 72 70 67 60 Z"
            fill={CLOTH} stroke={EDGE} strokeWidth="0.8" strokeLinejoin="round" />
      <path d="M20 92 Q27 89.5 33 92 Q41 89 50 92 Q59 89 67 92 Q73 89.5 80 92" fill="none" stroke={GOLD} strokeOpacity="0.75" strokeWidth="0.7" />
      <path d="M40.5 61 L59.5 61 L61 80 Q50 84.5 39 80 Z" fill={`url(#${id("bronze")})`} stroke={EDGE} strokeWidth="0.7" />
      <path d="M44 72 Q50 74.6 56 72 M50 74.4 V81" fill="none" stroke="#FFE6CC" strokeOpacity="0.14" strokeWidth="0.7" />
      <path d="M33 60 C38 58.5 42 60 42.5 62 L39.6 84 C35 86.5 30 89 25.5 90.5 C28.5 78 30.5 68 33 60 Z" fill={CLOTH_2} stroke={EDGE} strokeWidth="0.7" />
      <path d="M67 60 C62 58.5 58 60 57.5 62 L60.4 84 C65 86.5 70 89 74.5 90.5 C71.5 78 69.5 68 67 60 Z" fill={CLOTH_2} stroke={EDGE} strokeWidth="0.7" />
      <path d="M42.5 62 L39.6 84 M57.5 62 L60.4 84" fill="none" style={{ stroke: nc }} strokeOpacity="0.6" strokeWidth="0.8" />
      <ellipse cx="34.5" cy="61" rx="7.2" ry="3.6" fill={`url(#${id("bronze")})`} stroke={EDGE} strokeWidth="0.7" />
      <ellipse cx="65.5" cy="61" rx="7.2" ry="3.6" fill={`url(#${id("bronze")})`} stroke={EDGE} strokeWidth="0.7" />
      <circle cx="40.6" cy="63.4" r="1.9" fill={GOLD} /><circle cx="40.6" cy="63.4" r="0.8" fill={GOLD_HI} />

      <motion.g
        animate={reduced ? undefined
          : mood === "point" ? { y: [0, -1.5, 0], rotate: [0, 4, 0] }
          : mood === "cheer" ? { y: [0, -6, 0] }
          : alarm ? { y: [0, -2.5, 0], x: [0, -1.5, 1.5, 0] }
          : { y: [0, -1.2, 0] }}
        transition={{ duration: alarm ? 0.3 : mood === "cheer" ? 0.6 : 3.6, repeat: Infinity, ease: "easeInOut" }}
        style={{ transformOrigin: "50px 48px", transformBox: "view-box" }}
      >
        {crest && (
          <motion.g animate={reduced ? undefined : { rotate: alarm ? [0, -6, 4, 0] : [0, -2.2, 0] }}
            transition={{ duration: alarm ? 0.35 : 2.8, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "50px 15px", transformBox: "view-box" }}>
            <path d="M46 13 C42 4 52 -3 64 -1 C76 1 86 10 87 24 C86.5 30 83.5 35 80 38.5 C80.5 30 77 22 70 18 C64 14.5 58 14 54 13 Z"
                  style={tint} />
            <path d="M46 13 C42 4 52 -3 64 -1 C76 1 86 10 87 24 C86.5 30 83.5 35 80 38.5 C80.5 30 77 22 70 18 C64 14.5 58 14 54 13 Z"
                  fill="#000" opacity="0.38" />
            <path d="M46 13 C43 5 52 -1 63 0.5 C74 2.5 82 10 83.5 22 C80 16 74 12 66 11.5 C59 11 54 12 54 13 Z" fill={`url(#${id("crest")})`} />
            <path d="M49.5 11 C50.5 5 56 2.2 63 2.6 M54.5 11.6 C58 6.6 66 5.2 73 7.6 M60 12.2 C66 9.4 74 10.2 80.4 15.6"
                  fill="none" stroke="#0B0B0C" strokeOpacity="0.32" strokeWidth="0.7" />
            {fine && <path d="M47.6 9.4 C49.4 4 54.6 1.4 60 1.4 M66 3.2 C72 4.6 77 8 80 12.4" fill="none" stroke="#FFE2D2" strokeOpacity="0.45" strokeWidth="0.55" strokeLinecap="round" />}
            <path d="M44.8 16.6 L46 12.4 L54 12.4 L55.2 16.6 Z" fill={GOLD} />
            <path d="M46 12.4 L54 12.4" stroke={GOLD_HI} strokeWidth="0.6" />
          </motion.g>
        )}

        <path d="M45 56 H55 V69.5 Q50 71 45 69.5 Z" fill={HOLE} />
        <path d={HELMET} fill={`url(#${id("bronze")})`} stroke={EDGE} strokeWidth="0.8" strokeLinejoin="round" />
        <path d="M35.5 23 C39.5 19 45.5 17.6 50.5 17.7" fill="none" stroke="#FFEBD6" strokeOpacity="0.42" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M60.5 18 C68.5 21.5 72.8 29 73.4 39" fill="none" style={{ stroke: nc }} strokeOpacity="0.55" strokeWidth="0.9" strokeLinecap="round" />
        <path d="M31.5 48.5 C33 55 36 60 40.5 64.5 M68.5 48.5 C67 55 64 60 59.5 64.5" fill="none" stroke="#FFE6CC" strokeOpacity="0.1" strokeWidth="0.8" />
        <path d="M50 38.5 V56.5" stroke="#FFE6CC" strokeOpacity="0.14" strokeWidth="0.8" />
        <path d={BROW} fill="none" stroke="#140F0C" strokeWidth="4" />
        {fine
          ? <g fill="none" stroke={GOLD} strokeWidth="0.42">{KEY.map((t, k) => <path key={k} d={KEY_TURN} transform={t} />)}</g>
          : <path d={BROW} fill="none" stroke={GOLD} strokeOpacity="0.55" strokeWidth="1.4" />}
        <path d="M28.4 35 C36 29.2 64 29.2 71.6 35 M28.8 39 C36 33.2 64 33.2 71.2 39" fill="none" stroke={GOLD} strokeWidth="0.5" />

        <path d={HOLES} fill={HOLE} />
        <g clipPath={`url(#${id("holes")})`}>
          <g filter={`url(#${id("bloom")})`} opacity={blink ? 0.35 : 0.9}>{eyes(true)}</g>
          {eyes(false)}
          {!stroked && [1, -1].map((s) => (
            <path key={s} d={CORE} fill="#FFF3EA" opacity="0.85" transform={s < 0 ? "translate(100 0) scale(-1 1)" : undefined} />
          ))}
        </g>
        <g filter={`url(#${id("bloom")})`} opacity={blink ? 0.15 : 0.5}>
          <ellipse cx="39.6" cy="43.8" rx="6.5" ry="2.4" style={tint} />
          <ellipse cx="60.4" cy="43.8" rx="6.5" ry="2.4" style={tint} />
        </g>
        {outfit && OUTFITS[outfit].hat(colour ?? "var(--accent)")}
      </motion.g>
      {outfit && OUTFITS[outfit].wear(colour ?? "var(--accent)")}

      {armed && (
        <>
          <motion.g animate={reduced ? undefined : alarm ? { x: [0, 4, 0], rotate: [0, -8, 0] } : { y: [0, -1, 0] }}
            transition={{ duration: alarm ? 0.35 : 3, repeat: alarm ? 0 : Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "20px 72px", transformBox: "view-box" }}>
            <circle cx="19" cy="72" r="13.5" fill={`url(#${id("bronze")})`} stroke={GOLD} strokeWidth="1.4" />
            <circle cx="19" cy="72" r="10" fill="none" style={{ stroke: nc }} strokeOpacity="0.55" strokeWidth="0.8" />
            <path d="M14.6 76.5 L19 66 L23.4 76.5" fill="none" style={{ stroke: nc }} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
            <path d="M10 64 C13 61 17 59.6 21 59.8" fill="none" stroke="#FFEBD6" strokeOpacity="0.35" strokeWidth="1" strokeLinecap="round" />
          </motion.g>
          <motion.g key={mood === "strike" ? "strike" : "rest"}
            initial={{ rotate: 16 }}
            animate={reduced ? { rotate: 16 } : mood === "strike" ? { rotate: [16, -40, 105, 16] } : { rotate: [16, 12, 16] }}
            transition={mood === "strike" ? { duration: 0.55, times: [0, 0.3, 0.6, 1], ease: "easeOut" } : { duration: 3, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "84px 72px", transformBox: "view-box" }}>
            <path d="M84 18 C86.4 27 86.4 47 85.3 64 L82.7 64 C81.6 47 81.6 27 84 18 Z" fill={CREAM} />
            <path d="M84 21 V63" stroke="rgba(0,0,0,0.28)" strokeWidth="0.5" />
            <rect x="77" y="63.4" width="14" height="2.6" rx="1.2" fill={GOLD} />
            <rect x="82.8" y="66" width="2.4" height="8" rx="0.8" fill="#2A2730" />
            <circle cx="84" cy="75.4" r="1.8" fill={GOLD} />
          </motion.g>
        </>
      )}
    </motion.svg>
  );
};
