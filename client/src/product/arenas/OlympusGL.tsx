import React, { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { AsciiMountain, MountainOptions, MountainShot, V3 } from "../../ascent/AsciiMountain";

export interface OlympusHandle {
  summit: () => { x: number; y: number } | null;
  pick: (x: number, y: number) => V3 | null;
  project: (p: V3) => { x: number; y: number } | null;
  setAccent: (rgb: [number, number, number]) => void;
  pulse: (x: number, y: number) => void;
}

export const OlympusGL: React.FC<{
  shot: (w: number, h: number) => MountainShot;
  opts?: Omit<MountainOptions, "shot">;
  handle?: React.MutableRefObject<OlympusHandle | null>;
  className?: string;
  lens?: boolean;
}> = ({ shot, opts, handle, className, lens }) => {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLCanvasElement>(null);
  const shotRef = useRef(shot);
  shotRef.current = shot;
  const key = JSON.stringify(opts ?? {});

  useEffect(() => {
    const cv = ref.current;
    if (!cv || !AsciiMountain.supported()) return;
    let eng: AsciiMountain | null = null, alive = true, raf = 0;
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    const ready = fonts?.load ? fonts.load('500 16px "JetBrains Mono"').catch(() => []) : Promise.resolve([]);
    ready.then(() => {
      if (!alive || !cv.isConnected) return;
      try {
        const r = cv.getBoundingClientRect();
        const e = new AsciiMountain(cv, !!reduced, {}, undefined,
          { safe: false, ...(JSON.parse(key) as MountainOptions), shot: shotRef.current(r.width, r.height) });
        eng = e;
        e.setClimb(0);
        e.setBuild(reduced ? 1 : 0);
        if (handle) handle.current = {
          summit: () => e.summit(), pick: (x, y) => e.pick(x, y), project: (p) => e.project(p),
          setAccent: (rgb) => e.setAccent(rgb), pulse: (x, y) => e.pulse(x, y),
        };
        if (!reduced) {
          const t0 = performance.now();
          const grow = (now: number) => {
            const k = Math.min(1, (now - t0) / 1700);
            e.setBuild(1 - Math.pow(1 - k, 3));
            if (k < 1) raf = requestAnimationFrame(grow);
          };
          raf = requestAnimationFrame(grow);
        }
      } catch {
        eng = null;
      }
    });
    const ro = new ResizeObserver(() => {
      if (!eng) return;
      const r = cv.getBoundingClientRect();
      eng.setShot(shotRef.current(r.width, r.height));
    });
    ro.observe(cv);
    const move = (ev: PointerEvent) => {
      if (!eng || ev.pointerType !== "mouse") return;
      const r = cv.getBoundingClientRect();
      eng.setPointer({ x: ev.clientX - r.left, y: ev.clientY - r.top });
    };
    const leave = () => eng?.setPointer(null);
    if (lens) {
      window.addEventListener("pointermove", move);
      document.documentElement.addEventListener("pointerleave", leave);
    }
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      eng?.dispose();
      if (handle) handle.current = null;
    };
  }, [reduced, key, handle, lens]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
};
