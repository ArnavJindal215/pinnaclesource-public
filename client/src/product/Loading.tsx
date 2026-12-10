import React, { useEffect, useRef, useState } from "react";
import { Mark } from "../design/Mark";
import { onPending } from "./api";
import { useReducedMotion } from "framer-motion";


const ss = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

const SCREEN_ANGLE = 0.4712;

const DEVELOP_MS = 1050;

export const Plate: React.FC<{ word?: string }> = ({ word = "PINNACLE" }) => {
  const cv = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = cv.current;
    const host = c?.parentElement;
    if (!c || !host) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const born = performance.now();

    let cover: Uint8ClampedArray | null = null;
    let solid: HTMLCanvasElement | null = null;
    let W = 0, H = 0;
    let ink = "#FFFFFF";
    let raf = 0;

    const build = () => {
      const w = host.clientWidth;
      if (w < 2) return;

      const chars = word.split("");
      const off0 = document.createElement("canvas").getContext("2d");
      if (!off0) return;

      const face = (px: number) => `800 ${px}px Archivo, system-ui, sans-serif`;
      const widthAt = (px: number) => {
        off0.font = face(px);
        return chars.reduce((t, ch) => t + off0.measureText(ch).width, 0)
             + px * 0.08 * (chars.length - 1);
      };
      let lo = 8, hi = 260;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (widthAt(mid) > w * 0.96) hi = mid; else lo = mid;
      }

      W = w;
      H = Math.round(lo * 1.34);

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
      c.style.width = W + "px";
      c.style.height = H + "px";

      const off = document.createElement("canvas");
      off.width = W; off.height = H;
      const oc = off.getContext("2d", { willReadFrequently: true });
      if (!oc) return;

      oc.font = face(lo);
      oc.fillStyle = "#fff";
      oc.textBaseline = "middle";
      const track = lo * 0.08;
      let x = (W - widthAt(lo)) / 2;
      for (const ch of chars) {
        oc.fillText(ch, x, H / 2);
        x += oc.measureText(ch).width + track;
      }
      cover = oc.getImageData(0, 0, W, H).data;

      ink = getComputedStyle(host).getPropertyValue("--gate-ink").trim() || "#FFFFFF";

      solid = document.createElement("canvas");
      solid.width = W; solid.height = H;
      const sc = solid.getContext("2d");
      if (sc) {
        sc.drawImage(off, 0, 0);
        sc.globalCompositeOperation = "source-in";
        sc.fillStyle = ink;
        sc.fillRect(0, 0, W, H);
      }
    };

    build();
    if (document.fonts?.ready) document.fonts.ready.then(build, () => {});
    const ro = new ResizeObserver(build);
    ro.observe(host);


    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (!cover || W < 2) return;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const dev = reduced ? 1 : ss(Math.min(1, (now - born) / DEVELOP_MS));

      const step = 20 - 16 * dev;

      const slack = (1 - dev) * (1 - dev);
      const t = now / 1000;
      const jx = slack * 7 * Math.sin(t * 13.1);
      const jy = slack * 5 * Math.sin(t * 9.7 + 2);

      const co = Math.cos(SCREEN_ANGLE), si = Math.sin(SCREEN_ANGLE);
      let aMin = Infinity, aMax = -Infinity, bMin = Infinity, bMax = -Infinity;
      for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) {
        const a = x * co + y * si, b = -x * si + y * co;
        if (a < aMin) aMin = a; if (a > aMax) aMax = a;
        if (b < bMin) bMin = b; if (b > bMax) bMax = b;
      }

      const rMax = step * (0.63 + 0.12 * dev);
      ctx.beginPath();
      for (let a = Math.floor(aMin / step) * step; a <= aMax; a += step) {
        for (let b = Math.floor(bMin / step) * step; b <= bMax; b += step) {
          const x = a * co - b * si, y = a * si + b * co;
          if (x < -step || y < -step || x > W + step || y > H + step) continue;

          const sx = (x - jx) | 0, sy = (y - jy) | 0;
          if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue;
          const alpha = cover[(sy * W + sx) * 4 + 3] / 255;
          if (alpha <= 0.02) continue;

          const tone = Math.min(1, alpha * (0.42 + 0.64 * dev));
          const rad = rMax * Math.sqrt(tone);
          if (rad < 0.12) continue;
          ctx.moveTo(x + rad, y);
          ctx.arc(x, y, rad, 0, 6.2832);
        }
      }
      ctx.fillStyle = ink;
      ctx.fill();

      const edge = ss((dev - 0.82) / 0.18);
      if (edge > 0 && solid) {
        ctx.save();
        ctx.globalAlpha = edge;
        ctx.globalCompositeOperation = "destination-out";
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = "source-over";
        ctx.drawImage(solid, 0, 0);
        ctx.restore();
      }
    };
    raf = requestAnimationFrame(draw);

    return () => { ro.disconnect(); cancelAnimationFrame(raf); };
  }, [word]);

  return (
    <div className="pn-plate">
      <Mark size={28} className="pn-plate-mark" />
      <canvas ref={cv} className="pn-plate-cv" aria-hidden="true" />
      <span className="pn-sr">{word}</span>
      <div className="pn-plate-rule" aria-hidden="true" />
    </div>
  );
};

