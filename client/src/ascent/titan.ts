import { FIGURES, loadFigure } from "../product/arenas/figures";
import type { FigureId } from "../product/arenas/figures";

export type Src = NonNullable<Awaited<ReturnType<typeof loadFigure>>>;
export { loadFigure };
export type { FigureId };

export interface Cell { x: number; y: number; r: number; g: string; k: number }
export interface Grid {
  w: number; h: number; cw: number; ch: number; rows: number; font: string;
  cells: Cell[]; tones: string[]; sprite: HTMLCanvasElement; bright: HTMLCanvasElement;
  eyes: { x: number; y: number; r: number }[];
  ends: Float32Array;
}

const RAMP = ".,:-;~=+<>*!?/|()[]{}%#&@";
const CREAM = [239, 236, 230];

export const hex = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a: number[], b: number[], t: number) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
export const rgba = (c: number[], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
const slant = (gx: number, gy: number) => {
  const ang = ((Math.atan2(gy, gx) * 180) / Math.PI + 180) % 180;
  return ang < 22.5 || ang >= 157.5 ? "|" : ang < 67.5 ? "/" : ang < 112.5 ? "-" : "\\";
};

export const buildGrid = (id: FigureId, src: Src, fh: number, colour: string, glow: string, dpr: number): Grid => {
  const ch = Math.max(6, Math.min(11, fh / 54));
  const cw = ch * 0.62;
  const cols = Math.max(6, Math.round((fh * (src.w / src.h)) / cw));
  const rows = Math.max(6, Math.round(fh / ch));
  const A = new Float32Array(cols * rows);
  const L = new Float32Array(cols * rows);
  const sx = src.w / cols;
  const sy = src.h / rows;
  for (let r = 0; r < rows; r++) {
    const y0 = Math.floor(r * sy);
    const y1 = Math.max(y0 + 1, Math.floor((r + 1) * sy));
    for (let c = 0; c < cols; c++) {
      const x0 = Math.floor(c * sx);
      const x1 = Math.max(x0 + 1, Math.floor((c + 1) * sx));
      let sl = 0;
      let sa = 0;
      let n = 0;
      for (let y = y0; y < Math.min(src.h, y1); y++) {
        for (let x = x0; x < Math.min(src.w, x1); x++) {
          const i = y * src.w + x;
          sl += src.lum[i] * src.a[i];
          sa += src.a[i];
          n++;
        }
      }
      A[r * cols + c] = n ? sa / n : 0;
      L[r * cols + c] = sa > 0 ? sl / sa : 0;
    }
  }
  const at = (g: Float32Array, c: number, r: number) => (c < 0 || r < 0 || c >= cols || r >= rows ? 0 : g[r * cols + c]);
  const acc = hex(colour);
  const dark = mix(acc, [10, 10, 12], 0.35);
  const tones: string[] = [];
  for (let k = 0; k < 8; k++) {
    const l = (k + 0.5) / 8;
    tones.push(rgba(mix(dark, CREAM, Math.min(1, l * 1.1)), 0.18 + 0.82 * l));
  }
  tones.push(rgba(mix(acc, [255, 255, 255], 0.15), 0.95));
  const cells: Cell[] = [];
  const ends = new Float32Array(rows * 2).fill(-1);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const a = A[i];
      if (a < 0.24) continue;
      const x = c * cw + cw / 2;
      const y = r * ch + ch / 2;
      const edge = a < 0.45 || at(A, c - 1, r) < 0.24 || at(A, c + 1, r) < 0.24 || at(A, c, r - 1) < 0.24 || at(A, c, r + 1) < 0.24;
      let g: string;
      let k: number;
      if (edge) {
        const gx = at(A, c + 1, r) - at(A, c - 1, r);
        const gy = at(A, c, r + 1) - at(A, c, r - 1);
        g = Math.abs(gx) + Math.abs(gy) < 0.15 ? RAMP[Math.max(4, Math.round(L[i] * (RAMP.length - 1)))] : slant(gx, gy);
        k = 8;
      } else {
        const l0 = Math.min(1, Math.max(0, (L[i] - 0.1) / 0.84));
        const l = l0 * l0 * (3 - 2 * l0) * 0.55 + Math.pow(l0, 1.35) * 0.45;
        const lx = at(L, c + 1, r) - at(L, c - 1, r);
        const ly = at(L, c, r + 1) - at(L, c, r - 1);
        g = Math.hypot(lx, ly) > 0.72 && l > 0.25 ? slant(lx, ly) : RAMP[Math.max(0, Math.min(RAMP.length - 1, Math.round(l * (RAMP.length - 1))))];
        k = Math.min(7, Math.floor(l * 8));
      }
      cells.push({ x, y, r, g, k });
      if (ends[r * 2] < 0) ends[r * 2] = x;
      ends[r * 2 + 1] = x;
    }
  }
  const W = Math.ceil(cols * cw);
  const H = Math.ceil(rows * ch);
  const font = `600 ${(ch * 0.95).toFixed(2)}px "JetBrains Mono", ui-monospace, monospace`;
  const mk = () => {
    const cv = document.createElement("canvas");
    cv.width = Math.ceil(W * dpr);
    cv.height = Math.ceil(H * dpr);
    const c = cv.getContext("2d");
    if (c) {
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.font = font;
      c.textAlign = "center";
      c.textBaseline = "middle";
    }
    return { cv, c };
  };
  const base = mk();
  const bright = mk();
  const glowC = rgba(hex(glow), 0.85);
  if (base.c && bright.c) {
    for (const cell of cells) {
      if (cell.k === 8) continue;
      base.c.fillStyle = tones[cell.k];
      base.c.fillText(cell.g, cell.x, cell.y);
      bright.c.fillStyle = `rgba(255,255,255,${(0.55 + cell.k * 0.06).toFixed(2)})`;
      bright.c.fillText(cell.g, cell.x, cell.y);
    }
    for (const c of [base.c, bright.c]) {
      c.save();
      c.shadowColor = glowC;
      c.shadowBlur = Math.max(2, ch * 0.9);
      c.fillStyle = c === base.c ? tones[8] : "#FFFFFF";
      for (const cell of cells) if (cell.k === 8) c.fillText(cell.g, cell.x, cell.y);
      c.restore();
    }
  }
  const eyes = (FIGURES[id].eyes ?? []).map(([ex, ey, er]) => ({ x: ex * W, y: ey * H, r: Math.max(1.6, (er ?? 0.012) * W) }));
  return { w: W, h: H, cw, ch, rows, font, cells, tones, sprite: base.cv, bright: bright.cv, eyes, ends };
};
