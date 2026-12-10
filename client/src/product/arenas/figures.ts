export type FigureId =
  | "hermes" | "artemis" | "hephaestus" | "hecate" | "asclepius" | "athena"
  | "chimera" | "medusa" | "cyclops" | "typhon" | "kronos" | "hades";
export type FigurePose = "idle" | "attack" | "hit" | "down" | "shadow";

export const FIGURES: Record<FigureId, { aspect: number; eyes?: number[][] }> = {
  hermes:     { aspect: 110 / 240 },
  artemis:    { aspect: 160 / 240 },
  hephaestus: { aspect: 120 / 240 },
  hecate:     { aspect: 91 / 240 },
  asclepius:  { aspect: 107 / 240 },
  athena:     { aspect: 151 / 240 },
  chimera:    { aspect: 356 / 240, eyes: [[0.905, 0.27, 0.007]] },
  medusa:     { aspect: 185 / 240, eyes: [[0.46, 0.535, 0.016], [0.625, 0.53, 0.016]] },
  cyclops:    { aspect: 138 / 240, eyes: [[0.73, 0.105, 0.026]] },
  typhon:     { aspect: 400 / 240, eyes: [[0.42, 0.163, 0.009]] },
  kronos:     { aspect: 231 / 240, eyes: [[0.234, 0.135, 0.014], [0.326, 0.133, 0.014]] },
  hades:      { aspect: 128 / 240, eyes: [[0.46, 0.12, 0.014], [0.53, 0.12, 0.014]] },
};

type Src = { w: number; h: number; lum: Float32Array; a: Float32Array };
const srcs = new Map<FigureId, Src>();
const loading = new Map<FigureId, Promise<Src | null>>();

export const figureUrl = (id: FigureId) => `${process.env.PUBLIC_URL ?? ""}/figures/${id}.png`;

export const loadFigure = (id: FigureId): Promise<Src | null> => {
  const have = srcs.get(id);
  if (have) return Promise.resolve(have);
  let p = loading.get(id);
  if (!p) {
    p = new Promise<Src | null>((resolve) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        const cv = document.createElement("canvas");
        cv.width = img.naturalWidth; cv.height = img.naturalHeight;
        const c = cv.getContext("2d", { willReadFrequently: true });
        if (!c) { resolve(null); return; }
        c.drawImage(img, 0, 0);
        const d = c.getImageData(0, 0, cv.width, cv.height).data;
        const n = cv.width * cv.height, lum = new Float32Array(n), a = new Float32Array(n);
        for (let i = 0; i < n; i++) { a[i] = d[i * 4 + 3] / 255; lum[i] = d[i * 4] / 255; }
        const s = { w: cv.width, h: cv.height, lum, a };
        srcs.set(id, s);
        resolve(s);
      };
      img.onerror = () => resolve(null);
      img.src = figureUrl(id);
    });
    loading.set(id, p);
  }
  return p;
};
export const figureLoaded = (id: FigureId) => srcs.has(id);

const POOL = " .,:;-~=+*<>!?/|()[]{}#%&@";
let RAMP: string[] | null = null;
const ramp = () => {
  if (RAMP) return RAMP;
  const cv = document.createElement("canvas");
  cv.width = 24; cv.height = 32;
  const c = cv.getContext("2d", { willReadFrequently: true })!;
  c.font = '500 24px "JetBrains Mono", ui-monospace, monospace';
  c.textBaseline = "middle";
  const ink = (ch: string) => {
    c.clearRect(0, 0, 24, 32); c.fillStyle = "#fff"; c.fillText(ch, 2, 16);
    const d = c.getImageData(0, 0, 24, 32).data;
    let s = 0; for (let i = 3; i < d.length; i += 4) s += d[i];
    return s;
  };
  const g = Array.from(new Set(POOL.split(""))).map((ch) => ({ ch, ink: ink(ch) })).sort((a, b) => a.ink - b.ink);
  const max = g[g.length - 1].ink || 1;
  const R = 14, out: string[] = [];
  for (let k = 0; k < R; k++) {
    const target = (k / (R - 1)) * max;
    let best = g[0];
    for (const q of g) if (Math.abs(q.ink - target) < Math.abs(best.ink - target)) best = q;
    out.push(best.ch);
  }
  out[0] = " ";
  RAMP = out;
  return out;
};

