import React, { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";

const POOL = "abcdefghijklmnopqrstuvwxyz_()[]{}:=+-*/<>#.,'\"0123456789";
const FONT = "500 12px 'JetBrains Mono', ui-monospace, monospace";

const rgb = (c: string) => {
  const n = parseInt(c.replace("#", "").slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v * 0.6 + 242 * 0.4);
};

export const Walls: React.FC<{ colour: string; band?: number; className?: string }> = ({ colour, band = 0.2, className }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const tint = useRef(colour);
  tint.current = colour;
  const reduced = useReducedMotion();

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    let raf = 0, alive = true, last = 0, w = 0, h = 0, cols = 0, rows = 0;
    let grid: string[] = [], seed: number[] = [];
    let cur = rgb(tint.current);
    const CW = 7.4, CH = 16;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = () => {
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      cols = Math.ceil(w / CW); rows = Math.ceil(h / CH) + 2;
      grid = Array.from({ length: cols * rows }, () => POOL[Math.floor(Math.random() * POOL.length)]);
      seed = Array.from({ length: cols * rows }, () => Math.random());
    };
    const paint = (t: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.font = FONT;
      ctx.textBaseline = "top";
      const want = rgb(tint.current);
      cur = cur.map((v, k) => v + (want[k] - v) * 0.12);
      const [r, g, b] = cur.map(Math.round);
      const shift = reduced ? 0 : (t / 1000) * 7;
      const off = shift % CH, step = Math.floor(shift / CH);
      const edge = Math.max(90, w * band);
      for (let c = 0; c < cols; c++) {
        const x = c * CW;
        const d = Math.min(x, w - x);
        if (d > edge) continue;
        const near = 1 - d / edge;
        for (let k = 0; k < rows; k++) {
          const i = c * rows + ((k + step) % rows);
          const a = near * near * (0.03 + seed[i] * 0.22);
          if (a < 0.015) continue;
          const y = k * CH - off;
          const fall = Math.min(1, Math.max(0.12, Math.pow(y / h, 1.4) + 0.08));
          ctx.fillStyle = `rgba(${r},${g},${b},${(a * fall).toFixed(3)})`;
          ctx.fillText(grid[i], x, y);
        }
      }
    };
    const loop = (t: number) => {
      if (!alive) return;
      if (t - last > 80) { paint(t); last = t; }
      raf = requestAnimationFrame(loop);
    };
    size();
    const ro = new ResizeObserver(() => { size(); paint(performance.now()); });
    ro.observe(cv);
    if (reduced) paint(0); else raf = requestAnimationFrame(loop);
    return () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); };
  }, [reduced, band]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
};
