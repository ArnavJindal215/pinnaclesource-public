import React, { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { FIGURES, FigureId, FigureLook, FigurePose, figureLoaded, loadFigure, paintFigure } from "./arenas/figures";

const PAD = 10;

export const Figure: React.FC<{
  id: FigureId;
  look: FigureLook;
  pose?: FigurePose;
  height: number;
  build?: number | null;
  buildFor?: number;
  fps?: number;
  className?: string;
}> = ({ id, look, pose = "idle", height, build = null, buildFor = 0.7, fps = 20, className }) => {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef({ pose, look });
  live.current = { pose, look };
  const born = useRef<number | null>(null);
  if (born.current === null) born.current = build === null || reduced ? -Infinity : performance.now() + build * 1000;
  const width = Math.round(height * FIGURES[id].aspect);
  const lookKey = `${look.tone}|${look.colour ?? ""}|${look.glow ?? ""}`;

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = width + PAD * 2, H = height + PAD;
    const t0 = performance.now();
    let raf = 0, last = -1e9, seen = true, alive = true, sized = false;
    const paint = (now: number) => {
      if (!sized) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); sized = true; }
      const at = born.current ?? -Infinity;
      const b = at === -Infinity ? 1 : Math.max(0, Math.min(1, (now - at) / (buildFor * 1000)));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (b <= 0) return;
      ctx.translate(PAD, PAD / 2);
      paintFigure(ctx, id, width, height, live.current.look, live.current.pose, reduced ? 4 : (now - t0) / 1000, { build: b });
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!seen || document.hidden || now - last < 1000 / fps) return;
      last = now;
      paint(now);
    };
    const start = () => {
      if (!alive) return;
      paint(performance.now());
      if (!reduced) raf = requestAnimationFrame(frame);
    };
    if (figureLoaded(id)) start(); else void loadFigure(id).then(start);
    const io = typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver((es) => { seen = es.some((e) => e.isIntersecting); }, { rootMargin: "80px" })
      : null;
    io?.observe(cv);
    return () => { alive = false; cancelAnimationFrame(raf); io?.disconnect(); };
  }, [id, width, height, buildFor, fps, reduced, lookKey]);

  useEffect(() => {
    if (!reduced) return;
    const cv = ref.current, ctx = cv?.getContext("2d");
    if (!cv || !ctx || !cv.width) return;
    const dpr = cv.width / (width + PAD * 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width + PAD * 2, height + PAD);
    ctx.translate(PAD, PAD / 2);
    paintFigure(ctx, id, width, height, look, pose, 4);
  }, [reduced, pose, id, width, height, look]);

  return (
    <canvas ref={ref} className={className} aria-hidden="true"
      style={{ width: width + PAD * 2, height: height + PAD, display: "block", marginBottom: -PAD / 2 }} />
  );
};
