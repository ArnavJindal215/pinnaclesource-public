import React, { useId } from "react";

const COLS = [12, 23, 34, 45];

const TEMPLE = [
  "M6 23 L32 8 L58 23 Z",
  "M30.6 8.8 L32 4.6 L33.4 8.8 Z",
  "M7 23 H57 V29 H7 Z",
  ...COLS.map((x) => `M${x - 1} 29 H${x + 8} V31.4 H${x - 1} Z M${x} 31.4 H${x + 7} V49 H${x} Z`),
  "M8 49 H56 V51.6 H8 Z M5 51.6 H59 V54.2 H5 Z M2 54.2 H62 V57 H2 Z",
].join(" ");

const CARVING = [
  "M13 21.2 L32 11.6 L51 21.2 Z",
  "M7 26 H57",
  ...Array.from({ length: 12 }, (_, i) => `M${10 + i * 4} 26.7 V28.3`),
  ...COLS.map((x) => `M${x + 2.3} 32.4 V48.2 M${x + 4.7} 32.4 V48.2`),
  "M8 51.6 H56 M5 54.2 H59",
].join(" ");

const ROCK = "M1 57 L12 37 L16 40 L24 22 L29 28 L35 11 L41 24 L46 20 L54 36 L57 34 L63 57 Z";
const CRACKS = "M24 22 L22.5 30 M35 11 L33.4 19 L36 25.5 M46 20 L45 27.5 M12 37 L14 44 M54 36 L52.5 43";
const MAW = "M21 57 C21 47 25.5 41 32 41 C38.5 41 43 47 43 57 Z";
const FANGS = "M25.6 43.6 L27.2 47.6 L28.6 42.4 Z M30.5 41.3 L32 46.4 L33.5 41.3 Z M35.4 42.4 L36.8 47.6 L38.4 43.6 Z";
const FLAMES = [
  { d: "M26.5 57 C24.5 56 25 53 26.5 51.5 C26.8 53.5 28.8 54 28.4 52.2 C30 54.5 29.5 56.5 26.5 57 Z", at: "0.35s" },
  { d: "M37.5 57 C39.5 56 39 53 37.5 51.5 C37.2 53.5 35.2 54 35.6 52.2 C34 54.5 34.5 56.5 37.5 57 Z", at: "0.7s" },
  { d: "M32 57 C27 55 28 50 30.5 47 C30.5 50 33 50.5 32.5 46 C36 49 37.5 54 32 57 Z", at: "0s" },
];
const EMBERS = [
  { x: 30, y: 47, dx: "-5px", at: "0s" },
  { x: 34, y: 48, dx: "4px", at: "0.7s" },
  { x: 28, y: 50, dx: "-2px", at: "1.4s" },
  { x: 36, y: 46, dx: "6px", at: "2s" },
];

export const Waymark: React.FC<{ kind: "trial" | "boss"; open: boolean; size: number; tone?: string }> = ({ kind, open, size, tone }) => {
  const id = useId().replace(/:/g, "");
  const u = (k: string) => `url(#${id}${k})`;

  if (kind === "trial") {
    return (
      <svg className="pn-wm" data-kind="trial" data-open={open || undefined} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FBE3A6" />
            <stop offset="0.45" stopColor="#E0AE52" />
            <stop offset="1" stopColor="#8C6426" />
          </linearGradient>
          <radialGradient id={`${id}h`} cx="32" cy="38" r="32" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#F0C878" stopOpacity="0.42" />
            <stop offset="1" stopColor="#F0C878" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${id}c`} cx="32" cy="46" r="24" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#FFF4D6" />
            <stop offset="0.5" stopColor="#F0C878" stopOpacity="0.6" />
            <stop offset="1" stopColor="#F0C878" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.75" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <clipPath id={`${id}k`}><path d={TEMPLE} /></clipPath>
        </defs>
        {open && <circle className="pn-wm-halo" cx="32" cy="38" r="32" fill={u("h")} />}
        <rect className={open ? "pn-wm-cella" : undefined} x="10" y="29" width="44" height="20" fill={open ? u("c") : "#09090A"} />
        <path d={TEMPLE} fill={open ? u("g") : "#151517"} stroke={open ? "none" : "rgba(255,255,255,0.16)"} strokeWidth="0.8" strokeLinejoin="round" />
        <path d={CARVING} fill="none" stroke={open ? "rgba(70,42,10,0.55)" : "rgba(255,255,255,0.06)"} strokeWidth="0.7" strokeLinecap="round" />
        {open && (
          <g clipPath={u("k")}>
            <g transform="rotate(18 32 32)">
              <rect className="pn-wm-sheen" x="-24" y="-10" width="16" height="84" fill={u("s")} />
            </g>
          </g>
        )}
      </svg>
    );
  }

  const c = tone ?? "#E2703F";
  return (
    <svg className="pn-wm" data-kind="boss" data-open={open || undefined} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2A2A2E" />
          <stop offset="1" stopColor="#0C0C0E" />
        </linearGradient>
        <radialGradient id={`${id}h`} cx="32" cy="52" r="30" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={c} stopOpacity="0.7" />
          <stop offset="0.5" stopColor={c} stopOpacity="0.2" />
          <stop offset="1" stopColor={c} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}m`} cx="32" cy="56" r="17" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFF0D8" />
          <stop offset="0.35" stopColor={c} />
          <stop offset="1" stopColor="#120806" />
        </radialGradient>
        <clipPath id={`${id}k`}><path d={ROCK} /></clipPath>
      </defs>
      {open && <circle className="pn-wm-halo" cx="32" cy="50" r="30" fill={u("h")} />}
      <path d={ROCK} fill={u("r")} stroke={open ? c : "rgba(255,255,255,0.16)"} strokeOpacity={open ? 0.6 : 1} strokeWidth="0.9" strokeLinejoin="round" />
      {open && <rect className="pn-wm-wash" x="0" y="0" width="64" height="64" fill={u("h")} clipPath={u("k")} />}
      <path d={CRACKS} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="0.7" strokeLinecap="round" />
      <path d={MAW} fill={open ? u("m") : "#050506"} stroke={open ? "none" : "rgba(255,255,255,0.1)"} strokeWidth="0.7" />
      {open && FLAMES.map((f) => (
        <path key={f.d} className="pn-wm-flame" d={f.d} fill={f.at === "0s" ? "#FFE9C4" : c} style={{ ["--d" as string]: f.at }} />
      ))}
      <path d={FANGS} fill="#161618" />
      {open && EMBERS.map((e) => (
        <circle key={e.at} className="pn-wm-ember" cx={e.x} cy={e.y} r="0.9" fill={c}
                style={{ ["--d" as string]: e.at, ["--x" as string]: e.dx }} />
      ))}
    </svg>
  );
};
