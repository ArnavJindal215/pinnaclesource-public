export type StrikeFx = "beam" | "rain" | "ring" | "shards" | "vortex" | "bolt" | "glitch";
export type StrikeMat = "fire" | "ice" | "storm" | "stone" | "void" | "code" | "sword";
export type Box = { x: number; y: number; w: number; h: number };

const c01 = (x: number) => Math.max(0, Math.min(1, x));
const outE = (x: number) => 1 - Math.pow(1 - c01(x), 3);
const inE = (x: number) => c01(x) * c01(x);
const rnd = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const GLYPHS = "{}[]()<>=+-*/:;#_01";

type RGB = [number, number, number];
const rgb = (c: string): RGB => {
  const n = parseInt(c.replace("#", "").slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((k) => Math.round(a[k] + (b[k] - a[k]) * t)) as RGB;
const css = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;

const GOLD: RGB = [232, 190, 110];
const WHITE: RGB = [255, 255, 255];

export const drawStrike = (
  ctx: CanvasRenderingContext2D, W: number, H: number,
  o: { mat: StrikeMat; fx: StrikeFx; from: Box; to: Box; colour: string; glow: string; p: number; impact: number; ko?: boolean },
) => {
  const { mat, fx, from: O, to: T, p, impact: I, ko } = o;
  ctx.clearRect(0, 0, W, H);
  const sword = mat === "sword";
  const base: RGB = sword ? GOLD : rgb(o.colour);
  const hot: RGB = sword ? [255, 240, 205] : mix(rgb(o.glow), WHITE, 0.3);
  const tint = (k: number): RGB => (mat === "ice" ? mix(hot, WHITE, k * 0.6) : mix(base, hot, k));
  const ox = O.x + O.w / 2, oy = O.y + O.h * 0.36;
  const tx = T.x + T.w / 2, ty = T.y + T.h * 0.42;
  const dist = Math.hypot(tx - ox, ty - oy) || 1;
  const ux = (tx - ox) / dist, uy = (ty - oy) / dist, nx = -uy, ny = ux;
  const S = Math.min(W, H);
  const v = c01((p - I) / (1 - I));
  const fade = p < 0.82 ? 1 : 1 - (p - 0.82) / 0.18;

  const hush = Math.sin(Math.PI * c01(p / (I + 0.4))) * (sword ? 0.18 : 0.34);
  if (hush > 0.01) {
    const g = ctx.createRadialGradient(tx, ty, S * 0.12, tx, ty, Math.hypot(W, H) * 0.75);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, `rgba(0,0,0,${hush.toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "500 12px 'JetBrains Mono', monospace";

  const dot = (x: number, y: number, r: number, c: RGB, a: number) => {
    if (a <= 0.01) return;
    ctx.fillStyle = css(c, a);
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
  };
  const line = (x0: number, y0: number, x1: number, y1: number, w: number, c: RGB, a: number) => {
    if (a <= 0.01) return;
    ctx.strokeStyle = css(c, a); ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  };
  const mote = (i: number, x: number, y: number, px: number, py: number, r: number, c: RGB, a: number) => {
    if (mat === "code" && i % 2 === 0) {
      ctx.fillStyle = css(c, a);
      ctx.fillText(GLYPHS[i % GLYPHS.length], x, y);
      return;
    }
    line(px, py, x, y, r * 1.6, c, a * 0.45);
    dot(x, y, r, c, a);
  };

  const jag = (() => {
    const pts: [number, number][] = [];
    const n = Math.max(6, Math.round(dist / 34));
    for (let k = 0; k <= n; k++) {
      const q = k / n, j = k === 0 || k === n ? 0 : (rnd(k, 71) - 0.5) * 70 * Math.sin(Math.PI * q);
      pts.push([ox + (tx - ox) * q + nx * j, oy + (ty - oy) * q + ny * j]);
    }
    return pts;
  })();
  const onJag = (f: number): [number, number] => {
    const x = f * (jag.length - 1), k = Math.min(jag.length - 2, Math.floor(x)), r = x - k;
    return [jag[k][0] + (jag[k + 1][0] - jag[k][0]) * r, jag[k][1] + (jag[k + 1][1] - jag[k][1]) * r];
  };

  const N = sword ? 42 : fx === "shards" ? 56 : ko ? 190 : 140;
  const fly = sword ? "beam" : fx;
  let cx = 0, cy = 0, cn = 0;
  for (let i = 0; i < N; i++) {
    const delay = rnd(i, 1) * (fly === "shards" ? 0.1 : 0.17);
    const t0 = 0.05 + delay, span = Math.max(0.08, I - 0.02 - t0);
    const pos = (pp: number): [number, number] | null => {
      const q = (pp - t0) / span;
      if (q <= 0) return null;
      const e = Math.min(1, q);
      const sx = sword ? ox + (rnd(i, 2) - 0.5) * 30 : ox + (rnd(i, 2) - 0.5) * O.w * 0.5;
      const sy = sword ? oy + (rnd(i, 3) - 0.5) * 30 : oy + (rnd(i, 3) - 0.5) * O.h * 0.36;
      const ex = tx + (rnd(i, 4) - 0.5) * 30, ey = ty + (rnd(i, 5) - 0.5) * 30;
      if (fly === "beam") {
        const lift = sword ? -dist * 0.32 : -dist * 0.12;
        const cx = (sx + ex) / 2 + nx * (rnd(i, 6) - 0.5) * dist * 0.4, cy = (sy + ey) / 2 + ny * (rnd(i, 6) - 0.5) * dist * 0.4 + lift;
        const s = inE(e) * 0.65 + e * 0.35;
        return [(1 - s) * (1 - s) * sx + 2 * s * (1 - s) * cx + s * s * ex, (1 - s) * (1 - s) * sy + 2 * s * (1 - s) * cy + s * s * ey];
      }
      if (fly === "rain") {
        const rx = ex + (rnd(i, 7) - 0.5) * 260, ry = -30 - rnd(i, 8) * H * 0.3;
        const s = inE(e);
        return [rx + (ex - rx) * s, ry + (ey - ry) * s];
      }
      if (fly === "ring") {
        const th = (i / N) * 6.2832, R = 70 + S * 0.08;
        const rx = tx + Math.cos(th) * R, ry = ty + Math.sin(th) * R * 0.62;
        if (e < 0.7) { const s = outE(e / 0.7); return [sx + (rx - sx) * s, sy + (ry - sy) * s]; }
        const s = inE((e - 0.7) / 0.3);
        return [rx + (ex - rx) * s, ry + (ey - ry) * s];
      }
      if (fly === "vortex") {
        const s = inE(e), th = rnd(i, 9) * 6.2832 + s * 9, R = (1 - s) * (40 + dist * 0.3 * rnd(i, 10));
        const cx = sx + (ex - sx) * s, cy = sy + (ey - sy) * s;
        return [cx + Math.cos(th) * R, cy + Math.sin(th) * R * 0.62];
      }
      if (fly === "bolt" || fly === "glitch") {
        const f = i / N;
        const [bx, by] = onJag(Math.min(f, inE(e) * 1.05));
        const shake = fly === "glitch" ? (rnd(i, Math.floor(pp * 40)) - 0.5) * 14 : (rnd(i, Math.floor(pp * 30)) - 0.5) * 5;
        return [bx + shake, by + shake * 0.4];
      }
      const s = inE(e);
      return [sx + (ex - sx) * s, sy + (ey - sy) * s];
    };
    if (p > I + 0.02) continue;
    const now = pos(p);
    if (!now) continue;
    const back = pos(Math.max(t0 + 0.001, p - (fly === "shards" ? 0.06 : 0.025))) ?? now;
    const k = rnd(i, 11);
    const r = (sword ? 1.4 : 1.1) + k * (sword ? 1.4 : 1.8);
    const a = (0.55 + 0.45 * rnd(i, 12)) * (fly === "bolt" || fly === "glitch" ? 0.7 + 0.3 * Math.sin(p * 90 + i) : 1);
    mote(i, now[0], now[1], back[0], back[1], r, tint(k), a);
    cx += now[0]; cy += now[1]; cn++;
  }
  if (cn > 6 && p < I && !sword) {
    const gx = cx / cn, gy = cy / cn, R = 26 + S * 0.05;
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, R);
    g.addColorStop(0, css(hot, 0.42));
    g.addColorStop(0.35, css(base, 0.2));
    g.addColorStop(1, css(base, 0));
    ctx.fillStyle = g;
    ctx.fillRect(gx - R, gy - R, R * 2, R * 2);
  }

  if (sword && fx !== "ring") {
    const s0 = I - 0.07;
    const head = c01((p - s0) / 0.07), tail = c01((p - I - 0.04) / 0.22);
    if (head > 0 && tail < 1) {
      const ang = fx === "beam" ? -0.55 : 0.5;
      const L = Math.max(T.w, T.h) * 0.62;
      const ax = tx - Math.cos(ang) * L, ay = ty - Math.sin(ang) * L;
      const bx = tx + Math.cos(ang) * L, by = ty + Math.sin(ang) * L;
      const hx = ax + (bx - ax) * outE(head), hy = ay + (by - ay) * outE(head);
      const tx0 = ax + (bx - ax) * outE(tail), ty0 = ay + (by - ay) * outE(tail);
      ctx.save();
      ctx.shadowColor = css(GOLD, 1); ctx.shadowBlur = 22;
      line(tx0, ty0, hx, hy, 7, GOLD, 0.55 * (1 - tail));
      ctx.restore();
      line(tx0, ty0, hx, hy, 2, WHITE, 1 - tail);
    }
  }

  if (p >= I) {
    const a = (1 - v) * fade;
    const bloom = ctx.createRadialGradient(tx, ty, 0, tx, ty, 40 + S * 0.26 * outE(v));
    bloom.addColorStop(0, css(hot, 0.5 * (1 - v) * (1 - v)));
    bloom.addColorStop(0.4, css(base, 0.22 * (1 - v)));
    bloom.addColorStop(1, css(base, 0));
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, W, H);
    const fl = c01(v / 0.2);
    if (fl < 1) {
      const core = ctx.createRadialGradient(tx, ty, 0, tx, ty, 70);
      core.addColorStop(0, css(WHITE, 0.9 * (1 - fl)));
      core.addColorStop(1, css(WHITE, 0));
      ctx.fillStyle = core;
      ctx.fillRect(tx - 70, ty - 70, 140, 140);
    }
    const ring = 18 + S * 0.3 * outE(v);
    ctx.strokeStyle = css(hot, 0.55 * (1 - v)); ctx.lineWidth = 1.4 * (1 - v) + 0.3;
    ctx.beginPath(); ctx.ellipse(tx, ty + 6, ring, ring * 0.5, 0, 0, 6.2832); ctx.stroke();

    const B = ko ? 120 : sword ? 54 : 76;
    for (let i = 0; i < B; i++) {
      const th = rnd(i, 21) * 6.2832, sp = (0.3 + 0.7 * rnd(i, 22)) * S * (sword ? 0.2 : 0.26) * (ko ? 1.5 : 1);
      const d = sp * outE(v);
      const fall = mat === "stone" || mat === "fire" ? 90 * v * v : mat === "ice" ? 30 * v * v : 0;
      const x = tx + Math.cos(th) * d, y = ty + Math.sin(th) * d * 0.7 + fall;
      const d0 = sp * outE(Math.max(0, v - 0.05));
      const x0 = tx + Math.cos(th) * d0, y0 = ty + Math.sin(th) * d0 * 0.7 + fall;
      const c = tint(rnd(i, 23));
      if (mat === "ice") line(x0, y0, x + Math.cos(th) * 5, y + Math.sin(th) * 5, 1.2, c, a);
      else mote(i, x, y, x0, y0, 0.8 + rnd(i, 24) * 1.6, c, a * (0.6 + 0.4 * rnd(i, 25)));
    }
  }
  ctx.globalCompositeOperation = "source-over";
};
