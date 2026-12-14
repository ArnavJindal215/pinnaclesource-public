import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useProgress } from "../AppShell";
import { listMissions, listRuns, getRoute } from "../api";
import { Button, ErrorState, Icons, useAsync } from "../ui";
import { City, cityLayout, paintCity, windowCells } from "../codeCity";
import { Bars } from "../Loading";
import { Cairn } from "../Tutorial";
import { DotFigure } from "../DotFigure";
import { Guide, guideFor } from "../gods";
import { MarkArt } from "../GodMark";
import { sfx } from "../sfx";
import { Mission } from "../types";

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export type Camp = {
  m: Mission; number: number; accent: string; module: string; unlocked: boolean;
  moduleId: string; done: number; total: number; blockedBy: string | null;
  best: { score: number; max: number } | null; played: number;
  guide: Guide;
};

const ExpeditionsPage: React.FC = () => {
  const shell = useProgress();
  const navigate = useNavigate();
  const state = useAsync(async () => {
    const [missions, runs, route] = await Promise.all([listMissions(), listRuns(50), getRoute()]);
    const meta: Record<string, {
      accent: string; unlocked: boolean; module: string;
      moduleId: string; done: number; total: number; blockedBy: string | null;
    }> = {};
    for (const m of route.modules) {
      if (m.game) meta[m.game.id] = {
        accent: m.accent, unlocked: m.game.unlocked, module: m.name, moduleId: m.id,
        done: m.expeditions_done, total: m.expeditions_total,
        blockedBy: m.unlocked === false ? m.blocked_by_module ?? null : null,
      };
    }
    return { missions, runs, meta };
  }, []);

  const camps: Camp[] = useMemo(() => {
    if (!state.data) return [];
    const { missions, runs, meta } = state.data;
    return missions.map((m, i) => {
      const mine = runs.filter((r) => r.mission_id === m.id);
      return {
        m, number: i + 1,
        accent: meta[m.id]?.accent ?? "#E2703F",
        module: meta[m.id]?.module ?? "",
        unlocked: meta[m.id]?.unlocked !== false,
        moduleId: meta[m.id]?.moduleId ?? "",
        done: meta[m.id]?.done ?? 0,
        total: meta[m.id]?.total ?? 0,
        blockedBy: meta[m.id]?.blockedBy ?? null,
        best: mine.length
          ? mine.reduce((b, r) => (r.score > b.score ? { score: r.score, max: r.max_score } : b),
                        { score: mine[0].score, max: mine[0].max_score })
          : null,
        played: mine.length,
        guide: guideFor(m.slug, m.name, i),
      };
    });
  }, [state.data]);

  const skills = useMemo(() => shell.record?.skills ?? [], [shell.record]);
  const recommendedId = useMemo(() => {
    const ranked = camps.filter((c) => c.unlocked)
      .map((c) => ({ c, mastery: skills.find((s) => s.id === c.m.discipline_id)?.mastery ?? 0 }))
      .sort((a, b) => a.mastery - b.mastery);
    return ranked[0]?.c.m.id ?? null;
  }, [camps, skills]);

  if (state.error) return <ErrorState message={state.error} onRetry={state.reload} />;
  if (!state.data) return <div className="pn-wide"><Bars rows={4} /></div>;

  if (camps.length === 0) {
    return (
      <div className="pn-wide pn-in">
        <header className="pn-head"><h1>Trials</h1></header>
        <div className="pn-panel"><div className="pn-empty">
          <span className="pn-empty-mark"><Icons.Expedition width={16} height={16} /></span>
          <p className="pn-empty-title">No temples yet</p>
          <p className="pn-empty-text">Trials show up here as they're added.</p>
        </div></div>
      </div>
    );
  }

  return (
    <div className="pn-in pn-trials">
      <ExpeditionsView camps={camps} recommendedId={recommendedId}
        onStart={(c) => { sfx.click(); navigate(`/app/expeditions/${c.m.slug}`); }} />
    </div>
  );
};

const BUILD_MS = 1700;

const CH = 14;
const FONT = '500 12px "JetBrains Mono", ui-monospace, monospace';