const hex = (h: string): [number, number, number] => {
  const m = h.replace("#", "");
  const v = m.length === 3 ? m.split("").map((x) => x + x).join("") : m;
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
};
const mix = (a: number[], b: number[], t: number) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
const rgba = (c: number[], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;

const GOLD_DARK = [92, 68, 30], GOLD_LIGHT = [248, 226, 168], GOLD_RIM = [243, 210, 138];
const CREAM = [239, 236, 230];

export type FigureLook = { tone: "gold" | "accent"; colour?: string; glow?: string };

type Sprite = {
  base: HTMLCanvasElement; bright: HTMLCanvasElement;
  shade: HTMLCanvasElement;
  cols: number; rows: number; cw: number; ch: number;
  w: number; h: number;
  live: Int32Array;
  dens: Uint8Array;
};
const sprites = new Map<string, Sprite>();

const build = (src: Src, w: number, h: number, cell: number, look: FigureLook, dpr: number): Sprite => {
  const ch = cell, cw = Math.max(2, cell * 0.6);
  const cols = Math.max(4, Math.round(w / cw)), rows = Math.max(4, Math.round(h / ch));
  const L = new Float32Array(cols * rows), A = new Float32Array(cols * rows);
  const sx = src.w / cols, sy = src.h / rows;
  for (let r = 0; r < rows; r++) {
    const y0 = Math.floor(r * sy), y1 = Math.max(y0 + 1, Math.floor((r + 1) * sy));
    for (let c = 0; c < cols; c++) {
      const x0 = Math.floor(c * sx), x1 = Math.max(x0 + 1, Math.floor((c + 1) * sx));
      let sl = 0, sa = 0, n = 0;
      for (let y = y0; y < Math.min(src.h, y1); y++) for (let x = x0; x < Math.min(src.w, x1); x++) {
        const i = y * src.w + x, a = src.a[i];
        sl += src.lum[i] * a; sa += a; n++;
      }
      A[r * cols + c] = n ? sa / n : 0;
      L[r * cols + c] = sa > 0 ? sl / sa : 0;
    }
  }
  const at = (g: Float32Array, c: number, r: number) => (c < 0 || r < 0 || c >= cols || r >= rows ? 0 : g[r * cols + c]);

  const R = ramp();
  const W = Math.ceil(cols * cw), H = Math.ceil(rows * ch);
  const mk = () => {
    const cv = document.createElement("canvas");
    cv.width = Math.ceil(W * dpr); cv.height = Math.ceil(H * dpr);
    const c = cv.getContext("2d")!;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.font = `600 ${Math.max(3, ch * 0.95)}px "JetBrains Mono", ui-monospace, monospace`;
    c.textAlign = "center"; c.textBaseline = "middle";
    return { cv, c };
  };
  const base = mk(), bright = mk(), shade = mk();
  {
    const m = document.createElement("canvas");
    m.width = src.w; m.height = src.h;
    const mc = m.getContext("2d");
    if (mc) {
      const img = mc.createImageData(src.w, src.h);
      for (let i = 0; i < src.w * src.h; i++) {
        img.data[i * 4] = 8; img.data[i * 4 + 1] = 8; img.data[i * 4 + 2] = 10;
        img.data[i * 4 + 3] = Math.round(Math.min(1, src.a[i] * 1.6) * 250);
      }
      mc.putImageData(img, 0, 0);
      shade.c.imageSmoothingQuality = "high";
      shade.c.drawImage(m, 0, 0, W, H);
    }
  }
  const acc = hex(look.colour ?? "#E2703F"), glow = hex(look.glow ?? look.colour ?? "#E2703F");
  const dark = look.tone === "gold" ? GOLD_DARK : mix(acc, [10, 10, 12], 0.35);
  const light = look.tone === "gold" ? GOLD_LIGHT : CREAM;
  const rimC = look.tone === "gold" ? GOLD_RIM : mix(acc, [255, 255, 255], 0.15);
  const rimGlow = look.tone === "gold" ? "rgba(217,164,65,0.75)" : rgba(glow, 0.85);

  const live: number[] = [];
  const dens = new Uint8Array(cols * rows);
  const rim: Array<[number, number, string]> = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = r * cols + c, a = A[i];
    if (a < 0.24) continue;
    const x = c * cw + cw / 2, y = r * ch + ch / 2;
    const edge = a < 0.45 || at(A, c - 1, r) < 0.24 || at(A, c + 1, r) < 0.24 || at(A, c, r - 1) < 0.24 || at(A, c, r + 1) < 0.24;
    if (edge) {
      const gx = at(A, c + 1, r) - at(A, c - 1, r), gy = at(A, c, r + 1) - at(A, c, r - 1);
      const ang = ((Math.atan2(gy, gx) * 180) / Math.PI + 180) % 180;
      const g = ang < 22.5 || ang >= 157.5 ? "|" : ang < 67.5 ? "/" : ang < 112.5 ? "-" : "\\";
      rim.push([x, y, Math.abs(gx) + Math.abs(gy) < 0.15 ? R[Math.max(4, Math.round(L[i] * (R.length - 1)))] : g]);
      continue;
    }
    const l0 = Math.min(1, Math.max(0, (L[i] - 0.1) / 0.84));
    const l = l0 * l0 * (3 - 2 * l0) * 0.55 + Math.pow(l0, 1.35) * 0.45;
    const lx = at(L, c + 1, r) - at(L, c - 1, r), ly = at(L, c, r + 1) - at(L, c, r - 1);
    const s = Math.hypot(lx, ly);
    let g: string;
    if (s > 0.72 && l > 0.25) {
      const ang = ((Math.atan2(ly, lx) * 180) / Math.PI + 180) % 180;
      g = ang < 22.5 || ang >= 157.5 ? "|" : ang < 67.5 ? "/" : ang < 112.5 ? "-" : "\\";
    } else {
      const k = Math.max(1, Math.min(R.length - 1, Math.round(0.6 + l * (R.length - 1.6))));
      g = R[k];
    }
    dens[i] = Math.max(1, Math.min(R.length - 1, Math.round(l * (R.length - 1))));
    live.push(i);
    const col = mix(dark, light, Math.min(1, l * 1.1));
    base.c.fillStyle = rgba(col, 0.16 + 0.84 * l);
    base.c.fillText(g, x, y);
    bright.c.fillStyle = rgba(mix(col, [255, 255, 255], 0.55), Math.min(1, 0.6 + l));
    bright.c.fillText(g, x, y);
    if (l > 0.55) { shade.c.fillStyle = rgba(CREAM, 0.05 + 0.07 * l); shade.c.fillText(g, x, y); }
  }
  for (const c of [base.c, bright.c]) {
    c.save();
    c.shadowColor = rimGlow; c.shadowBlur = Math.max(2, ch * 0.9);
    c.fillStyle = c === base.c ? rgba(rimC, 0.95) : "rgba(255,255,255,1)";
    for (const [x, y, g] of rim) c.fillText(g, x, y);
    c.restore();
  }
  shade.c.save();
  shade.c.shadowColor = "rgba(239,236,230,0.3)"; shade.c.shadowBlur = Math.max(2, ch * 1.3);
  shade.c.fillStyle = "rgba(172,168,162,0.62)";
  for (const [x, y, g] of rim) shade.c.fillText(g, x, y);
  shade.c.restore();
  return { base: base.cv, bright: bright.cv, shade: shade.cv, cols, rows, cw, ch, w: W, h: H, live: Int32Array.from(live), dens };
};

