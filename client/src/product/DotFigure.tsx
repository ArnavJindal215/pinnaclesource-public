import React, { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { FIGURES, FigureId, loadFigure } from "./arenas/figures";

export type Tone = "gold" | "shadow" | "mono" | "accent";
type Field = { hx: Float32Array; hy: Float32Array; r: Float32Array; b: Uint8Array; n: number };

const BUCKETS = 7;
const GOLD: [number, number, number][] = [
  [92, 62, 28], [128, 90, 42], [168, 124, 60], [200, 156, 84], [224, 186, 116], [240, 212, 152], [255, 238, 200],
];
const GOLD_A = [0.5, 0.62, 0.72, 0.82, 0.9, 0.96, 1];
const MONO: [number, number, number][] = [
  [58, 57, 55], [78, 76, 73], [100, 98, 94], [124, 121, 116], [150, 147, 141], [178, 175, 168], [208, 205, 198],
];
const SHADOW: [number, number, number][] = [
  [34, 33, 31], [40, 38, 36], [46, 44, 41], [52, 50, 47], [58, 56, 52], [64, 62, 58], [72, 69, 64],
];
const cache = new Map<string, Field>();
type RGB = [number, number, number];
const rgbOf = (c: string): RGB => {
  const n = parseInt(c.replace("#", "").slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const lerp = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((k) => Math.round(a[k] + (b[k] - a[k]) * t)) as RGB;
const ramp = (colour: string, glow: string): RGB[] => {
  const c = rgbOf(colour), g = lerp(rgbOf(glow), [255, 255, 255], 0.35), d = lerp([10, 10, 12], c, 0.32);
  return Array.from({ length: BUCKETS }, (_, k) => (k <= 3 ? lerp(d, c, k / 3) : lerp(c, g, (k - 3) / 3)));
};
type Src = { w: number; h: number; lum: Float32Array; a: Float32Array };
const tuned = new Map<string, Src>();

const blur = (src: Float32Array, w: number, h: number, r: number) => {
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    let acc = 0;
    for (let x = -r; x <= r; x++) acc += src[y * w + Math.max(0, Math.min(w - 1, x))];
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = acc / (2 * r + 1);
      acc += src[y * w + Math.min(w - 1, x + r + 1)] - src[y * w + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++) acc += tmp[Math.max(0, Math.min(h - 1, y)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / (2 * r + 1);
      acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
};

const tune = (id: FigureId, src: Src): Src => {
  const have = tuned.get(id);
  if (have) return have;
  const { w, h, lum, a } = src;
  const n = w * h;
  const vals: number[] = [];
  for (let i = 0; i < n; i++) if (a[i] > 0.5) vals.push(lum[i]);
  vals.sort((x, y) => x - y);
  const lo = vals[Math.floor(vals.length * 0.04)] ?? 0, hi = vals[Math.floor(vals.length * 0.985)] ?? 1;
  const norm = new Float32Array(n);
  for (let i = 0; i < n; i++) norm[i] = Math.max(0, Math.min(1, (lum[i] - lo) / Math.max(0.05, hi - lo)));
  const soft = blur(norm, w, h, 5);
  const shape = blur(a, w, h, 1);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const detail = norm[i] + 1.35 * (norm[i] - soft[i]);
    const rim = Math.max(0, a[i] - shape[i]) * 1.4;
    out[i] = Math.max(0, Math.min(1, detail * 0.92 + 0.04 + rim));
  }
  const t = { w, h, lum: out, a };
  tuned.set(id, t);
  return t;
};
const rand = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const sample = (src: Src, arr: Float32Array, x: number, y: number) => {
  const fx = Math.max(0, Math.min(src.w - 1.001, x)), fy = Math.max(0, Math.min(src.h - 1.001, y));
  const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  const i = y0 * src.w + x0;
  const a = arr[i] * (1 - tx) + arr[i + 1] * tx;
  const b = arr[i + src.w] * (1 - tx) + arr[i + src.w + 1] * tx;
  return a * (1 - ty) + b * ty;
};

const build = (id: FigureId, W: number, H: number, tone: Tone, raw: Src): Field => {
  const key = `${id}|${W}|${H}|${tone === "shadow" ? "s" : "g"}`;
  const have = cache.get(key);
  if (have) return have;
  const src = tune(id, raw);
  const cell = H > 220 ? Math.max(1.25, H / 250) : H > 120 ? 1.05 : 0.82;
  const next = rand(H * 977 + id.length * 131 + (tone === "shadow" ? 3 : 7));
  const hx: number[] = [], hy: number[] = [], r: number[] = [], b: number[] = [];
  const sx = src.w / W, sy = src.h / H;
  const dotR = Math.max(0.38, Math.min(H > 220 ? cell * 0.64 : 0.78, H / 360));
  for (let y = 0; y < H; y += cell) {
    for (let x = 0; x < W; x += cell) {
      const px = x + next() * cell, py = y + next() * cell;
      const a = sample(src, src.a, px * sx, py * sy);
      if (a < 0.45) continue;
      const l = sample(src, src.lum, px * sx, py * sy);
      const p = tone !== "shadow" ? 0.035 + 0.965 * Math.pow(l, 2.1) : 0.5 + 0.2 * l;
      if (next() > p) continue;
      hx.push(px); hy.push(py);
      const lv = tone !== "shadow" ? Math.pow(l, 0.9) : 0.2 + 0.5 * l;
      r.push(dotR * (0.5 + 0.75 * lv) * (0.85 + next() * 0.3));
      b.push(Math.min(BUCKETS - 1, Math.floor(lv * BUCKETS)));
    }
  }
  const f: Field = { hx: Float32Array.from(hx), hy: Float32Array.from(hy), r: Float32Array.from(r), b: Uint8Array.from(b), n: hx.length };
  cache.set(key, f);
  return f;
};

export const DotFigure: React.FC<{
  id: FigureId;
  height: number;
  tone?: Tone;
  lit?: boolean;
  build?: number | null;
  pad?: number;
  className?: string;
  host?: React.RefObject<HTMLElement | null>;
  colour?: string;
  glow?: string;
  flip?: boolean;
  eyes?: boolean;
  fade?: number;
  hit?: number;
}> = ({ id, height, tone = "gold", lit = false, build: buildAt = null, pad = 26, className, host,
       colour = "#E2703F", glow = "#FFB15C", flip = false, eyes = true, fade = 0, hit = 0 }) => {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLCanvasElement>(null);
  const litRef = useRef(lit);
  const kick = useRef<() => void>(() => {});
  const fadeRef = useRef(fade);
  const fadeTo = useRef<(v: number) => void>(() => {});
  const strike = useRef<() => void>(() => {});
  const lastHit = useRef(hit);
  const W = Math.round(height * FIGURES[id].aspect);
  const H = height;

  useEffect(() => {
    litRef.current = lit;
    kick.current();
  }, [lit]);
  useEffect(() => {
    fadeRef.current = fade;
    fadeTo.current(fade);
  }, [fade]);
  useEffect(() => {
    if (hit === lastHit.current) return;
    lastHit.current = hit;
    strike.current();
  }, [hit]);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const CW = W + pad * 2, CH = H + pad * 2;
    cv.width = Math.round(CW * dpr); cv.height = Math.round(CH * dpr);
    let alive = true, raf = 0, f: Field | null = null;
    let x = new Float32Array(0), y = new Float32Array(0), vx = new Float32Array(0), vy = new Float32Array(0), at = new Float32Array(0), kp = new Float32Array(0), die = new Float32Array(0);
    let gone = fadeRef.current;
    const DIE = 1300;
    const ptr = { x: -1e4, y: -1e4, in: false, burst: 0, big: 1 };
    const born = performance.now() + (buildAt ?? 0) * 1000;
    const assemble = !reduced && buildAt !== null;
    let running = false;
    const accent = ramp(colour, glow);
    const seeing = tone === "accent" && eyes ? FIGURES[id].eyes ?? [] : [];

    const draw = (now: number) => {
      if (!f) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, CW, CH);
      const pal = tone === "gold" ? GOLD : tone === "mono" ? MONO : tone === "accent" ? accent : SHADOW;
      const boost = litRef.current ? 1 : 0;
      const sweep = litRef.current && !reduced ? ((now / 2600) % 1.6) - 0.3 : -9;
      for (let k = 0; k < BUCKETS; k++) {
        const kk = Math.min(BUCKETS - 1, k + boost);
        const [cr, cg, cb] = pal[kk];
        const alpha = tone === "shadow" ? 0.9 : GOLD_A[kk];
        ctx.fillStyle = `rgba(${cr},${cg},${cb},${alpha})`;
        ctx.beginPath();
        for (let i = 0; i < f.n; i++) {
          if (f.b[i] !== k || now < at[i] || kp[i] < gone) continue;
          const px = x[i], py = y[i];
          const band = sweep > -1 ? Math.abs((f.hx[i] / W) * 0.45 + (f.hy[i] / H) - sweep * 1.45) : 9;
          if (band < 0.06) continue;
          const rr = f.r[i];
          ctx.moveTo(px + rr, py);
          ctx.arc(px, py, rr, 0, 6.2832);
        }
        ctx.fill();
      }
      if (sweep > -1) {
        ctx.fillStyle = tone === "accent" ? `rgba(${accent[BUCKETS - 1].join(",")},0.98)` : "rgba(255,244,214,0.95)";
        ctx.beginPath();
        for (let i = 0; i < f.n; i++) {
          if (now < at[i] || kp[i] < gone) continue;
          const band = Math.abs((f.hx[i] / W) * 0.45 + (f.hy[i] / H) - sweep * 1.45);
          if (band >= 0.06) continue;
          const rr = f.r[i] * 1.08;
          ctx.moveTo(x[i] + rr, y[i]);
          ctx.arc(x[i], y[i], rr, 0, 6.2832);
        }
        ctx.fill();
      }
      if (gone > 0) {
        const [er, eg, eb] = tone === "accent" ? accent[BUCKETS - 1] : pal[BUCKETS - 1];
        for (let s = 0; s < 4; s++) {
          ctx.fillStyle = `rgba(${er},${eg},${eb},${(0.85 * (1 - (s + 0.5) / 4)).toFixed(3)})`;
          ctx.beginPath();
          for (let i = 0; i < f.n; i++) {
            if (kp[i] >= gone || !die[i]) continue;
            const age = Math.max(0, (now - die[i]) / DIE);
            if (age < s / 4 || age >= (s + 1) / 4) continue;
            const rr = f.r[i] * (1 - age * 0.5);
            ctx.moveTo(x[i] + rr, y[i]);
            ctx.arc(x[i], y[i], rr, 0, 6.2832);
          }
          ctx.fill();
        }
      }
      if (seeing.length && now >= born + (assemble ? 900 : 0)) {
        ctx.save();
        ctx.shadowColor = glow;
        ctx.shadowBlur = Math.max(4, H * 0.03);
        ctx.fillStyle = `rgba(${lerp(rgbOf(glow), [255, 255, 255], 0.55).join(",")},0.95)`;
        ctx.beginPath();
        for (const [ex, ey, er] of seeing) {
          const r = Math.max(1, (er ?? 0.012) * W * 0.8);
          ctx.moveTo(pad + ex * W + r, pad + ey * H);
          ctx.arc(pad + ex * W, pad + ey * H, r, 0, 6.2832);
        }
        ctx.fill();
        ctx.restore();
      }
    };

    const step = (now: number) => {
      if (!f) return false;
      const R = Math.max(22, H * 0.16);
      let moving = false;
      const burst = ptr.burst > 0 ? ptr.burst : 0;
      for (let i = 0; i < f.n; i++) {
        if (kp[i] < gone) {
          if (!die[i]) continue;
          if (now - die[i] >= DIE) { die[i] = 0; continue; }
          moving = true;
          if (now < die[i]) continue;
          vy[i] = vy[i] * 0.97 - 0.045;
          vx[i] = vx[i] * 0.97 + Math.sin(now / 300 + i) * 0.02;
          x[i] += vx[i]; y[i] += vy[i];
          continue;
        }
        if (now < at[i]) { moving = true; continue; }
        const hx = f.hx[i] + pad, hy = f.hy[i] + pad;
        let ax = (hx - x[i]) * 0.055, ay = (hy - y[i]) * 0.055;
        if (ptr.in || burst) {
          const dx = x[i] - ptr.x, dy = y[i] - ptr.y;
          const d2 = dx * dx + dy * dy;
          const rad = burst ? R * 1.5 * ptr.big : R;
          if (d2 < rad * rad && d2 > 0.01) {
            const d = Math.sqrt(d2);
            const fall = 1 - d / rad;
            const push = fall * fall * (burst ? 7 * ptr.big : 2.4);
            ax += (dx / d) * push - (dy / d) * push * 0.35;
            ay += (dy / d) * push + (dx / d) * push * 0.35;
          }
        }
        vx[i] = (vx[i] + ax) * 0.84;
        vy[i] = (vy[i] + ay) * 0.84;
        x[i] += vx[i]; y[i] += vy[i];
        if (!moving && (Math.abs(vx[i]) > 0.02 || Math.abs(vy[i]) > 0.02 || Math.abs(hx - x[i]) > 0.08 || Math.abs(hy - y[i]) > 0.08)) moving = true;
      }
      if (ptr.burst > 0) ptr.burst = Math.max(0, ptr.burst - 1);
      if (ptr.burst === 0 && ptr.big !== 1 && !ptr.in) { ptr.big = 1; ptr.x = -1e4; ptr.y = -1e4; }
      return moving || ptr.in;
    };

    const loop = (now: number) => {
      if (!alive) return;
      const go = reduced ? false : step(now);
      draw(now);
      if (go || (litRef.current && !reduced)) raf = requestAnimationFrame(loop);
      else running = false;
    };
    const wake = () => {
      if (running || !alive || !f) return;
      running = true;
      raf = requestAnimationFrame(loop);
    };
    kick.current = () => { if (f) { if (reduced) draw(performance.now()); else wake(); } };

    void loadFigure(id).then((src) => {
      if (!alive || !src) return;
      f = build(id, W, H, tone, src);
      x = new Float32Array(f.n); y = new Float32Array(f.n); vx = new Float32Array(f.n); vy = new Float32Array(f.n); at = new Float32Array(f.n);
      kp = new Float32Array(f.n);
      die = new Float32Array(f.n);
      gone = fadeRef.current;
      const pick = rand(f.n * 7 + 11);
      for (let i = 0; i < f.n; i++) kp[i] = pick();
      const next = rand(f.n + W);
      for (let i = 0; i < f.n; i++) {
        const hx = f.hx[i] + pad, hy = f.hy[i] + pad;
        if (assemble) {
          const ang = next() * Math.PI * 2, far = 18 + next() * 60;
          x[i] = hx + Math.cos(ang) * far;
          y[i] = hy + Math.sin(ang) * far * 0.6 + 30;
          at[i] = born + (1 - f.hy[i] / H) * 650 + next() * 260;
        } else { x[i] = hx; y[i] = hy; at[i] = 0; }
      }
      if (reduced) draw(performance.now()); else wake();
    });

    const pos = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      ptr.x = ((flip ? r.right - e.clientX : e.clientX - r.left) / r.width) * CW;
      ptr.y = ((e.clientY - r.top) / r.height) * CH;
    };
    const move = (e: PointerEvent) => { pos(e); ptr.in = true; wake(); };
    const leave = () => { ptr.in = false; ptr.x = -1e4; ptr.y = -1e4; };
    const down = (e: PointerEvent) => { pos(e); ptr.big = 1; ptr.burst = 6; wake(); };
    const burstNext = rand(W * 31 + H);
    fadeTo.current = (v) => {
      if (!f) { gone = v; return; }
      const t = performance.now();
      if (v > gone && !reduced) {
        for (let i = 0; i < f.n; i++) {
          if (kp[i] < gone || kp[i] >= v) continue;
          die[i] = t + burstNext() * 260;
          vx[i] += (burstNext() - 0.5) * 2.4;
          vy[i] -= 0.4 + burstNext() * 1.6;
        }
      }
      if (v < gone) for (let i = 0; i < f.n; i++) if (kp[i] >= v && kp[i] < gone) die[i] = 0;
      gone = v;
      kick.current();
    };
    strike.current = () => {
      if (!f || reduced) { kick.current(); return; }
      ptr.x = pad + W * (0.3 + burstNext() * 0.4);
      ptr.y = pad + H * (0.25 + burstNext() * 0.4);
      ptr.big = 2.6;
      ptr.burst = 9;
      wake();
    };
    const on: HTMLElement = host?.current ?? cv;
    const seen = () => { if (!document.hidden) kick.current(); };
    document.addEventListener("visibilitychange", seen);
    if (!reduced) {
      on.addEventListener("pointermove", move);
      on.addEventListener("pointerleave", leave);
      on.addEventListener("pointerdown", down);
    }
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", seen);
      kick.current = () => {};
      strike.current = () => {};
      fadeTo.current = () => {};
      on.removeEventListener("pointermove", move);
      on.removeEventListener("pointerleave", leave);
      on.removeEventListener("pointerdown", down);
    };
  }, [id, W, H, tone, pad, reduced, buildAt, host, colour, glow, flip, eyes]);

  return (
    <canvas ref={ref} className={className} data-lit={lit || undefined} aria-hidden="true"
      style={{ width: W + pad * 2, height: H + pad * 2, margin: -pad, display: "block", transform: flip ? "scaleX(-1)" : undefined }} />
  );
};