const useGrid = (host: React.RefObject<HTMLDivElement | null>) => {
  const [g, setG] = useState<{ w: number; h: number; cw: number } | null>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let cw = 7.2;
    const measure = () => setG({ w: el.clientWidth, h: el.clientHeight, cw });
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    (fonts?.load ? fonts.load(FONT).catch(() => []) : Promise.resolve([])).then(() => {
      const c = document.createElement("canvas").getContext("2d");
      if (c) { c.font = FONT; cw = c.measureText("M").width || cw; }
      measure();
    });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [host]);
  return g;
};

const CityCanvas: React.FC<{ city: City; cw: number; active: number; hover: number }> = ({ city, cw, active, hover }) => {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLCanvasElement>(null);
  const rise = useRef(reduced ? 1 : 0);
  const flick = useRef(new Set<number>());
  const sel = useRef({ active, hover });
  sel.current = { active, hover };
  const draw = useRef<() => void>(() => {});

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = city.cols * cw, H = city.rows * CH;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = `${W}px`; cv.style.height = `${H}px`;
    const ctx = cv.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = FONT;
    draw.current = () => paintCity(ctx, city, cw, CH, rise.current, sel.current.active, sel.current.hover, flick.current);

    let raf = 0;
    if (rise.current < 1) {
      const t0 = performance.now();
      const step = (now: number) => {
        rise.current = Math.min(1, (now - t0) / 1700);
        draw.current();
        if (rise.current < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    } else draw.current();

    const wins = windowCells(city);
    const id = reduced || wins.length === 0 ? 0 : window.setInterval(() => {
      for (let k = 0; k < 2; k++) {
        const w = wins[Math.floor(Math.random() * wins.length)];
        if (flick.current.has(w)) flick.current.delete(w); else flick.current.add(w);
      }
      if (rise.current >= 1) draw.current();
    }, 900);
    return () => { cancelAnimationFrame(raf); window.clearInterval(id); };
  }, [city, cw, reduced]);

  useEffect(() => { if (rise.current >= 1) draw.current(); }, [active, hover]);

  return <canvas ref={ref} className="pn-exc-gl" aria-hidden="true" />;
};

const Sky: React.FC<{ city: City; cw: number; godH: number }> = ({ city, cw, godH }) => {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = city.cols * cw, H = city.rows * CH;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = `${W}px`; cv.style.height = `${H}px`;
    const ctx = cv.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = FONT; ctx.textBaseline = "top";
    const godRows = godH / CH + 2.4, rx = 64 / cw;
    const clear = (x: number, y: number) =>
      city.roofs.every((r) => ((x - r.col) / rx) ** 2 + ((y - (r.row - godRows / 2)) / (godRows / 2 + 1)) ** 2 > 1);
    const bands = [
      { y: Math.round(city.ground - city.maxH * 0.86), h: 3, speed: 0.5, k: 0.3, seed: 1 },
      { y: Math.round(city.ground - city.maxH * 0.55), h: 3, speed: -0.35, k: 0.26, seed: 2 },
      { y: city.ground - 8, h: 7, speed: 0.7, k: 0.5, seed: 3 },
    ];
    const motes = Array.from({ length: 28 }, (_, i) => ({ x: Math.abs(Math.sin(i * 91.7)) % 1, s: 0.025 + 0.03 * (Math.abs(Math.sin(i * 13.3)) % 1), p: Math.abs(Math.sin(i * 7.9)) % 1 }));
    const t0 = performance.now();
    let raf = 0, last = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (document.hidden || now - last < 70) return;
      last = now;
      const t = reduced ? 0 : (now - t0) / 1000;
      ctx.clearRect(0, 0, W, H);
      for (const b of bands) {
        for (let j = 0; j < b.h; j++) {
          const y = b.y + j, edge = Math.abs(j - (b.h - 1) / 2) / (b.h / 2);
          for (let x = 0; x < city.cols; x++) {
            const u = x + t * b.speed * 3;
            const v = Math.sin(u * 0.08 + b.seed * 3.1) + 0.6 * Math.sin(u * 0.19 + b.seed) + 0.35 * Math.sin(u * 0.43 + b.seed * 7);
            const d = v - (b.seed === 3 ? -0.1 - 0.6 * (j / b.h) : 0.3) - edge * 0.75;
            if (d < 0 || !clear(x + 0.5, y + 0.5)) continue;
            ctx.fillStyle = `rgba(11,11,12,${Math.min(0.92, 0.5 + d)})`;
            ctx.fillRect(x * cw, y * CH, cw, CH);
            ctx.fillStyle = `rgba(239,236,230,${Math.min(0.8, b.k * (0.6 + d))})`;
            ctx.fillText(d > 0.3 ? "~" : d > 0.12 ? "-" : ".", x * cw, y * CH);
          }
        }
      }
      for (const m of motes) {
        const ph = (t * m.s + m.p) % 1;
        const x = m.x * W + Math.sin(t * 0.7 + m.p * 9) * 12, y = (city.ground - 3) * CH - ph * city.maxH * CH * 0.9;
        ctx.fillStyle = `rgba(217,164,65,${(Math.sin(Math.PI * ph) * 0.75).toFixed(3)})`;
        ctx.fillText("·", x, y);
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [city, cw, godH, reduced]);
  return <canvas ref={ref} className="pn-exc-sky" aria-hidden="true" />;
};

