import React, { useEffect, useRef, useState } from "react";
import { AsciiMountain } from "../ascent/AsciiMountain";
import { Mountain } from "./record";
import { Camp } from "./types";
import { useReducedMotion } from "./visuals";

export const CodeMountain: React.FC<{
  camps: Camp[]; altitude: number; summitAltitude: number; challengesCompleted: number;
  foot?: string; below?: string;
}> = ({ camps, altitude, summitAltitude, challengesCompleted, foot, below = "Below the Foothills" }) => {
  const reduced = useReducedMotion();
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<AsciiMountain | null>(null);
  const [gl, setGl] = useState<"wait" | "on" | "off">("wait");
  const top = Math.max(1, summitAltitude || Math.max(1, ...camps.map((c) => c.altitude)));
  const frac = Math.min(1, Math.max(0, altitude / top));

  useEffect(() => {
    if (!AsciiMountain.supported()) { setGl("off"); return; }
    let alive = true;
    let raf = 0;
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    const ready = fonts?.load ? fonts.load('500 16px "JetBrains Mono"').catch(() => []) : Promise.resolve([]);
    ready.then(() => {
      if (!alive || !canvas.current) return;
      try {
        const eng = new AsciiMountain(canvas.current, !!reduced, {}, camps.map((c) => c.altitude / top));
        eng.setClimb(0);
        eng.setBuild(reduced ? frac : 0);
        engine.current = eng;
        setGl("on");
        if (!reduced) {
          const t0 = performance.now();
          const grow = (now: number) => {
            const k = Math.min(1, (now - t0) / 1800);
            eng.setBuild(frac * (1 - Math.pow(1 - k, 3)));
            if (k < 1) raf = requestAnimationFrame(grow);
          };
          raf = requestAnimationFrame(grow);
        }
      } catch {
        setGl("off");
      }
    });
    return () => { alive = false; cancelAnimationFrame(raf); engine.current?.dispose(); engine.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, frac, top]);

  if (gl === "off") {
    return <Mountain camps={camps} altitude={altitude} summitAltitude={summitAltitude} challengesCompleted={challengesCompleted} />;
  }

  const here = [...camps].reverse().find((c) => altitude >= c.altitude);

  return (
    <div className="pn-cmtn">
      <canvas ref={canvas} className="pn-cmtn-gl" aria-hidden="true"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          engine.current?.setPointer({ x: e.clientX - r.left, y: e.clientY - r.top });
        }}
        onPointerLeave={() => engine.current?.setPointer(null)}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          engine.current?.pulse(e.clientX - r.left, e.clientY - r.top);
        }} />

      <div className="pn-cmtn-read">
        <p className="pn-mono">Altitude</p>
        <p className="pn-cmtn-alt">{altitude.toLocaleString()}<small> m</small></p>
        <p className="pn-cmtn-camp">{here?.name ?? below}</p>
      </div>

      <div className="pn-cmtn-ruler" role="img" aria-label={`You are at ${altitude} metres of ${top}`}>
        {camps.map((c) => (
          <div key={c.slug} className="pn-cmtn-tick" data-reached={altitude >= c.altitude || undefined}
               data-you={Math.abs(c.altitude / top - frac) < 0.07 || undefined}
               style={{ bottom: `${(c.altitude / top) * 100}%` }}>
            <span className="pn-cmtn-tick-l">{c.name}</span>
            <span className="pn-mono pn-cmtn-tick-m">{c.altitude}m</span>
          </div>
        ))}
        <div className="pn-cmtn-fill" style={{ height: `${frac * 100}%` }} />
        <div className="pn-cmtn-you" style={{ bottom: `${frac * 100}%` }}><span>You</span></div>
      </div>

      <p className="pn-mono pn-cmtn-foot">
        {foot ?? <>{challengesCompleted} questions passed</>}
      </p>
    </div>
  );
};
