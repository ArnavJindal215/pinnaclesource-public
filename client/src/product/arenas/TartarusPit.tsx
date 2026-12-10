import React, { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";

export const CH = 14;
export const FONT = '500 12px "JetBrains Mono", ui-monospace, monospace';

export type Ledge = { side: -1 | 1; row: number; wall: number; tip: number; foot: number; cols: number };
export type Chasm = {
  cols: number; rows: number; surface: number; floor: number;
  L: number[]; R: number[]; ledges: Ledge[]; cx: number; hw0: number;
};
export type Shape = { cx: number; top: number; bottom: number };
export type Clear = { x: number; y: number; rx: number; ry: number };

const rnd = (i: number, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export type Walls = { surface: number; floor: number; L: number[]; R: number[] };
export type Spot = { row: number; cols: number };

export const chasmLayout = (cols: number, rows: number, n: number, surface: number, shape: Shape,
  place?: (w: Walls) => Spot[] | null): Chasm => {
  const narrow = cols < 110;
  const floor = rows - 8;
  const span = Math.max(10, floor - surface);
  const hw0 = cols * shape.top, hw1 = cols * shape.bottom, cx = cols * shape.cx;
  const L: number[] = new Array(rows).fill(-1), R: number[] = new Array(rows).fill(cols);
  let pl = 0, pr = cols;
  for (let y = surface; y < rows; y++) {
    const t = clamp((y - surface) / span, 0, 1);
    const hw = hw0 + (hw1 - hw0) * Math.pow(t, 0.85);
    const c = cx + cols * 0.012 * Math.sin(t * 4.2);
    const jl = 1.4 * Math.sin(y * 0.55 + 1.1) + 0.9 * Math.sin(y * 1.7 + 0.4);
    const jr = 1.4 * Math.sin(y * 0.6 + 2.7) + 0.9 * Math.sin(y * 1.5 + 3.1);
    const l = Math.round(c - hw + jl), r = Math.round(c + hw + jr);
    pl = y === surface ? l : clamp(l, pl - 1, pl + 1);
    pr = y === surface ? r : clamp(r, pr - 1, pr + 1);
    L[y] = pl; R[y] = pr;
  }
  const first = surface + Math.max(5, Math.round(span * 0.19)), last = floor - 4;
  const spots = place?.({ surface, floor, L, R });
  const ledges: Ledge[] = [];
  for (let k = 0; k < n; k++) {
    const s = spots?.[k];
    const row = s ? clamp(s.row, surface + 1, rows - 1)
      : Math.round(first + (n > 1 ? (k * (last - first)) / (n - 1) : 0));
    const side: -1 | 1 = k % 2 === 0 ? -1 : 1;
    const room = R[row] - L[row];
    const w = Math.max(8, Math.min(s ? s.cols : Math.round(cols * (narrow ? 0.36 : 0.16)), room - 8));
    const wall = side < 0 ? L[row] : R[row];
    ledges.push({ side, row, wall, cols: w, tip: wall - side * w, foot: wall - side * Math.round(w * (s ? 0.5 : 0.55)) });
  }
  return { cols, rows, surface, floor, L, R, ledges, cx, hw0 };
};

const CODE = "class Tartarus:def __init__(self):self.chains=[];def bind(self,titan):self.chains.append(titan);while titan.alive:yield self.dark;for gate in self.gates:gate.lock();raise Abyss from None;assert not escaped;lambda:None;import os;os.walk('/');";

const paintRock = (ctx: CanvasRenderingContext2D, ch: Chasm, cw: number, clears: Clear[]) => {
  const { cols, rows, surface, floor, L, R, ledges } = ch;
  const grid: Array<{ c: string; a: number } | null> = new Array(cols * rows).fill(null);
  const put = (x: number, y: number, c: string, a: number) => {
    if (x < 0 || y < 0 || x >= cols || y >= rows) return;
    grid[y * cols + x] = { c, a };
  };
  const has = (x: number, y: number) => x >= 0 && y >= 0 && x < cols && y < rows && grid[y * cols + x] !== null;

  for (let i = 0; i < Math.round(cols * surface * 0.012); i++) {
    const x = Math.floor(rnd(i, 1) * cols), y = Math.floor(rnd(i, 2) * (surface - 1));
    if (Math.abs(x - ch.cx) < ch.hw0 * 0.9) continue;
    put(x, y, rnd(i, 3) < 0.3 ? "·" : ".", 0.22);
  }
  for (let x = 0; x < cols; x++) if (x <= L[surface] || x >= R[surface]) put(x, surface, "_", 0.5);

  const deep = Math.max(1, floor - surface);
  for (let y = surface + 1; y < rows; y++) {
    const fade = 1 - 0.35 * clamp((y - surface) / deep, 0, 1);
    for (let x = 0; x < cols; x++) {
      const inL = x <= L[y], inR = x >= R[y];
      if (!inL && !inR) continue;
      if (x === L[y]) { put(x, y, L[y] > L[y - 1] ? "\\" : L[y] < L[y - 1] ? "/" : "|", 0.55 * fade); continue; }
      if (x === R[y]) { put(x, y, R[y] < R[y - 1] ? "/" : R[y] > R[y - 1] ? "\\" : "|", 0.55 * fade); continue; }
      const dist = inL ? L[y] - x : x - R[y];
      const a = 0.21 * Math.pow(clamp(1 - dist / Math.max(14, cols * 0.13), 0.16, 1), 1.4) * fade;
      put(x, y, CODE[(y * 31 + x * 7) % CODE.length], a);
    }
  }

  const T = 3;
  const reach0 = (g: Ledge) => Math.round(g.cols * (1 - 1 / (T + 1)));
  for (const g of ledges) {
    const reach = (j: number) => Math.round(g.cols * (1 - j / (T + 1)));
    for (let i = 1; i <= g.cols; i++) put(g.wall - g.side * i, g.row, "_", 0.62);
    for (let j = 1; j <= T; j++) {
      const y = g.row + j, r = reach(j);
      for (let i = 1; i <= r; i++) {
        const x = g.wall - g.side * i;
        if (i === r) put(x, y, g.side < 0 ? "/" : "\\", 0.5);
        else put(x, y, CODE[(y * 31 + x * 7) % CODE.length], 0.2);
      }
      for (let i = r + 1; i < reach(j - 1); i++) put(g.wall - g.side * i, y - 1, "_", 0.45);
    }
  }

  for (let y = surface + 1; y < rows; y++) {
    const t = clamp((y - surface) / deep, 0, 1);
    for (let x = L[y] + 1; x < R[y]; x++) {
      if (has(x, y)) continue;
      const h = rnd(x * 3.7 + y * 0.31, Math.floor(x / 3));
      if (h > 0.34) continue;
      const c = (x + Math.floor(y / 3)) % 7 === 0 ? ":" : h < 0.08 ? "'" : ".";
      put(x, y, c, (0.07 + 0.1 * t) * (0.6 + 0.4 * Math.sin(x * 0.21 + y * 0.05) ** 2));
    }
  }
  for (const g of ledges) {
    for (let i = 2; i < reach0(g) - 1; i++) {
      const h = rnd(g.row * 5 + i, 31);
      if (h > 0.22) continue;
      const x = g.wall - g.side * i, y = g.row + T + 1 - Math.floor((i / g.cols) * T);
      put(x, y, "'", 0.3);
      if (h < 0.07) put(x, y + 1, ".", 0.2);
    }
  }

  [[-0.3, 0.3], [0.22, 0.44]].forEach(([f, depth], j) => {
    const x = Math.round(ch.cx + ch.hw0 * f), len = Math.max(4, Math.round((floor - surface) * depth));
    for (let k = 1; k <= len; k++) {
      if (has(x, surface + k) && grid[(surface + k) * cols + x]!.a > 0.15) break;
      put(x, surface + k, k === len ? "U" : k % 2 ? "8" : "|", 0.46 - 0.2 * (k / len) + 0.02 * j);
    }
  });

  const air = (x: number, y: number) => {
    let k = 1;
    for (const o of clears) {
      const g = ((x + 0.5 - o.x) / o.rx) ** 2 + ((y + 0.5 - o.y) / o.ry) ** 2;
      if (g < 1) k = Math.min(k, g * g);
    }
    return k;
  };

  ctx.clearRect(0, 0, cols * cw, rows * CH);
  ctx.font = FONT; ctx.textBaseline = "top"; ctx.fillStyle = "rgb(239,236,230)";
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const cell = grid[y * cols + x];
      if (!cell || cell.c === " ") continue;
      const a = cell.a * air(x, y);
      if (a < 0.02) continue;
      ctx.globalAlpha = a;
      ctx.fillText(cell.c, x * cw, y * CH);
    }
  }
  ctx.globalAlpha = 1;
};

