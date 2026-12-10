import React, { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { clamp01 } from "./atlas";

export type Pose = {
  x: number; y: number; size: number; alpha: number; slip?: number;
  rot?: number;
  clip?: number;
  live?: boolean;
};

type Claim = () => { pose: Pose; w: number } | null;

const claims = new Map<string, React.MutableRefObject<Claim>>();
let wake: (() => void) | null = null;

export function useCompanion(id: string, fn: Claim) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    claims.set(id, ref);
    wake?.();
    return () => {
      claims.delete(id);
      wake?.();
    };
  }, [id]);
}

export function presence(el: Element | null | undefined) {
  if (!el) return 0;
  const r = el.getBoundingClientRect();
  const vh = window.innerHeight;
  return Math.min(clamp01((vh - r.top) / vh), 1 - clamp01((vh - r.bottom) / vh));
}

export function held(el: Element | null | undefined) {
  const stage = el?.closest(".as-pin__stage");
  return stage ? -stage.getBoundingClientRect().top : 0;
}

const FOOTWALL = "M3 29 H29 V16.5 L3 23.5 Z";
const HANGING = "M6 19.5 L29 13 V3 L6 10 Z";
const UX = 0.962;
const UY = -0.272;
const NX = -0.272;
const NY = -0.962;

export const Companion: React.FC = () => {
  const reduce = useReducedMotion();
  const host = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const foot = useRef<SVGPathElement>(null);
  const hang = useRef<SVGPathElement>(null);
  const ring = useRef<HTMLSpanElement>(null);
  const kick = useRef<() => void>(() => {});
  const st = useRef({ x: 0, y: 0, size: 0, a: 0, slip: 0, vslip: 0, near: 0 });
  const ptr = useRef({ x: -9999, y: -9999 });

  useEffect(() => {
    if (reduce) return;
    const root = document.documentElement;
    root.dataset.companion = "on";
    let raf = 0;
    let still = 0;

    const target = (): Pose | null => {
      let tw = 0;
      let x = 0;
      let y = 0;
      let size = 0;
      let a = 0;
      let sl = 0;
      let rot = 0;
      let clip: number | undefined;
      let clipW = 0;
      let live = false;
      claims.forEach((ref) => {
        const c = ref.current();
        if (!c || c.w <= 0) return;
        tw += c.w;
        x += c.pose.x * c.w;
        y += c.pose.y * c.w;
        size += c.pose.size * c.w;
        a += c.pose.alpha * c.w;
        sl += (c.pose.slip ?? 0) * c.w;
        rot += (c.pose.rot ?? 0) * c.w;
        if (c.pose.clip !== undefined && c.w > clipW) { clip = c.pose.clip; clipW = c.w; }
        if (c.pose.live) live = true;
      });
      return tw > 1e-4 ? { x: x / tw, y: y / tw, size: size / tw, alpha: a / tw, slip: sl / tw, rot: rot / tw, clip, live } : null;
    };

    const step = () => {
      raf = 0;
      const s = st.current;
      const t = target();
      const el = host.current;
      if (!el) return;
      if (t) {
        s.x = t.x; s.y = t.y; s.size = t.size; s.a = t.alpha;
      } else {
        s.a = 0;
      }

      const p = ptr.current;
      const dx = p.x - s.x;
      const dy = p.y - s.y;
      const reach = s.size * 0.9 + 70;
      const near = s.a > 0.5 ? clamp01(1 - Math.hypot(dx, dy) / reach) : 0;
      s.near += (near - s.near) * 0.14;
      s.vslip = (s.vslip + (s.near * 1.5 + (t?.slip ?? 0) * 2.2 - s.slip) * 0.18) * 0.8;
      s.slip += s.vslip;

      const k = Math.max(1, s.size);
      const tiltY = Math.max(-1, Math.min(1, dx / k)) * 18 * s.near;
      const tiltX = -Math.max(-1, Math.min(1, dy / k)) * 18 * s.near;

      el.style.transform = `translate3d(${(s.x - s.size / 2).toFixed(2)}px, ${(s.y - s.size / 2).toFixed(2)}px, 0)`;
      el.style.width = `${s.size.toFixed(2)}px`;
      el.style.height = `${s.size.toFixed(2)}px`;
      el.style.opacity = s.a.toFixed(3);
      el.style.pointerEvents = s.a > 0.6 ? "auto" : "none";
      el.style.setProperty("--near", s.near.toFixed(3));
      if (svg.current) svg.current.style.transform = `perspective(520px) rotate(${(t?.rot ?? 0).toFixed(2)}deg) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;
      const under = t?.clip !== undefined ? Math.max(0, s.y + s.size / 2 - t.clip) : 0;
      el.style.clipPath = under > 0 ? `inset(-60% -60% ${under.toFixed(1)}px -60%)` : "";
      const sl = s.slip;
      hang.current?.setAttribute("transform", `translate(${(UX * sl + NX * sl * 0.35).toFixed(3)} ${(UY * sl + NY * sl * 0.35).toFixed(3)})`);
      foot.current?.setAttribute("transform", `translate(${(-UX * sl).toFixed(3)} ${(-UY * sl).toFixed(3)})`);

      const moving = Math.abs(s.vslip) > 0.02 || Math.abs(near - s.near) > 0.002;
      still = moving ? 0 : still + 1;
      if (still < 12 || t?.live) raf = requestAnimationFrame(step);
    };

    const go = () => {
      still = 0;
      if (!raf) raf = requestAnimationFrame(step);
    };
    kick.current = go;
    wake = go;
    const move = (e: PointerEvent) => {
      ptr.current = { x: e.clientX, y: e.clientY };
      go();
    };
    const leave = () => {
      ptr.current = { x: -9999, y: -9999 };
      go();
    };
    window.addEventListener("scroll", go, { passive: true });
    window.addEventListener("resize", go);
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    go();
    return () => {
      window.removeEventListener("scroll", go);
      window.removeEventListener("resize", go);
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
      if (raf) cancelAnimationFrame(raf);
      wake = null;
      delete root.dataset.companion;
    };
  }, [reduce]);

  if (reduce) return null;

  const quake = () => {
    st.current.vslip += 3.4;
    const r = ring.current;
    if (r) {
      r.classList.remove("is-go");
      void r.offsetWidth;
      r.classList.add("is-go");
    }
    kick.current();
  };

  return (
    <div className="as-comp" ref={host} aria-hidden="true" onPointerDown={quake}>
      <span className="as-comp__ring" ref={ring} />
      <svg ref={svg} viewBox="0 0 32 32">
        <path ref={foot} d={FOOTWALL} />
        <path ref={hang} d={HANGING} />
      </svg>
    </div>
  );
};

export const COMPANION_CSS = `
.as-comp {
  --near: 0;
  position: fixed; left: 0; top: 0; z-index: 30;
  width: 0; height: 0; opacity: 0; pointer-events: none;
  cursor: pointer; touch-action: manipulation;
  will-change: transform, opacity;
}
.as-comp svg { display: block; width: 100%; height: 100%; overflow: visible; will-change: transform; }
.as-comp path { fill: color-mix(in srgb, var(--as-route) calc(var(--near) * 100%), var(--as-ink)); }
.as-comp__ring {
  position: absolute; inset: -18%; border-radius: 50%;
  border: 2px solid var(--as-route); opacity: 0; transform: scale(0.6); pointer-events: none;
}
.as-comp__ring.is-go { animation: as-comp-ring 720ms cubic-bezier(.2,.7,.2,1); }
@keyframes as-comp-ring { from { opacity: 0.9; transform: scale(0.6); } to { opacity: 0; transform: scale(1.9); } }
[data-companion="on"] .as-climb__dot { opacity: 0; }
`;