const NOTES = ["Lighting the beacons", "Reading the omens", "Checking the record"];

const INTRO_MS = 1500;
const EXIT_MS = 380;

let quiet = false;
export const quietLoading = (on: boolean) => { quiet = on; };

export const LoadingGate: React.FC<{
  hold?: boolean;
}> = ({ hold = false }) => {
  const reduced = !!useReducedMotion();
  const [phase, setPhase] = useState<"idle" | "open" | "leaving">("idle");
  const openedAt = useRef(0);
  const close = useRef<ReturnType<typeof setTimeout> | null>(null);
  const remove = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holding = useRef(hold);
  holding.current = hold;

  const settle = useRef<(n: number) => void>(() => {});
  settle.current = (n: number) => {
    if (holding.current || (n > 0 && !quiet)) {
      if (close.current) { clearTimeout(close.current); close.current = null; }
      if (remove.current) { clearTimeout(remove.current); remove.current = null; }
      if (!openedAt.current) openedAt.current = Date.now();
      setPhase("open");
      return;
    }

    if (close.current || !openedAt.current) return;

    const shown = Date.now() - openedAt.current;
    const wait = reduced ? 0 : Math.max(0, INTRO_MS - shown);
    close.current = setTimeout(() => {
      close.current = null;
      openedAt.current = 0;
      setPhase(reduced ? "idle" : "leaving");
      if (!reduced) {
        remove.current = setTimeout(() => { remove.current = null; setPhase("idle"); }, EXIT_MS);
      }
    }, wait);
  };

  const pending = useRef(0);
  useEffect(() => onPending((n) => { pending.current = n; settle.current(n); }), []);

  const [note, setNote] = useState(0);
  useEffect(() => {
    if (phase !== "open" || reduced) return;
    const id = setInterval(() => setNote((n) => (n + 1) % NOTES.length), 1400);
    return () => clearInterval(id);
  }, [phase, reduced]);

  useEffect(() => { settle.current(pending.current); }, [hold]);

  useEffect(() => () => {
    if (close.current) clearTimeout(close.current);
    if (remove.current) clearTimeout(remove.current);
  }, []);

  if (phase === "idle") return null;

  return (
    <div className="pn pn-gate" data-leaving={phase === "leaving"}
         role="status" aria-live="polite" aria-busy="true">
      <div className="pn-gate-in">
        <Plate />
        <div className="pn-gate-foot">
          <span className="pn-mono pn-gate-imprint">Loading</span>
          <span className="pn-mono pn-gate-note" key={note}>
            {reduced ? NOTES[0] : NOTES[note]}
          </span>
        </div>
      </div>
    </div>
  );
};

export const Bars: React.FC<{ rows?: number; head?: boolean }> = ({ rows = 5, head = true }) => (
  <div aria-hidden="true">
    {head && (
      <>
        <span className="pn-skel" style={{ display: "block", width: "26%", height: 30, marginBottom: 14 }} />
        <span className="pn-skel" style={{ display: "block", width: "52%", height: 13, marginBottom: 34 }} />
      </>
    )}
    {Array.from({ length: rows }, (_, i) => (
      <span key={i} className="pn-skel"
            style={{
              display: "block", height: 58, marginBottom: 10, borderRadius: 3,
              opacity: 1 - i * 0.13,
            }} />
    ))}
  </div>
);

export const useBoot = (): boolean => {
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    let settled = false;
    const done = () => { if (!settled) { settled = true; setBooting(false); } };

    const fonts = (document as Document & { fonts?: { ready?: Promise<unknown> } }).fonts;
    if (fonts?.ready) fonts.ready.then(done, done);
    else done();

    const cap = setTimeout(done, 2600);
    return () => clearTimeout(cap);
  }, []);

  return booting;
};