type RGB = [number, number, number];
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const css = (c: RGB, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${clamp(a, 0, 1).toFixed(3)})`;
const rgbOf = (hex: string): RGB => { const v = parseInt(hex.replace("#", ""), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
const WHITE: RGB = [255, 255, 255];
const FLAME = "^^~*'";

export const TartarusChasm: React.FC<{
  chasm: Chasm; cw: number; clears: Clear[]; colour: string; on: number; left: number;
}> = ({ chasm, cw, clears, colour, on, left }) => {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef({ target: rgbOf(colour), rgb: rgbOf(colour), on });
  live.current.target = rgbOf(colour);
  live.current.on = on;

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const { cols, rows, surface, floor, L, R, ledges } = chasm;
    const W = cols * cw, H = rows * CH;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const make = () => {
      const c = document.createElement("canvas");
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
      const x = c.getContext("2d")!;
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { c, x };
    };
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = `${W}px`; cv.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const rock = make(), lit = make();
    paintRock(rock.x, chasm, cw, clears);
    let tinted = "";
    const tint = (c: RGB) => {
      const key = c.map(Math.round).join(",");
      if (key === tinted) return;
      tinted = key;
      lit.x.globalCompositeOperation = "source-over";
      lit.x.clearRect(0, 0, W, H);
      lit.x.drawImage(rock.c, 0, 0, W, H);
      lit.x.globalCompositeOperation = "source-atop";
      const g = lit.x.createLinearGradient(0, (surface + 2) * CH, 0, floor * CH);
      g.addColorStop(0, css(c, 0.06)); g.addColorStop(0.5, css(c, 0.35)); g.addColorStop(1, css(c, 0.95));
      lit.x.fillStyle = g; lit.x.fillRect(0, 0, W, H);
    };

    const midX = ((L[floor] + R[floor]) / 2) * cw, fireW = (R[floor] - L[floor]) * cw;
    const sparks = Array.from({ length: 54 }, (_, i) => ({ u: rnd(i, 21), s: 0.05 + 0.06 * rnd(i, 22), p: rnd(i, 23), w: rnd(i, 24) }));
    const t0 = performance.now();
    let raf = 0, last = 0;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (document.hidden || now - last < 45) return;
      last = now;
      const S = live.current;
      S.rgb = reduced ? S.target : mix(S.rgb, S.target, 0.16);
      const ac = S.rgb, hot = mix(ac, WHITE, 0.5);
      const t = reduced ? 0 : (now - t0) / 1000;
      const breathe = 0.85 + 0.15 * Math.sin(t * 1.4);
      ctx.clearRect(0, 0, W, H);

      ctx.save(); ctx.translate(midX, floor * CH); ctx.scale(1, 1.5);
      const R0 = Math.max(220, fireW * 0.85);
      let g = ctx.createRadialGradient(0, 0, 0, 0, 0, R0);
      g.addColorStop(0, css(ac, 0.42 * breathe)); g.addColorStop(0.4, css(ac, 0.12)); g.addColorStop(1, css(ac, 0));
      ctx.fillStyle = g; ctx.fillRect(-R0, -R0, R0 * 2, R0 * 2);
      ctx.restore();

      tint(ac);
      ctx.drawImage(lit.c, 0, 0, W, H);

      ctx.font = FONT; ctx.textBaseline = "top";
      const g0 = ledges[S.on];
      if (g0) {
        ctx.shadowBlur = 10; ctx.shadowColor = css(ac, 0.9); ctx.fillStyle = css(mix(ac, WHITE, 0.15));
        for (let i = 1; i <= g0.cols; i++) ctx.fillText("_", (g0.wall - g0.side * i) * cw, g0.row * CH);
        ctx.shadowBlur = 0;
      }

      const tick = Math.floor(t * 9);
      for (let x = L[floor] + 1; x < R[floor]; x++) {
        const swell = 0.5 + 0.5 * Math.sin(x * 0.7 + t * 4.2 + rnd(x, 51) * 6.3);
        const tall = Math.max(1, Math.round((1 + 4.2 * swell) * (0.55 + 0.45 * rnd(x, tick))));
        for (let j = 0; j < tall; j++) {
          const y = floor - j, u = j / tall;
          if (x <= L[y] || x >= R[y]) continue;
          const glyph = j === tall - 1 ? (rnd(x, tick + 3) < 0.5 ? "'" : "^") : j === 0 ? "#" : FLAME[Math.floor(rnd(x * 3 + j, tick) * 97) % FLAME.length];
          ctx.fillStyle = css(mix(hot, ac, u), (0.95 - 0.5 * u) * (0.8 + 0.2 * rnd(x + j, tick)));
          ctx.fillText(glyph, x * cw, y * CH);
        }
      }
      for (let y = floor + 1; y < rows; y++) {
        const d = y - floor;
        for (let x = L[y] + 1; x < R[y]; x++) {
          const h = rnd(x * 7.1 + y * 13.3, tick + (x % 5));
          if (h > 0.9) continue;
          ctx.fillStyle = css(mix(hot, ac, 0.3 + 0.12 * d), Math.max(0.12, 0.95 - d * 0.14) * (0.75 + 0.25 * h));
          ctx.fillText(h < 0.3 ? "#" : h < 0.6 ? "~" : "=", x * cw, y * CH);
        }
      }

      for (const s of sparks) {
        const ph = (t * s.s + s.p) % 1;
        const y = floor * CH - ph * (floor - surface - 1) * CH;
        const row = Math.max(surface + 1, Math.min(rows - 1, Math.round(y / CH)));
        const x = (L[row] + 2 + s.u * (R[row] - L[row] - 4)) * cw + Math.sin(t * 1.3 + s.w * 6) * 10;
        const a = Math.sin(Math.PI * ph) * (0.55 + 0.45 * s.w);
        ctx.fillStyle = css(hot, a);
        ctx.fillText(ph < 0.5 ? "*" : ph < 0.8 ? "'" : "·", x, y);
      }

      g = ctx.createLinearGradient(0, 0, 0, surface * CH);
      g.addColorStop(0, "rgba(0,0,0,0.6)"); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, surface * CH);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [chasm, cw, clears, reduced]);

  return <canvas ref={ref} className="pn-pit-canvas" style={{ left }} aria-hidden="true" />;
};
