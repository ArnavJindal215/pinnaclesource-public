import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { SplitText } from "gsap/SplitText";
import { haptic } from "../product/haptics";
import { sfx } from "../product/sfx";
import { Pill, stillMotion } from "./parts";
import { buildGrid, hex, loadFigure, rgba } from "./titan";
import type { Grid, Src } from "./titan";

gsap.registerPlugin(SplitText);

const HADES = { id: "hades" as const, colour: "#3DFF8C", glow: "#B6FFD1" };
const GLYPHS = "{}[]()<>;:=+*/#%";
const EMBER = "226, 112, 63";
const HEX = "150, 112, 255";
const MONO = '500 15px "JetBrains Mono", ui-monospace, monospace';
const SPEED = 0.45;

type Phase = "wait" | "hades";

interface V { x: number; y: number }
interface Pt extends V { t: number }
interface Spark extends V { vx: number; vy: number; life: number; max: number; ch: string; hot: boolean }
interface Scar { a: V; b: V; life: number; long?: boolean }
interface Ember extends V { vx: number; vy: number; life: number; max: number; size: number }
type State = "rise" | "idle" | "scatter";
interface Body {
  g: Grid; x: number; y: number; state: State; t: number;
  eyes: number; flash: number; magic: number;
  fly: Float32Array; wait: Float32Array; home: Uint8Array;
}

const clip = (x0: number, y0: number, x1: number, y1: number, hw: number, hh: number): [number, number] | null => {
  let lo = 0;
  let hi = 1;
  const p = [x0 - x1, x1 - x0, y0 - y1, y1 - y0];
  const q = [x0 + hw, hw - x0, y0 + hh, hh - y0];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return null;
      continue;
    }
    const t = q[i] / p[i];
    if (p[i] < 0) {
      if (t > hi) return null;
      lo = Math.max(lo, t);
    } else {
      if (t < lo) return null;
      hi = Math.min(hi, t);
    }
  }
  return [lo, hi];
};

const stamp = (t: number) => (Math.abs(t - performance.now()) < 5000 ? t : performance.now());
const ease3 = (u: number) => 1 - Math.pow(1 - u, 3);

