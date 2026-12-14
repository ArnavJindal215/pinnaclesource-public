import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { DotFigure } from "./DotFigure";
import { FigureId } from "./arenas/figures";
import type { Skill } from "./types";

type Vars = React.CSSProperties & Record<`--${string}`, string | number>;

const ORDER: FigureId[] = ["hermes", "artemis", "hephaestus", "hecate", "asclepius", "athena"];

const figureFor = (name: string, i: number): FigureId => {
  const n = name.toLowerCase();
  if (n.includes("fundamental")) return "hermes";
  if (n.includes("data struct")) return "artemis";
  if (n.includes("function")) return "hephaestus";
  if (n.includes("object")) return "hecate";
  if (n.includes("backend")) return "asclepius";
  if (n.includes("software")) return "athena";
  return ORDER[i % ORDER.length];
};

const STOPS = (() => {
  const core = 0.4, out: string[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, u = Math.max(0, Math.min(1, (t - core) / (1 - core)));
    const a = 1 - u * u * u * (u * (u * 6 - 15) + 10);
    out.push(`rgba(0,0,0,${a.toFixed(3)}) ${(t * 100).toFixed(1)}%`);
  }
  return out.join(", ");
})();

const Card: React.FC<{ skill: Skill; i: number }> = ({ skill: s, i }) => {
  const media = useRef<HTMLDivElement>(null);
  const [h, setH] = useState(0);
  useLayoutEffect(() => {
    const el = media.current;
    if (!el) return;
    const fit = () => setH(Math.round(el.clientHeight * 0.88));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const m = Math.round(Math.max(0, Math.min(100, s.mastery)));
  const q = s.challenges_completed ?? 0;
  const started = m > 0 || q > 0 || (s.runs ?? 0) > 0;
  const fig = figureFor(s.name, i);
  return (
    <article className="pn-cg-card" data-cg-area="" style={{ "--ca": s.accent || "#EFECE6", "--m": m / 100 } as Vars}
             aria-label={`${s.name}: level ${s.level}, ${m}% mastery`}>
      <span className="pn-cg-wash" aria-hidden="true" />
      <div className="pn-cg-media" data-cg-area="" ref={media}>
        {h > 40 && (
          <>
            <div className="pn-cg-layer pn-cg-mono" aria-hidden="true"><DotFigure id={fig} height={h} tone="mono" pad={12} host={media} /></div>
            <div className="pn-cg-layer pn-cg-color" aria-hidden="true"><DotFigure id={fig} height={h} tone="gold" pad={12} host={media} /></div>
          </>
        )}
        <span className="pn-cg-lv">Lv {s.level}</span>
        <span className="pn-cg-media-rim" aria-hidden="true" />
      </div>
      <div className="pn-cg-info">
        <div className="pn-cg-say">
          <span className="pn-cg-title">{s.name}</span>
          <span className="pn-cg-sub">{started ? `${q.toLocaleString()} ${q === 1 ? "question" : "questions"} · ${s.runs ?? 0} ${(s.runs ?? 0) === 1 ? "trial" : "trials"}` : "Not started"}</span>
        </div>
        <span className="pn-cg-pct">{m}<em>%</em></span>
      </div>
      <span className="pn-cg-line" aria-hidden="true"><i /></span>
      <span className="pn-cg-rim" aria-hidden="true" />
      <span className="pn-cg-glow" aria-hidden="true" />
    </article>
  );
};

export const SkillGrid: React.FC<{ skills: Skill[] }> = ({ skills }) => {
  const root = useRef<HTMLDivElement>(null);
  const placeRef = useRef<() => void>(() => {});

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const st = { x: 0, y: 0, tx: 0, ty: 0, p: 0, target: 0, primed: false };
    let raf = 0, last = 0;
    const place = () => {
      const box = el.getBoundingClientRect();
      el.querySelectorAll<HTMLElement>("[data-cg-area]").forEach((n) => {
        const r = n.getBoundingClientRect();
        n.style.setProperty("--ox", `${r.left - box.left}px`);
        n.style.setProperty("--oy", `${r.top - box.top}px`);
      });
    };
    placeRef.current = place;
    const frame = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const follow = reduce ? 1 : 1 - Math.exp(-dt / 0.14);
      st.x += (st.tx - st.x) * follow;
      st.y += (st.ty - st.y) * follow;
      const span = st.target > st.p ? 0.1 : 0.21;
      st.p += (st.target - st.p) * (reduce ? 1 : 1 - Math.exp(-dt / span));
      el.style.setProperty("--cx", `${st.x.toFixed(1)}px`);
      el.style.setProperty("--cy", `${st.y.toFixed(1)}px`);
      el.style.setProperty("--cp", st.p.toFixed(3));
      if (Math.abs(st.tx - st.x) < 0.1 && Math.abs(st.ty - st.y) < 0.1 && Math.abs(st.target - st.p) < 0.002) {
        st.p = st.target;
        el.style.setProperty("--cp", st.p.toFixed(3));
        last = 0;
      } else raf = requestAnimationFrame(frame);
    };
    const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const move = (e: PointerEvent) => {
      const box = el.getBoundingClientRect();
      st.tx = e.clientX - box.left;
      st.ty = e.clientY - box.top;
      if (!st.primed || st.p < 0.02) { st.x = st.tx; st.y = st.ty; st.primed = true; }
      st.target = 1;
      wake();
    };
    const leave = () => { st.target = 0; wake(); };
    const ro = new ResizeObserver(place);
    ro.observe(el);
    window.addEventListener("scroll", place, { passive: true });
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerdown", move);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("pointercancel", leave);
    place();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", place);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerdown", move);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("pointercancel", leave);
    };
  }, []);

  useLayoutEffect(() => { placeRef.current(); });

  return (
    <div ref={root} className="pn-cg" style={{ "--cstops": STOPS } as Vars}>
      {skills.map((s, i) => <Card key={s.id} skill={s} i={i} />)}
    </div>
  );
};
