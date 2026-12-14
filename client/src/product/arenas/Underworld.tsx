import React, { useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Walls } from "./Walls";
import "./tartarus.css";

export type Weather = "fire" | "ice" | "storm" | "stone" | "void" | "code";

type RGB = [number, number, number];
const rgb = (c: string): RGB => {
  const n = parseInt(c.replace("#", "").slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t) as RGB;
const GLYPHS = "abcdefghijklmnopqrstuvwxyz{}[]()<>=+-*/:;#_.0123456789";

let realms = 0;

type Mote = { x: number; y: number; z: number; v: number; r: number; ph: number; kx: number; ky: number; a: number; d: number; ch: string; big: boolean };

export const Underworld: React.FC<{
  colour: string; glow: string; bg: string;
  weather?: Weather;
  rush?: number; dir?: 1 | -1;
  source?: React.RefObject<HTMLElement | null>;
  dense?: number;
  walls?: number;
  heat?: number;
  className?: string;
}> = ({ colour, glow, bg, weather = "fire", rush = 0, dir = 1, source, dense = 1, walls = 0, heat = 0, className }) => {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLCanvasElement>(null);
  const tone = useRef({ c: rgb(colour), g: rgb(glow) });
  const want = useRef({ c: rgb(colour), g: rgb(glow) });
  const warp = useRef(reduced ? 1 : 9);
  const lastRush = useRef(rush);
  const kind = useRef(weather);
  const hot = useRef(heat);
  want.current = { c: rgb(colour), g: rgb(glow) };
  kind.current = weather;
  hot.current = heat;

  useEffect(() => {
    realms++;
    document.body.setAttribute("data-realm", "");
    return () => { realms--; if (!realms) document.body.removeAttribute("data-realm"); };
  }, []);

  useEffect(() => {
    if (rush === lastRush.current || reduced) return;
    lastRush.current = rush;
    warp.current = dir > 0 ? 7 : -5;
  }, [rush, dir, reduced]);

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let w = 0, h = 0, raf = 0, alive = true, prev = performance.now();
    const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
    const flashes: { x: number; y: number; t: number }[] = [];
    const sky = { at: performance.now() + 2500, t: -1e9, x: 0, seed: 0 };
    let motes: Mote[] = [];
    let was = kind.current;

    const falls = () => kind.current === "ice" || kind.current === "stone";
    const spawn = (m: Mote, fresh: boolean) => {
      const k = kind.current;
      m.z = 0.2 + Math.pow(Math.random(), 1.6) * 0.8;
      m.ph = Math.random() * 6.28;
      m.kx = 0; m.ky = 0;
      m.big = k === "stone" && Math.random() < 0.06;
      m.ch = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      if (k === "void") {
        m.a = Math.random() * 6.28;
        m.d = fresh ? 40 + Math.random() * Math.hypot(w, h) * 0.55 : Math.hypot(w, h) * (0.45 + Math.random() * 0.15);
        m.v = 0.04 + m.z * 0.14;
        m.r = 0.5 + m.z * 1.6;
        m.x = w / 2 + Math.cos(m.a) * m.d; m.y = h * 0.55 + Math.sin(m.a) * m.d * 0.6;
        return;
      }
      const src = source?.current?.getBoundingClientRect();
      const fromFig = (k === "fire" || k === "code") && !!src && src.width > 0 && Math.random() < 0.4;
      if (fromFig && src) {
        m.x = src.left + src.width * (0.2 + Math.random() * 0.6);
        m.y = src.top + src.height * (0.25 + Math.random() * 0.75);
        m.z = Math.max(m.z, 0.55);
      } else {
        m.x = Math.random() * (k === "storm" ? w * 1.3 : w) - (k === "storm" ? w * 0.3 : 0);
        m.y = fresh ? Math.random() * h : falls() ? -10 - Math.random() * 40 : h + 10 + Math.random() * 40;
      }
      m.v = k === "ice" ? 5 + m.z * 13 : k === "stone" ? (m.big ? 120 + m.z * 160 : 16 + m.z * 34)
        : k === "storm" ? 14 + m.z * 30 : k === "code" ? 7 + m.z * 14 : 10 + m.z * 26 + Math.random() * 8;
      m.r = k === "ice" ? 0.8 + m.z * 2.2 : m.big ? 1.6 + Math.random() * 1.6 : 0.5 + m.z * 1.7;
    };
    const size = () => {
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      const count = Math.round((w < 700 ? 80 : 170) * dense * (kind.current === "code" ? 0.55 : 1));
      motes = Array.from({ length: count }, () => { const m = {} as Mote; spawn(m, true); return m; });
    };

    const bolt = (x0: number, seed: number) => {
      const pts: [number, number][] = [[x0, -10]];
      let x = x0, y = -10, s = seed;
      const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
      while (y < h * 0.62) { y += 18 + r() * 34; x += (r() - 0.5) * 60; pts.push([x, y]); }
      return pts;
    };

    const frame = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const t = now / 1000;
      const k = kind.current;
      if (k !== was) { was = k; for (const m of motes) spawn(m, true); }
      const ease = 1 - Math.exp(-dt * 1.6);
      tone.current = { c: mix(tone.current.c, want.current.c, ease), g: mix(tone.current.g, want.current.g, ease) };
      warp.current += (1 - warp.current) * (1 - Math.exp(-dt * 2.1));
      ptr.x += (ptr.tx - ptr.x) * (1 - Math.exp(-dt * 3));
      ptr.y += (ptr.ty - ptr.y) * (1 - Math.exp(-dt * 3));
      const W = warp.current * (1 + hot.current * 1.4);
      const streak = Math.abs(warp.current) > 1.6;
      const [cr, cg, cb] = tone.current.c;
      const [gr, gg, gb] = mix(tone.current.g, [255, 255, 255], k === "ice" ? 0.45 : 0.25);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";

      if (k === "storm" && !reduced) {
        if (now > sky.at) { sky.t = now; sky.x = w * (0.15 + Math.random() * 0.7); sky.seed = Math.floor(Math.random() * 1e5); sky.at = now + 4200 + Math.random() * 5200; }
        const age = (now - sky.t) / 900;
        if (age >= 0 && age < 1) {
          const f = age < 0.08 ? 1 : age < 0.16 ? 0.35 : age < 0.24 ? 0.8 : (1 - age);
          ctx.fillStyle = `rgba(${gr | 0},${gg | 0},${gb | 0},${(0.07 * f).toFixed(3)})`;
          ctx.fillRect(0, 0, w, h);
          const pts = bolt(sky.x, sky.seed);
          ctx.strokeStyle = `rgba(${gr | 0},${gg | 0},${gb | 0},${(0.5 * f).toFixed(3)})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
          ctx.stroke();
        }
      }

      for (const f of flashes) {
        const age = (now - f.t) / 700;
        if (age > 1) continue;
        const rad = 60 + age * 340;
        const g2 = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, rad);
        g2.addColorStop(0, `rgba(${gr | 0},${gg | 0},${gb | 0},${(0.3 * (1 - age)).toFixed(3)})`);
        g2.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g2;
        ctx.fillRect(f.x - rad, f.y - rad, rad * 2, rad * 2);
      }
      while (flashes.length && now - flashes[0].t > 700) flashes.shift();

      if (k === "code") ctx.font = "500 11px 'JetBrains Mono', monospace";
      for (const m of motes) {
        let vx = 0, vy = 0;
        if (!reduced) {
          if (k === "void") {
            m.a += m.v * W * dt;
            m.d -= (6 + m.z * 10) * Math.abs(W) * dt;
            if (m.d < 24) spawn(m, false);
            const nx = w / 2 + Math.cos(m.a) * m.d, ny = h * 0.55 + Math.sin(m.a) * m.d * 0.6;
            vx = (nx - m.x) / Math.max(dt, 1e-3); vy = (ny - m.y) / Math.max(dt, 1e-3);
            m.x = nx; m.y = ny;
          } else {
            const down = falls();
            vy = (down ? 1 : -1) * m.v * (down ? Math.abs(W) : W);
            vx = k === "storm" ? m.v * 1.6 * Math.abs(W) : Math.sin(t * (k === "ice" ? 0.5 : 0.7) + m.ph) * (k === "ice" ? 20 : 7) * m.z;
            m.x += vx * dt + m.kx * dt;
            m.y += vy * dt + m.ky * dt;
            if (k === "code" && Math.random() < dt * 0.6) m.ch = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
          }
          m.kx *= 1 - Math.min(1, dt * 2.5);
          m.ky *= 1 - Math.min(1, dt * 2.5);
          if (k !== "void" && (m.y < -60 || m.y > h + 70 || m.x < -40 || m.x > w + 40)) {
            spawn(m, false);
            if (k !== "storm" && !falls() && W < 0) m.y = -10 - Math.random() * 30;
          }
        }
        const px = m.x + ptr.x * 18 * m.z, py = m.y + ptr.y * 10 * m.z;
        const low = falls() ? 0.55 + 0.45 * Math.min(1, Math.max(0, 1 - (py / h) * 0.5)) : 0.35 + 0.65 * Math.min(1, Math.max(0, py / h));
        const flick = 0.65 + 0.35 * Math.sin(t * (1.4 + m.z * 2) + m.ph * 3);
        const a = (0.18 + 0.62 * m.z) * flick * low * (k === "ice" ? 0.8 : 1);
        const near = m.z > 0.6 || m.big;
        const col = near || k === "ice" ? `${gr | 0},${gg | 0},${gb | 0}` : `${cr | 0},${cg | 0},${cb | 0}`;
        if (k === "code") {
          ctx.fillStyle = `rgba(${col},${(a * 0.8).toFixed(3)})`;
          ctx.fillText(m.ch, px, py);
          continue;
        }
        if (streak || k === "storm" || (m.big && !reduced)) {
          const sp = Math.hypot(vx, vy) || 1;
          const len = streak ? m.v * Math.abs(warp.current) * 0.06 : k === "storm" ? 6 + m.z * 10 : 8;
          ctx.strokeStyle = `rgba(${col},${(a * (streak ? 0.7 : 0.9)).toFixed(3)})`;
          ctx.lineWidth = m.r;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - (vx / sp) * len, py - (vy / sp) * len);
          ctx.stroke();
          if (!m.big) continue;
        }
        if (near) {
          ctx.fillStyle = `rgba(${cr | 0},${cg | 0},${cb | 0},${(a * (k === "ice" ? 0.1 : 0.16)).toFixed(3)})`;
          ctx.beginPath(); ctx.arc(px, py, m.r * 4, 0, 6.2832); ctx.fill();
        }
        ctx.fillStyle = `rgba(${col},${a.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(px, py, m.r, 0, 6.2832); ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
      if (!reduced || flashes.length) raf = requestAnimationFrame(frame);
    };

    const move = (e: PointerEvent) => {
      ptr.tx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      ptr.ty = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    };
    const impact = (e: Event) => {
      const d = (e as CustomEvent<{ x: number; y: number }>).detail;
      if (!d) return;
      flashes.push({ x: d.x, y: d.y, t: performance.now() });
      for (const m of motes) {
        const dx = m.x - d.x, dy = m.y - d.y, dd = Math.hypot(dx, dy);
        if (dd < 260 && dd > 1) { const p = (1 - dd / 260) * 240; m.kx += (dx / dd) * p; m.ky += (dy / dd) * p; }
      }
      if (reduced) { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); }
    };
    const vis = () => { if (!document.hidden && alive) { prev = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); } else cancelAnimationFrame(raf); };

    size();
    const ro = new ResizeObserver(size);
    ro.observe(cv);
    window.addEventListener("pointermove", move);
    window.addEventListener("pn-impact", impact);
    document.addEventListener("visibilitychange", vis);
    raf = requestAnimationFrame(frame);
    return () => {
      alive = false; cancelAnimationFrame(raf); ro.disconnect();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pn-impact", impact);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [reduced, source, dense]);

  const tint = { ["--uw-c" as string]: colour, ["--uw-g" as string]: glow, ["--uw-bg" as string]: bg, ["--uw-heat" as string]: heat } as React.CSSProperties;
  return (
    <>
      <div className={`pn-uw${className ? ` ${className}` : ""}`} data-weather={weather} aria-hidden="true" style={tint}>
        <AnimatePresence initial={false}>
          <motion.i key={colour} className="pn-uw-cast" style={tint} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    transition={{ duration: 1.2, ease: "easeInOut" }} />
        </AnimatePresence>
        {walls > 0 && <Walls colour={colour} band={walls} className="pn-uw-walls" />}
        <i className="pn-uw-fog pn-uw-fog--a" />
        <i className="pn-uw-fog pn-uw-fog--b" />
        <canvas ref={ref} className="pn-uw-ash" />
        <i className="pn-uw-under" />
        <i className="pn-uw-vignette" />
      </div>
      <i className="pn-uw-grain" aria-hidden="true" />
    </>
  );
};