const CARS = [
  { glyph: "=>", lane: 1, speed: 7, at: 0.1 }, { glyph: "->", lane: 1, speed: 11, at: 0.62 },
  { glyph: "<=", lane: 2, speed: 8, at: 0.35 }, { glyph: "<--", lane: 2, speed: 5, at: 0.85 },
];
const Traffic: React.FC<{ city: City; cw: number }> = ({ city, cw }) => {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv || reduced) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = city.cols * cw, H = 3 * CH;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = `${W}px`; cv.style.height = `${H}px`; cv.style.top = `${city.ground * CH}px`;
    const ctx = cv.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = FONT; ctx.textBaseline = "top";
    let raf = 0, last = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      if (now - last < 60) return;
      last = now;
      const t = (now - t0) / 1000, span = city.cols + 8;
      ctx.clearRect(0, 0, W, H);
      for (const car of CARS) {
        const run = (car.at * span + t * car.speed) % span;
        const x = car.lane === 1 ? Math.round(run) - 4 : Math.round(span - run) - 4;
        const y = car.lane * CH;
        ctx.fillStyle = "#0B0B0C"; ctx.fillRect(x * cw - 2, y, (car.glyph.length + 1) * cw, CH);
        [...car.glyph].forEach((g, i) => {
          const head = car.lane === 1 ? i === car.glyph.length - 1 : i === 0;
          ctx.fillStyle = head ? "#E2703F" : "rgba(239,236,230,0.75)";
          ctx.fillText(g, (x + i) * cw, y);
        });
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [city, cw, reduced]);
  return reduced ? null : <canvas ref={ref} className="pn-exc-traffic" aria-hidden="true" />;
};

const TERRACE_BELOW = 820;
const useNarrow = () => {
  const q = `(max-width: ${TERRACE_BELOW - 1}px)`;
  const [narrow, setNarrow] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setNarrow(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, [q]);
  return narrow;
};