const spriteFor = (id: FigureId, w: number, h: number, cell: number, look: FigureLook, dpr: number) => {
  const src = srcs.get(id);
  if (!src) return null;
  const key = `${id}|${Math.round(w)}|${Math.round(h)}|${cell.toFixed(2)}|${look.tone}|${look.colour ?? ""}|${look.glow ?? ""}|${dpr}`;
  let s = sprites.get(key);
  if (!s) {
    s = build(src, w, h, cell, look, dpr);
    sprites.set(key, s);
    if (sprites.size > 48) sprites.delete(sprites.keys().next().value as string);
  }
  return s;
};

const hash = (a: number, b: number) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

export const cellFor = (h: number) => Math.max(3, Math.min(8, h / 62));

export function paintFigure(
  ctx: CanvasRenderingContext2D, id: FigureId, W: number, H: number,
  look: FigureLook, pose: FigurePose, t: number,
  opts: { build?: number; cell?: number; scan?: boolean } = {},
) {
  const fig = FIGURES[id];
  const boxAspect = W / H;
  const fh = fig.aspect > boxAspect ? W / fig.aspect : H;
  const fw = fh * fig.aspect;
  const cell = opts.cell ?? cellFor(fh);
  const dpr = ctx.getTransform().a || 1;
  const s = spriteFor(id, fw, fh, cell, look, dpr);
  if (!s) return false;

  const x0 = (W - s.w) / 2, y0 = H - s.h;
  const b = opts.build ?? 1;
  ctx.save();
  let jx = 0;
  if (pose === "hit") jx = Math.sin(t * 90) * Math.max(1.5, s.w * 0.012);
  const scale = pose === "attack" ? 1.03 : 1;
  ctx.translate(W / 2 + jx, H);
  ctx.scale(scale, scale);
  ctx.translate(-W / 2, -H);
  if (pose === "down") { ctx.globalAlpha = 0.32; ctx.filter = "grayscale(1)"; }

  const shownH = s.h * b;
  if (b < 1) { ctx.beginPath(); ctx.rect(x0 - 20, y0 + s.h - shownH, s.w + 40, shownH + 20); ctx.clip(); }
  if (pose === "shadow") {
    ctx.drawImage(s.shade, x0, y0, s.w, s.h);
    ctx.restore();
    return true;
  }
  ctx.drawImage(s.base, x0, y0, s.w, s.h);

  const scanY = b < 1 ? 1 - b : opts.scan ? 1 - (((t + hash(id.length, 3) * 9) % 9) / 3) : -1;
  if (scanY >= 0 && scanY <= 1) {
    const band = Math.max(s.ch * 2, s.h * 0.06);
    const yy = y0 + s.h * scanY - band / 2;
    const sy0 = Math.max(0, yy - y0), sy1 = Math.min(s.h, yy - y0 + band);
    if (sy1 > sy0) {
      const k = s.base.height / s.h;
      ctx.globalAlpha = pose === "down" ? 0.2 : 0.9;
      ctx.drawImage(s.bright, 0, sy0 * k, s.bright.width, (sy1 - sy0) * k, x0, y0 + sy0, s.w, sy1 - sy0);
      ctx.globalAlpha = pose === "down" ? 0.32 : 1;
    }
  }
  if (pose === "attack" || pose === "hit") {
    ctx.globalAlpha = pose === "hit" ? 0.55 : 0.26;
    ctx.drawImage(s.bright, x0, y0, s.w, s.h);
    ctx.globalAlpha = 1;
  }

  if (fig.eyes && look.tone === "accent" && pose !== "down" && b >= 1) {
    const pulse = 0.86 + 0.14 * Math.sin(t * 1.6);
    ctx.save();
    ctx.shadowColor = look.glow ?? look.colour ?? "#fff";
    ctx.shadowBlur = Math.max(4, s.ch * 2.2);
    ctx.fillStyle = rgba(mix(hex(look.glow ?? look.colour ?? "#ffffff"), [255, 255, 255], 0.5), pulse);
    for (const [ex, ey, er] of fig.eyes) {
      const r = Math.max(1.2, (er ?? 0.012) * s.w);
      ctx.beginPath(); ctx.arc(x0 + ex * s.w, y0 + ey * s.h, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
  return true;
}