export const Olympus: React.FC = () => {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const spot = useRef<HTMLDivElement>(null);
  const fx = useRef<HTMLCanvasElement>(null);
  const hades = useRef<HTMLSpanElement>(null);
  const ask = useRef<HTMLSpanElement>(null);
  const cta = useRef<HTMLDivElement>(null);
  const [still] = useState(stillMotion);
  const [phase, setPhase] = useState<Phase>(still ? "hades" : "wait");

  useEffect(() => {
    const st = stage.current;
    const sp = spot.current;
    const cv = fx.current;
    const ctx = cv?.getContext("2d");
    if (!st || !sp || !cv || !ctx) return;

    let W = 0;
    let H = 0;
    let dpr = 1;
    let alive = true;
    let near = false;
    let begun = false;
    let raf = 0;
    let last = 0;
    let clock = 0;
    let freeze = 0;
    let clang = 0;
    let heat = 0;
    let cuts = 0;
    let body: Body | null = null;
    let src: Src | null = null;
    let swing: { a: V; b: V; t0: number } | null = null;
    const timers: number[] = [];
    const tweens: gsap.core.Animation[] = [];
    const sparks: Spark[] = [];
    const scars: Scar[] = [];
    const embers: Ember[] = [];
    const pts: Pt[] = [];
    const later = (ms: number, f: () => void) => { timers.push(window.setTimeout(f, ms)); };
    const keep = (t: gsap.core.Animation) => { tweens.push(t); return t; };

    const frameFor = (s: Src) => {
      const r = sp.getBoundingClientRect();
      const o = st.getBoundingClientRect();
      const fh = Math.max(60, Math.min(r.height, r.width / (s.w / s.h)));
      return { fh, cx: r.left - o.left + r.width / 2, bottom: r.top - o.top + r.height };
    };

    const make = (s: Src, risen: boolean): Body => {
      const at = frameFor(s);
      const g = buildGrid(HADES.id, s, at.fh, HADES.colour, HADES.glow, dpr);
      const n = g.cells.length;
      const b: Body = {
        g, x: at.cx - g.w / 2, y: at.bottom - g.h, state: risen ? "idle" : "rise", t: 0,
        eyes: risen ? 1 : 0, flash: 0, magic: 0,
        fly: new Float32Array(n * 4), wait: new Float32Array(n), home: new Uint8Array(n),
      };
      const spread = Math.max(180, g.w * 0.9);
      g.cells.forEach((c, i) => {
        b.fly[i * 4] = b.x + c.x + (Math.random() - 0.5) * spread;
        b.fly[i * 4 + 1] = H + 30 + Math.random() * H * 0.3;
        b.fly[i * 4 + 2] = (1 - c.y / g.h) * 1.08 + Math.random() * 0.43;
        b.fly[i * 4 + 3] = 0.84 + Math.random() * 0.48;
      });
      return b;
    };

    const fit = () => {
      const r = st.getBoundingClientRect();
      W = r.width;
      H = r.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      if (body && src && body.state === "idle") {
        const nb = make(src, true);
        nb.eyes = body.eyes;
        body = nb;
      }
      if (still) draw(performance.now());
    };

    const kick = (ux: number, uy: number, big: boolean) => {
      const hold = big ? 0.12 : 0.06;
      freeze = performance.now() + hold * 1000;
      const K = big ? 24 : 12;
      gsap.killTweensOf(cv);
      keep(gsap.timeline()
        .set(cv, { x: 0, y: 0 })
        .to(cv, { x: ux * K, y: uy * K, duration: 0.07, ease: "power3.out" }, hold)
        .to(cv, { x: 0, y: 0, duration: big ? 1.1 : 0.8, ease: "elastic.out(1, 0.32)" })
        .set(cv, { clearProps: "transform" }));
    };

    const burst = (a: V, b: V, n: V, count: number) => {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      for (let i = 0; i < count; i++) {
        const t = Math.random();
        const k = Math.random() < 0.5 ? 1 : -1;
        const f = 140 + Math.random() * 380;
        const along = (Math.random() - 0.5) * 320;
        const max = 0.45 + Math.random() * 0.45;
        sparks.push({
          x: a.x + dx * t, y: a.y + dy * t,
          vx: n.x * k * f + (dx / len) * along, vy: n.y * k * f + (dy / len) * along - 90,
          life: max, max, ch: GLYPHS[Math.floor(Math.random() * GLYPHS.length)], hot: Math.random() < 0.6,
        });
      }
    };

    const rise = (b: Body) => {
      b.state = "idle";
      b.t = 0;
      b.flash = 0.7;
      keep(gsap.to(b, { flash: 0, duration: 0.6, ease: "power2.out" }));
      keep(gsap.to(b, { eyes: 1, duration: 0.5, ease: "power2.out", delay: 0.15 }));
      haptic("heavy");
      later(1500, () => { if (!cuts && body === b && b.state === "idle") demo(b); });
    };

    const demo = (b: Body) => {
      const g = b.g;
      const s = Math.random() < 0.5 ? 1 : -1;
      swing = {
        a: { x: b.x - g.w * 0.25, y: b.y + g.h * (0.5 + s * 0.3) },
        b: { x: b.x + g.w * 1.25, y: b.y + g.h * (0.5 - s * 0.22) },
        t0: performance.now(),
      };
      wake();
    };

    const scatter = (b: Body, a: V, e: V) => {
      const g = b.g;
      cuts++;
      const len = Math.hypot(e.x - a.x, e.y - a.y) || 1;
      const u = { x: (e.x - a.x) / len, y: (e.y - a.y) / len };
      const n = { x: -u.y, y: u.x };
      const reach = Math.max(g.w, g.h);
      g.cells.forEach((c, i) => {
        const px = b.x + c.x;
        const py = b.y + c.y;
        const side = (px - a.x) * n.x + (py - a.y) * n.y;
        const k = side >= 0 ? 1 : -1;
        const close = Math.max(0, 1 - Math.abs(side) / (reach * 0.55));
        const f = (130 + Math.random() * 420) * (0.35 + close * 1.1);
        const along = (Math.random() - 0.5) * 200;
        const j = i * 4;
        b.fly[j] = px;
        b.fly[j + 1] = py;
        b.fly[j + 2] = n.x * k * f + u.x * along + (Math.random() - 0.5) * 70;
        b.fly[j + 3] = n.y * k * f + u.y * along - 30 - Math.random() * 70;
        b.wait[i] = 0.62 + Math.random() * 0.3 + (1 - close) * 0.12;
        b.home[i] = 0;
      });
      const cx = b.x + g.w / 2;
      const cy = b.y + g.h / 2;
      const L = (g.w + g.h) * 2;
      const hit = clip(a.x - cx - u.x * L, a.y - cy - u.y * L, a.x - cx + u.x * L, a.y - cy + u.y * L, g.w / 2, g.h / 2);
      if (hit) {
        const o = { x: a.x - u.x * L, y: a.y - u.y * L };
        const s0 = { x: o.x + 2 * u.x * L * hit[0], y: o.y + 2 * u.y * L * hit[0] };
        const s1 = { x: o.x + 2 * u.x * L * hit[1], y: o.y + 2 * u.y * L * hit[1] };
        const far = Math.max(g.w, g.h) * 0.8;
        const mid = { x: (s0.x + s1.x) / 2, y: (s0.y + s1.y) / 2 };
        scars.push({ a: s0, b: s1, life: 1 });
        scars.push({ a: { x: mid.x - u.x * far, y: mid.y - u.y * far }, b: { x: mid.x + u.x * far, y: mid.y + u.y * far }, life: 1, long: true });
        burst(s0, s1, n, 26);
      }
      b.state = "scatter";
      b.t = 0;
      b.flash = 1;
      b.eyes = 0;
      b.magic = 0;
      keep(gsap.to(b, { flash: 0, duration: 0.35, ease: "power2.out" }));
      kick(u.x, u.y, true);
      haptic("heavy");
      sfx.slice();
      later(560, () => { if (body === b && b.state === "scatter") sfx.gather(); });
    };

    const reform = (b: Body) => {
      b.state = "idle";
      b.t = 0;
      b.flash = 0.55;
      keep(gsap.to(b, { flash: 0, duration: 0.7, ease: "power2.out" }));
      keep(gsap.to(b, { eyes: 1, duration: 0.6, ease: "power2.out", delay: 0.1 }));
      kick(0, 1, false);
      haptic("tap");
      sfx.reform();
    };

    const step = (dt: number) => {
      clock += dt;
      const b = body;
      if (b) {
        b.t += dt;
        if (b.state === "scatter") {
          const g = b.g;
          let left = 0;
          let pulling = 0;
          for (let i = 0; i < g.cells.length; i++) {
            if (b.home[i]) continue;
            left++;
            const c = g.cells[i];
            const j = i * 4;
            const s = b.t - b.wait[i];
            if (s < 0) {
              const d = Math.pow(0.1, dt);
              b.fly[j + 2] *= d;
              b.fly[j + 3] = b.fly[j + 3] * d + 40 * dt;
            } else {
              pulling++;
              const hx = b.x + c.x;
              const hy = b.y + c.y;
              const dx = hx - b.fly[j];
              const dy = hy - b.fly[j + 1];
              const K = 50 + 520 * Math.min(1, s);
              const swirl = K * 0.9 * Math.max(0, 1 - s * 1.5);
              b.fly[j + 2] += (dx * K - dy * swirl) * dt;
              b.fly[j + 3] += (dy * K + dx * swirl) * dt;
              const damp = Math.exp(-1.7 * Math.sqrt(K) * dt);
              b.fly[j + 2] *= damp;
              b.fly[j + 3] *= damp;
              if (s > 0.3 && Math.abs(dx) < 0.7 && Math.abs(dy) < 0.7 && Math.hypot(b.fly[j + 2], b.fly[j + 3]) < 14) {
                b.home[i] = 1;
                continue;
              }
            }
            b.fly[j] += b.fly[j + 2] * dt;
            b.fly[j + 1] += b.fly[j + 3] * dt;
          }
          const want = left ? Math.min(1, pulling / left + 0.15) * Math.min(1, left / (g.cells.length * 0.08)) : 0;
          b.magic += (want - b.magic) * Math.min(1, dt * 7);
          if (!left || b.t > 3.6) reform(b);
        } else {
          b.magic *= Math.pow(0.02, dt);
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life -= dt;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        s.vx *= 0.97;
        s.vy = s.vy * 0.97 + H * 0.8 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
      }
      for (let i = scars.length - 1; i >= 0; i--) {
        scars[i].life -= dt / (scars[i].long ? 0.36 : 0.5);
        if (scars[i].life <= 0) scars.splice(i, 1);
      }
      heat += dt * 24 * Math.min(1, 0.3 + W / 1400);
      while (heat >= 1 && embers.length < 90) {
        heat -= 1;
        const max = 2.4 + Math.random() * 2.2;
        embers.push({
          x: Math.random() * W, y: H + 6, vx: (Math.random() - 0.5) * 24, vy: -(36 + Math.random() * 90),
          life: max, max, size: 0.7 + Math.random() * 1.6,
        });
      }
      heat = Math.min(heat, 1);
      for (let i = embers.length - 1; i >= 0; i--) {
        const e = embers[i];
        e.life -= dt;
        if (e.life <= 0 || e.y < -10) {
          embers.splice(i, 1);
          continue;
        }
        e.x += (e.vx + Math.sin(clock * 1.7 + i) * 14) * dt;
        e.y += e.vy * dt;
      }
    };

    const line = (a: V, b: V) => {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    };

    const drawMagic = (b: Body) => {
      const g = b.g;
      const m = b.magic;
      if (m < 0.01) return;
      const cx = b.x + g.w / 2;
      const cy = b.y + g.h * 0.46;
      const R = Math.max(g.w, g.h) * 0.36;
      ctx.save();
      ctx.globalAlpha = m;
      const veil = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 2.4);
      veil.addColorStop(0, "rgba(0, 0, 0, 0.92)");
      veil.addColorStop(0.35, "rgba(4, 2, 8, 0.7)");
      veil.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = veil;
      ctx.fillRect(cx - R * 2.4, cy - R * 2.4, R * 4.8, R * 4.8);
      ctx.lineCap = "round";
      ctx.shadowColor = `rgb(${HEX})`;
      ctx.shadowBlur = 14;
      for (let k = 0; k < 3; k++) {
        const r = R * (0.42 + k * 0.2) * (1.08 - m * 0.08);
        const a0 = clock * (k % 2 ? -1.6 : 2.2) + k * 2.1;
        ctx.strokeStyle = `rgba(${HEX}, ${0.55 - k * 0.14})`;
        ctx.lineWidth = 1.4 - k * 0.3;
        for (let q = 0; q < 3; q++) {
          ctx.beginPath();
          ctx.arc(cx, cy, r, a0 + q * 2.094, a0 + q * 2.094 + 0.9 - k * 0.18);
          ctx.stroke();
        }
      }
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1;
      const every = Math.max(6, Math.floor(g.cells.length / 70));
      for (let i = 0; i < g.cells.length; i += every) {
        if (b.home[i] || b.t < b.wait[i]) continue;
        const j = i * 4;
        const x = b.fly[j];
        const y = b.fly[j + 1];
        const dx = cx - x;
        const dy = cy - y;
        ctx.strokeStyle = `rgba(${HEX}, 0.2)`;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + dx * 0.5 - dy * 0.35, y + dy * 0.5 + dx * 0.35, cx, cy);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawBody = (b: Body) => {
      const g = b.g;
      const bob = b.state === "idle" ? Math.sin(clock * 1.3) * 3 : 0;
      const bx = b.x;
      const by = b.y + bob;
      const fx2 = b.x + g.w / 2;
      const fy = b.y + g.h;
      const R = Math.max(g.w * 0.7, 160);
      const glow = ctx.createRadialGradient(fx2, fy, 0, fx2, fy, R);
      const hue = hex(HADES.colour);
      glow.addColorStop(0, rgba(hue, b.state === "rise" ? 0.12 : 0.2 * (1 - b.magic * 0.7)));
      glow.addColorStop(1, rgba(hue, 0));
      ctx.globalAlpha = 1;
      ctx.fillStyle = glow;
      ctx.save();
      ctx.translate(fx2, fy);
      ctx.scale(1, 0.16);
      ctx.translate(-fx2, -fy);
      ctx.beginPath();
      ctx.arc(fx2, fy, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (b.state === "rise") {
        ctx.font = g.font;
        let pending = false;
        g.cells.forEach((c, i) => {
          const u = (b.t - b.fly[i * 4 + 2]) / b.fly[i * 4 + 3];
          if (u < 1) pending = true;
          if (u <= 0) return;
          const k = Math.min(1, u);
          const sx = b.fly[i * 4];
          const sy = b.fly[i * 4 + 1];
          const ex = 0.5 - Math.cos(Math.PI * k) / 2;
          ctx.globalAlpha = Math.min(1, u * 2.5);
          ctx.fillStyle = k < 1 && c.k !== 8 ? `rgb(${EMBER})` : g.tones[c.k];
          ctx.fillText(c.g, sx + (b.x + c.x - sx) * ex, sy + (b.y + c.y - sy) * ease3(k));
        });
        ctx.globalAlpha = 1;
        if (!pending) rise(b);
        return;
      }

      if (b.state === "scatter") {
        drawMagic(b);
        ctx.font = g.font;
        const hot = b.flash;
        g.cells.forEach((c, i) => {
          if (b.home[i]) {
            ctx.globalAlpha = 1;
            ctx.fillStyle = g.tones[c.k];
            ctx.fillText(c.g, bx + c.x, b.y + c.y);
            return;
          }
          const s = b.t - b.wait[i];
          const j = i * 4;
          if (s < 0) {
            ctx.globalAlpha = 0.55 + 0.45 * Math.min(1, -s / b.wait[i]);
            ctx.fillStyle = hot > 0.3 ? "#F4FFF8" : g.tones[c.k];
          } else {
            ctx.globalAlpha = 0.85;
            ctx.fillStyle = s < 0.45 ? `rgb(${HEX})` : g.tones[c.k];
          }
          ctx.fillText(c.g, b.fly[j], b.fly[j + 1]);
        });
        ctx.globalAlpha = 1;
        return;
      }

      if (b.magic > 0.01) drawMagic(b);
      ctx.drawImage(g.sprite, bx, by, g.w, g.h);
      const s = (b.t % 4.2) / 1.6;
      if (s < 1) {
        const band = Math.max(g.ch * 3, g.h * 0.07);
        const y0 = Math.max(0, s * (g.h + band) - band);
        const y1 = Math.min(g.h, s * (g.h + band));
        if (y1 > y0) {
          const k = g.bright.height / g.h;
          ctx.globalAlpha = 0.32;
          ctx.drawImage(g.bright, 0, y0 * k, g.bright.width, (y1 - y0) * k, bx, by + y0, g.w, y1 - y0);
        }
      }
      if (b.flash > 0.01) {
        ctx.globalAlpha = b.flash;
        ctx.drawImage(g.bright, bx, by, g.w, g.h);
      }
      ctx.globalAlpha = 1;
      if (b.eyes > 0.01) {
        const glowC = hex(HADES.glow);
        ctx.save();
        ctx.shadowColor = HADES.glow;
        ctx.shadowBlur = Math.max(6, g.ch * 2.4);
        ctx.fillStyle = rgba([255, 255, 255].map((v, j) => Math.round((v + glowC[j]) / 2)), (0.86 + 0.14 * Math.sin(clock * 1.6)) * b.eyes);
        for (const e of g.eyes) {
          ctx.beginPath();
          ctx.arc(bx + e.x, by + e.y, e.r * (1 + 0.6 * (1 - b.eyes)), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    };

    function draw(now: number) {
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx!.clearRect(0, 0, W, H);
      const c = ctx!;
      c.fillStyle = `rgb(${EMBER})`;
      for (const e of embers) {
        c.globalAlpha = Math.min(1, (e.life / e.max) * 1.4) * 0.7;
        c.beginPath();
        c.arc(e.x, e.y, e.size, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
      c.textAlign = "center";
      c.textBaseline = "middle";
      if (body) drawBody(body);
      c.font = MONO;
      for (const s of sparks) {
        c.globalAlpha = Math.max(0, s.life / s.max);
        c.fillStyle = s.hot ? `rgb(${EMBER})` : "#F2F1EE";
        c.fillText(s.ch, s.x, s.y);
      }
      c.lineCap = "round";
      c.lineJoin = "round";
      for (const s of scars) {
        const k = Math.max(0, s.life);
        if (s.long) {
          const dx = s.b.x - s.a.x;
          const dy = s.b.y - s.a.y;
          const d = Math.hypot(dx, dy) || 1;
          const off = (1 - k) * 18;
          const ox = (-dy / d) * off;
          const oy = (dx / d) * off;
          const grad = c.createLinearGradient(s.a.x, s.a.y, s.b.x, s.b.y);
          grad.addColorStop(0, "rgba(255, 247, 240, 0)");
          grad.addColorStop(0.5, "rgba(255, 247, 240, 1)");
          grad.addColorStop(1, "rgba(255, 247, 240, 0)");
          c.strokeStyle = grad;
          c.globalAlpha = k;
          c.lineWidth = 1.2 + k * 1.8;
          line({ x: s.a.x + ox, y: s.a.y + oy }, { x: s.b.x + ox, y: s.b.y + oy });
          if (off > 0.5) line({ x: s.a.x - ox, y: s.a.y - oy }, { x: s.b.x - ox, y: s.b.y - oy });
          continue;
        }
        c.globalAlpha = k * 0.45;
        c.strokeStyle = `rgb(${EMBER})`;
        c.lineWidth = 7 * k;
        line(s.a, s.b);
        c.globalAlpha = k;
        c.strokeStyle = "#FFF7F0";
        c.lineWidth = 1 + 2.4 * k;
        line(s.a, s.b);
      }
      while (pts.length && now - pts[0].t > 130) pts.shift();
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const k = 1 - (now - b.t) / 130;
        if (k <= 0) continue;
        const v = Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1, b.t - a.t);
        const hot = Math.min(1, Math.max(0.2, v / 1.1));
        c.globalAlpha = k * hot * 0.35;
        c.strokeStyle = `rgb(${EMBER})`;
        c.lineWidth = (3 + 9 * k) * hot;
        line(a, b);
        c.globalAlpha = k * hot;
        c.strokeStyle = "#FFF7F0";
        c.lineWidth = (0.8 + 3.2 * k) * hot;
        line(a, b);
      }
      c.globalAlpha = 1;
    }

    const frame = (now: number) => {
      raf = 0;
      if (!alive) return;
      let dt = last ? Math.min(0.033, (now - last) / 1000) : 0;
      last = now;
      if (swing) {
        const u = Math.min(1, (now - swing.t0) / 150);
        const e = 1 - (1 - u) * (1 - u);
        pts.push({ x: swing.a.x + (swing.b.x - swing.a.x) * e, y: swing.a.y + (swing.b.y - swing.a.y) * e, t: now });
        if (u >= 1 && body) {
          const s = swing;
          swing = null;
          if (body.state === "idle") scatter(body, s.a, s.b);
        }
      }
      if (now < freeze) dt = 0;
      step(dt);
      draw(now);
      if (near) raf = requestAnimationFrame(frame);
    };
    function wake() {
      if (raf || !near || !alive || still) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    }

    const at = (e: PointerEvent): Pt => {
      const r = st.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top, t: stamp(e.timeStamp) };
    };
    const swipe = (a: Pt, b: Pt) => {
      const h = body;
      const dt = b.t - a.t;
      if (!h || h.state !== "idle" || swing || dt <= 0 || dt > 90) return;
      if (Math.hypot(b.x - a.x, b.y - a.y) / dt < SPEED || performance.now() - clang < 260) return;
      const cx = h.x + h.g.w / 2;
      const cy = h.y + h.g.h / 2;
      if (!clip(a.x - cx, a.y - cy, b.x - cx, b.y - cy, h.g.w * 0.4, h.g.h * 0.42)) return;
      clang = performance.now();
      scatter(h, a, b);
    };
    let held = false;
    const move = (e: PointerEvent) => {
      if (!body || (e.pointerType !== "mouse" && !held)) return;
      const list = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [];
      for (const ev of list.length ? list : [e]) {
        const p = at(ev);
        const prev = pts[pts.length - 1];
        pts.push(p);
        if (prev) swipe(prev, p);
      }
      if (pts.length > 64) pts.splice(0, pts.length - 64);
      wake();
    };
    const press = (e: PointerEvent) => {
      held = true;
      pts.length = 0;
      pts.push(at(e));
      wake();
    };
    const up = () => { held = false; };
    const gone = () => {
      held = false;
      pts.length = 0;
    };

    const begin = () => {
      if (begun || still || !near || !src) return;
      begun = true;
      body = make(src, false);
      setPhase("hades");
      wake();
    };

    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(st);
    ro.observe(sp);

    const fonts = document.fonts ? document.fonts.ready.catch(() => undefined) : Promise.resolve();
    void Promise.all([fonts, loadFigure(HADES.id)]).then(([, s]) => {
      if (!alive || !s) return;
      src = s;
      if (still) {
        body = make(s, true);
        draw(performance.now());
        return;
      }
      begin();
    });

    st.addEventListener("pointermove", move);
    st.addEventListener("pointerdown", press);
    st.addEventListener("pointerup", up);
    st.addEventListener("pointercancel", gone);
    st.addEventListener("pointerleave", gone);

    const io = new IntersectionObserver(([e]) => {
      near = e.isIntersecting;
      if (e.intersectionRatio >= 0.45) begin();
      wake();
    }, { threshold: [0, 0.2, 0.45, 0.8, 1] });
    io.observe(st);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      timers.forEach((t) => window.clearTimeout(t));
      tweens.forEach((t) => t.kill());
      io.disconnect();
      ro.disconnect();
      st.removeEventListener("pointermove", move);
      st.removeEventListener("pointerdown", press);
      st.removeEventListener("pointerup", up);
      st.removeEventListener("pointercancel", gone);
      st.removeEventListener("pointerleave", gone);
      gsap.killTweensOf(cv);
      gsap.set(cv, { clearProps: "transform" });
    };
  }, [still]);

  useLayoutEffect(() => {
    const word = hades.current;
    if (phase !== "hades" || still || !word) return;
    const split = SplitText.create(word, { type: "chars", charsClass: "as-hch" });
    const tl = gsap.timeline();
    tl.from(ask.current, { y: 18, autoAlpha: 0, duration: 0.9, ease: "expo.out" }, 0.9)
      .from(split.chars, { yPercent: 60, opacity: 0, filter: "blur(14px)", duration: 1.3, ease: "expo.out", stagger: 0.07 }, 1.15)
      .from(cta.current, { y: 20, autoAlpha: 0, duration: 0.9, ease: "expo.out" }, 1.9);
    return () => {
      tl.kill();
      split.revert();
    };
  }, [phase, still]);

  return (
    <section ref={root} className="as-oly" id="tartarus" aria-labelledby="as-oly-h">
      <div ref={stage} className="as-oly__stage" data-phase={phase} data-still={still || undefined}>
        <canvas ref={fx} className="as-oly__fx" aria-hidden="true" />
        <div ref={spot} className="as-oly__spot" aria-hidden="true" />
        <div className="as-oly__ui as-pad">
          <p className="as-label as-oly__tag">(Tartarus)</p>
          <div className="as-oly__end">
            <h2 id="as-oly-h" className="as-oly__ask">
              <span ref={ask} className="as-oly__can">Can you beat</span>
              <span ref={hades} className="as-oly__hades">Hades?</span>
            </h2>
            <div ref={cta} className="as-oly__cta"><Pill to="/auth?mode=signup" size="lg" arrow>Start climbing</Pill></div>
          </div>
        </div>
      </div>
    </section>
  );
};

export const OLYMPUS_CSS = `
.as-oly { position: relative; }
.as-oly__stage {
  position: relative; height: clamp(640px, 100svh, 1000px); overflow: hidden; isolation: isolate;
  touch-action: pan-y; user-select: none; -webkit-user-select: none; border-block: 1px solid var(--line);
}
.as-oly__stage::before {
  content: ""; position: absolute; inset: 0; z-index: 0; pointer-events: none;
  background: radial-gradient(60% 42% at 66% 112%, rgba(226, 112, 63, 0.26) 0%, rgba(226, 112, 63, 0.05) 50%, transparent 74%);
  opacity: 0.55; transition: opacity 1.8s ease;
}
.as-oly__stage[data-phase="hades"]::before { opacity: 1; }
.as-oly__fx { position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; pointer-events: none; }
.as-oly__spot { position: absolute; right: var(--pad); top: 13%; bottom: 7%; width: 55%; pointer-events: none; }
.as-oly__ui {
  position: absolute; inset: 0; z-index: 2; display: flex; flex-direction: column; justify-content: space-between;
  padding-top: clamp(92px, 12vh, 140px); padding-bottom: clamp(44px, 8vh, 88px); pointer-events: none;
}
.as-oly__tag { color: var(--faint); }
.as-oly__end { visibility: hidden; }
.as-oly__stage[data-phase="hades"] .as-oly__end { visibility: visible; }
.as-oly__ask { font-size: clamp(26px, 2.6vw, 40px); font-weight: 500; letter-spacing: -0.03em; line-height: 1.1; }
.as-oly__can { display: block; }
.as-oly__hades {
  display: block; margin: 2px 0 0 -0.04em; padding-bottom: 0.06em;
  font-size: clamp(84px, 10.5vw, 196px); font-weight: 600; letter-spacing: -0.055em; line-height: 0.95; color: #F1EBE4;
}
.as-oly__hades .as-hch {
  background: linear-gradient(180deg, #F4EFE9 22%, #B6FFD1 68%, #3DFF8C 100%);
  -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent;
}
.as-oly__cta { margin-top: clamp(24px, 3vw, 38px); pointer-events: auto; }
@media (max-width: 899px) {
  .as-oly__stage { height: clamp(640px, 94svh, 820px); }
  .as-oly__spot { left: var(--pad); right: var(--pad); width: auto; top: 12%; bottom: auto; height: 46%; }
  .as-oly__ui { padding-top: 84px; padding-bottom: 36px; }
  .as-oly__end { text-align: center; }
  .as-oly__hades { font-size: clamp(72px, 22vw, 120px); margin-left: 0; }
}
`;