const Terrace: React.FC<{
  camps: Camp[]; picked: string | null; onPick: (id: string | null) => void; wide: boolean; seed: number;
}> = ({ camps, picked, onPick, wide, seed }) => {
  const reduced = useReducedMotion();
  const [hover, setHover] = useState(-1);
  const [bornAt, setBornAt] = useState<number | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const grid = useGrid(host);
  const lastOpen = camps.reduce((k, c, i) => (c.unlocked ? i : k), -1);
  const city = useMemo(() => {
    if (!grid || !camps.length) return null;
    const rows = Math.floor(grid.h / CH);
    return cityLayout(Math.floor(grid.w / grid.cw), rows, camps.length, lastOpen, wide ? Math.max(12, Math.round(rows * 0.43)) : 12, seed);
  }, [grid, camps.length, lastOpen, wide, seed]);
  useEffect(() => { if (city && bornAt === null) setBornAt(performance.now()); }, [city, bornAt]);
  const godH = city ? Math.max(70, Math.min(122, (city.rows - 3 - city.maxH) * CH - 30)) : 100;

  return (
    <div className="pn-exc-map" ref={host} onClick={(e) => { if (e.target === e.currentTarget) onPick(null); }}>
      {city && grid && <CityCanvas city={city} cw={grid.cw} active={camps.findIndex((c) => c.m.id === picked)} hover={hover} />}
      {city && grid && <Traffic city={city} cw={grid.cw} />}
      {city && grid && <Sky city={city} cw={grid.cw} godH={godH} />}

      {city && grid && (
        <ol className="pn-exm-camps">
          {camps.map((c, i) => {
            const on = c.m.id === picked;
            const r = city.roofs[i];
            const fresh = !reduced && (bornAt === null || performance.now() - bornAt < BUILD_MS + 600);
            const build = c.unlocked ? (BUILD_MS / 1000) * ((city.ground - r.row) / city.maxH) : BUILD_MS / 1000 + 0.15;
            return (
              <li key={c.m.id} className="pn-exc-camp" data-on={on || undefined} data-locked={!c.unlocked || undefined}
                style={{ left: (r.col + 0.5) * grid.cw, top: r.row * CH }}>
                <button type="button" className="pn-exc-spot" aria-pressed={on}
                  aria-label={`${c.guide.god}${c.unlocked ? "" : ", locked"}`}
                  onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(-1)}
                  onFocus={() => setHover(i)} onBlur={() => setHover(-1)}
                  onClick={() => { sfx.click(); onPick(on ? null : c.m.id); }}>
                  <motion.span className="pn-exc-name" initial={fresh ? { opacity: 0, y: 6 } : false} animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: build + 0.7, duration: 0.5 }}>{c.guide.god}</motion.span>
                  <DotFigure id={c.guide.figure} height={godH} tone={c.unlocked ? "gold" : "shadow"}
                    lit={c.unlocked && (on || hover === i)} build={fresh ? build + 0.1 : null} />
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
};

export const ExpeditionsView: React.FC<{ camps: Camp[]; recommendedId: string | null; onStart: (c: Camp) => void }> = ({ camps, onStart }) => {
  const [picked, setPicked] = useState<string | null>(null);
  const sel = camps.find((c) => c.m.id === picked) ?? null;
  const open = camps.filter((c) => c.unlocked).length;
  const narrow = useNarrow();
  const half = Math.ceil(camps.length / 2);
  const terraces = narrow && camps.length > 3 ? [camps.slice(half), camps.slice(0, half)] : [camps];
  useEffect(() => {
    if (!picked) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setPicked(null); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [picked]);

  return (
    <div className="pn-exm" data-terraces={terraces.length > 1 || undefined}>
      <div className="pn-exm-title">
        <p className="pn-exm-kicker">The temples of Olympus</p>
        <h1 className="pn-exm-h1">Trials</h1>
        <p className="pn-exm-open"><b>{open}</b><span> / {camps.length}</span> temples open</p>
      </div>
      <div className="pn-exc-scroll">
        {terraces.map((t, k) => (
          <Terrace key={`${t[0].m.id}-${terraces.length}`} camps={t} picked={picked} onPick={setPicked} wide={terraces.length === 1} seed={k} />
        ))}
      </div>

      <AnimatePresence>
        {sel && (sel.unlocked
          ? <Word key={sel.m.id} camp={sel} onStart={() => onStart(sel)} onClose={() => setPicked(null)} />
          : <Shut key={sel.m.id} camp={sel} onClose={() => setPicked(null)} />)}
      </AnimatePresence>
    </div>
  );
};

const pop = (reduced: boolean | null) => ({
  initial: reduced ? false : { opacity: 0, y: 22, scale: 0.96 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: reduced ? undefined : { opacity: 0, y: 14, scale: 0.98, transition: { duration: 0.18 } },
  transition: { type: "spring" as const, stiffness: 420, damping: 30 },
});

const Shut: React.FC<{ camp: Camp; onClose: () => void }> = ({ camp, onClose }) => {
  const reduced = useReducedMotion();
  const navigate = useNavigate();
  const foot = useRef<HTMLDivElement>(null);
  useEffect(() => { foot.current?.querySelector("button")?.focus({ preventScroll: true }); }, []);
  const half = Math.ceil(camp.total / 2);
  const done = Math.min(camp.done, half);
  const left = half - done;
  const subject = camp.module || "its subject";
  const topics = (n: number) => `${n} ${n === 1 ? "topic" : "topics"}`;
  return (
    <motion.aside className="pn-exw" role="dialog" aria-label={`Trial of ${camp.guide.god}, locked`} data-locked {...pop(reduced)}>
      <button type="button" className="pn-exw-x" aria-label="Close" onClick={onClose}><Icons.X width={14} height={14} /></button>
      <div className="pn-exw-head">
        <span className="pn-exw-padlock" aria-hidden="true"><Icons.Lock width={18} height={18} /></span>
        <div className="pn-exw-who">
          <p className="pn-mono">Trial of {camp.guide.god}</p>
          <h2>Locked</h2>
        </div>
      </div>

      <p className="pn-exw-line">
        {left <= 0
          ? <>Opens after half of {subject} in Ascent.</>
          : camp.blockedBy
          ? <>First clear half of {camp.blockedBy} in Ascent. Then clear {topics(left)} of {subject} to open this trial.</>
          : <>Clear {done > 0 ? `${left} more ${left === 1 ? "topic" : "topics"}` : topics(left)} of {subject} in Ascent to open this trial.</>}
      </p>

      {half > 0 && (
        <div className="pn-exw-best">
          <p className="pn-mono"><b>{done}</b> / {half} topics cleared</p>
          <span className="pn-exw-ruler" aria-hidden="true">
            {Array.from({ length: half }, (_, j) => (
              <i key={j} data-on={j < done} style={{ ["--j" as string]: j }} />
            ))}
          </span>
        </div>
      )}

      <div className="pn-exw-foot" ref={foot}>
        <Button variant="secondary" onClick={() => { sfx.click(); navigate("/app/ascent", { state: { subject: camp.moduleId } }); }}>
          Go to Ascent<Icons.ArrowRight />
        </Button>
      </div>
    </motion.aside>
  );
};

const Word: React.FC<{ camp: Camp; onStart: () => void; onClose: () => void }> = ({ camp, onStart, onClose }) => {
  const reduced = useReducedMotion();
  const foot = useRef<HTMLDivElement>(null);
  useEffect(() => { foot.current?.querySelector("button")?.focus({ preventScroll: true }); }, []);
  const rounds = camp.m.rounds ?? 0;
  const per = camp.m.seconds_per_round ?? 0;
  const best = camp.best;
  return (
    <motion.aside className="pn-exw" role="dialog" aria-label={`${camp.guide.god}'s trial`} {...pop(reduced)}>
      <button type="button" className="pn-exw-x" aria-label="Close" onClick={onClose}><Icons.X width={14} height={14} /></button>
      <div className="pn-exw-head">
        <div className="pn-exw-pinn"><Cairn mood="point" size={48} /></div>
        <div className="pn-exw-who">
          <p className="pn-mono">{camp.module || "Trial"}</p>
          <h2>{camp.guide.god}</h2>
        </div>
        <span className="pn-mono pn-exw-verb">{camp.guide.verb}</span>
      </div>

      <div className="pn-exw-art" key={camp.m.id}><MarkArt mark={camp.guide.mark} /></div>

      <p className="pn-exw-line">{camp.m.tagline}</p>

      <dl className="pn-exw-facts">
        {rounds > 0 && <div><dt>Rounds</dt><dd>{rounds}</dd></div>}
        {per > 0 && <div><dt>Each</dt><dd>{per >= 60 ? mmss(per) : `${per}s`}</dd></div>}
        {per <= 0 && <div><dt>Clock</dt><dd>{mmss(camp.m.duration_seconds)}</dd></div>}
        <div><dt>Played</dt><dd>{camp.played}</dd></div>
      </dl>

      <div className="pn-exw-best">
        <p className="pn-mono">{best ? <>Best <b>{best.score}</b> / {best.max}</> : "No best yet"}</p>
        <span className="pn-exw-ruler" aria-hidden="true">
          {Array.from({ length: Math.max(1, best?.max ?? rounds ?? 10) }, (_, j) => (
            <i key={j} data-on={best ? j < best.score : undefined} style={{ ["--j" as string]: j }} />
          ))}
        </span>
      </div>

      <div className="pn-exw-foot" ref={foot}>
        <Button variant="primary" onClick={onStart}>Start<Icons.ArrowRight /></Button>
      </div>
    </motion.aside>
  );
};

export default ExpeditionsPage;
