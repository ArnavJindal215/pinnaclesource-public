import React, { useEffect, useRef, useState } from "react";
import { AsciiMountain, MountainShot } from "../ascent/AsciiMountain";
import { Mountain } from "./record";
import { Camp } from "./types";
import { useReducedMotion } from "./visuals";

const shotFor = (el: HTMLElement, still: boolean): MountainShot => {
  const r = el.getBoundingClientRect();
  const k = still ? 0 : Math.min(1, Math.max(0, window.scrollY / Math.max(1, r.bottom + window.scrollY)));
  const wide = r.width / Math.max(1, r.height) > 1.25;
  const s: MountainShot = wide
    ? { dist: 6.2, height: 0.7, look: 1.6, az: 1.2, at: [0.4, 0.24] }
    : { dist: 7.2, height: 0.75, look: 1.65, az: 1.2, at: [0.4, 0.34] };
  return { ...s, az: (s.az ?? 0) + k * 0.6, height: s.height + k * 0.45 };
};

export const CodeMountain: React.FC<{
  camps: Camp[]; altitude: number; summitAltitude: number; challengesCompleted: number;
  below?: string;
}> = ({ camps, altitude, summitAltitude, challengesCompleted, below = "Below the Foothills" }) => {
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
    let ro: ResizeObserver | null = null;
    let tick = 0;
    let onScroll: (() => void) | null = null;
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    const ready = fonts?.load ? fonts.load('500 16px "JetBrains Mono"').catch(() => []) : Promise.resolve([]);
    ready.then(() => {
      const cv = canvas.current;
      if (!alive || !cv) return;
      try {
        const eng = new AsciiMountain(cv, !!reduced, {}, camps.map((c) => c.altitude / top),
          { safe: false, storm: false, cloud: 0.55, dim: 0.92, shot: shotFor(cv, !!reduced) });
        eng.setClimb(0);
        eng.setBuild(reduced ? frac : 0);
        engine.current = eng;
        setGl("on");
        ro = new ResizeObserver(() => eng.setShot(shotFor(cv, !!reduced)));
        ro.observe(cv);
        if (!reduced) {
          onScroll = () => {
            if (tick) return;
            tick = requestAnimationFrame(() => { tick = 0; eng.setShot(shotFor(cv, false)); });
          };
          window.addEventListener("scroll", onScroll, { passive: true });
        }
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
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(tick);
      if (onScroll) window.removeEventListener("scroll", onScroll);
      ro?.disconnect();
      engine.current?.dispose();
      engine.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, frac, top]);

  if (gl === "off") {
    return <Mountain camps={camps} altitude={altitude} summitAltitude={summitAltitude} challengesCompleted={challengesCompleted} />;
  }

  const at = camps.reduce((k, c, i) => (altitude >= c.altitude ? i : k), -1);
  const here = at >= 0 ? camps[at] : null;
  const next = camps[at + 1];
  const seg = next ? Math.min(1, Math.max(0, (altitude - (here?.altitude ?? 0)) / Math.max(1, next.altitude - (here?.altitude ?? 0)))) : 0;

  return (
    <div className="pn-cmtn">
      <canvas ref={canvas} className="pn-cmtn-gl" aria-hidden="true"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          engine.current?.setPointer({ x: e.clientX - r.left, y: e.clientY - r.top });
        }}
        onPointerLeave={() => engine.current?.setPointer(null)} />

      <div className="pn-cmtn-read">
        <p className="pn-cmtn-k">Altitude</p>
        <p className="pn-cmtn-alt">{altitude.toLocaleString()}<small>m</small></p>
        <p className="pn-cmtn-camp">{here?.name ?? below}</p>
      </div>

      <div className="pn-cmtn-camps">
        <p className="pn-cmtn-k">Camps <span>{at + 1}/{camps.length}</span></p>
        <ol aria-label={`${at + 1} of ${camps.length} camps reached`}>
          {camps.map((c, i) => ({ c, i })).reverse().map(({ c, i }) => (
            <li key={c.slug} data-reached={i <= at || undefined} data-you={i === at || undefined}
                style={{ "--f": i < at ? 1 : i === at ? seg : 0, "--j": i } as React.CSSProperties}>
              <i className="pn-cmtn-dot" />
              <span className="pn-cmtn-name">{c.name}</span>
              <span className="pn-cmtn-m">{c.altitude.toLocaleString()} m</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
};
