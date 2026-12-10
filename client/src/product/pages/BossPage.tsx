import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { getRoute } from "../api";
import { ErrorState, Icons, useAsync } from "../ui";
import { Bars } from "../Loading";
import { RouteModule } from "../types";
import { BossTitle, RULE_OF, RuleName, facesRight, themeFor } from "../bosses";
import { FIGURE_OF } from "../arenas/orbitPaint";
import { FIGURES } from "../arenas/figures";
import { CH, Clear, FONT, Spot, TartarusChasm, Walls, chasmLayout } from "../arenas/TartarusPit";
import { Figure } from "../Figure";
import { sfx } from "../sfx";

type WithBoss = RouteModule & { boss: NonNullable<RouteModule["boss"]> };
type Box = { w: number; h: number; cw: number; hx: number; hy: number; hw: number; hh: number };

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const clock = (t: number) =>
  [Math.floor(t / 3600), Math.floor((t % 3600) / 60), t % 60]
    .map((n) => String(n).padStart(2, "0")).join(":");

const useCountdown = (seconds: number, onDone: () => void) => {
  const [left, setLeft] = useState(seconds);
  useEffect(() => setLeft(seconds), [seconds]);
  useEffect(() => {
    if (seconds <= 0) return;
    if (left <= 0) { onDone(); return; }
    const id = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(id);
  }, [left, seconds, onDone]);
  return left;
};

const RANK_LO = 0.62;
const rank = (i: number, n: number) => RANK_LO + (1 - RANK_LO) * Math.pow(n > 1 ? i / (n - 1) : 1, 1.4);
const NAME = 26, LIFT = 1.05, PAD = 2, SHELF = 2;
const STEP = 3;
const MAX_PRESENCE = 240;

type Sized = { spots: Spot[]; h: number[] };

const clearAt = (rows: number[], cols: number[], tall: number[], w: Walls, last: number) => {
  const top = w.L.length - 1;
  const room = (r: number) => w.R[clamp(r, 0, top)] - w.L[clamp(r, 0, top)];
  return rows.every((r, i) =>
    r <= last && cols[i] <= room(r) - 8 && r >= w.surface + tall[i] + 1
    && (i < 1 || r >= rows[i - 1] + STEP)
    && (i < 2 || r >= rows[i - 2] + SHELF + tall[i])
    && (i < 1 || cols[i] + cols[i - 1] + 2 <= room(rows[i - 1]) || r >= rows[i - 1] + SHELF + tall[i]));
};

const placeAt = (p: number, aspects: number[], w: Walls, cw: number, last: number) => {
  const n = aspects.length, top = w.L.length - 1;
  const room = (r: number) => w.R[clamp(r, 0, top)] - w.L[clamp(r, 0, top)];
  const h = aspects.map((a, i) => (p * rank(i, n)) / Math.sqrt(a));
  const cols = h.map((x, i) => Math.ceil((x * aspects[i]) / cw) + 2 * PAD);
  const tall = h.map((x) => Math.ceil((x * LIFT + NAME) / CH));
  const rows: number[] = [];
  for (let i = 0; i < n; i++) {
    let r = w.surface + tall[i] + 1;
    if (i >= 1) r = Math.max(r, rows[i - 1] + STEP);
    if (i >= 2) r = Math.max(r, rows[i - 2] + SHELF + tall[i]);
    if (i >= 1 && cols[i] + cols[i - 1] + 2 > room(rows[i - 1])) r = Math.max(r, rows[i - 1] + SHELF + tall[i]);
    if (r > last || cols[i] > room(r) - 8) return null;
    rows.push(r);
  }
  return { rows, cols, tall, h };
};

const sizeMonsters = (aspects: number[], w: Walls, cw: number, last: number, most: number): Sized | null => {
  const n = aspects.length;
  if (!n || !placeAt(24, aspects, w, cw, last)) return null;
  let lo = 24, hi = Math.max(lo, most);
  if (placeAt(hi, aspects, w, cw, last)) lo = hi;
  else for (let k = 0; k < 18; k++) { const mid = (lo + hi) / 2; if (placeAt(mid, aspects, w, cw, last)) lo = mid; else hi = mid; }
  const b = placeAt(lo, aspects, w, cw, last)!;
  let rows = b.rows;
  if (Number.isFinite(last)) {
    const spare = last - rows[n - 1];
    const spread = rows.map((r, i) => r + Math.round((spare * (i + 1)) / n));
    if (clearAt(spread, b.cols, b.tall, w, last)) rows = spread;
  }
  return { spots: rows.map((row, i) => ({ row, cols: b.cols[i] })), h: b.h };
};

const useBox = (host: React.RefObject<HTMLDivElement | null>, head: React.RefObject<HTMLElement | null>) => {
  const [box, setBox] = useState<Box | null>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let cw = 7.2, alive = true;
    const measure = () => {
      if (!alive) return;
      const hd = head.current;
      const next: Box = { w: el.clientWidth, h: window.innerHeight, cw,
        hx: hd?.offsetLeft ?? 0, hy: hd?.offsetTop ?? 0, hw: hd?.offsetWidth ?? 0, hh: hd?.offsetHeight ?? 240 };
      setBox((b) => (b && (Object.keys(next) as (keyof Box)[]).every((k) => b[k] === next[k]) ? b : next));
    };
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    (fonts?.load ? fonts.load(FONT).catch(() => []) : Promise.resolve([])).then(() => {
      const c = document.createElement("canvas").getContext("2d");
      if (c) { c.font = FONT; cw = c.measureText("M").width || cw; }
      measure();
    });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => { alive = false; ro.disconnect(); window.removeEventListener("resize", measure); };
  }, [host, head]);
  return box;
};

export const BossLair: React.FC<{ modules: WithBoss[]; reload: () => void }> = ({ modules, reload }) => {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const [idx, setIdx] = useState(() => modules.reduce((k, x, i) => (x.boss.state !== "locked" ? i : k), 0));
  const [hover, setHover] = useState(-1);
  const host = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLElement>(null);
  const box = useBox(host, head);
  const n = modules.length;
  const narrow = !!box && box.w < 760;

  const aspects = useMemo(
    () => modules.map((x) => FIGURES[FIGURE_OF[themeFor(x.boss.slug, x.boss.name).element]].aspect), [modules]);

  const grid = useMemo(() => {
    if (!box || !n) return null;
    const cols = Math.floor(box.w / box.cw);
    const surface = narrow ? Math.ceil((box.hy + box.hh + 18) / CH) : 4;
    const shape = narrow ? { cx: 0.5, top: 0.47, bottom: 0.3 } : { cx: 0.665, top: 0.28, bottom: 0.13 };
    const most = narrow ? Math.min(MAX_PRESENCE, box.w * 0.42) : MAX_PRESENCE;
    const lay = (rows: number) => {
      let sized: Sized | null = null;
      const chasm = chasmLayout(cols, rows, n, surface, shape, (w) => {
        sized = sizeMonsters(aspects, w, box.cw, narrow ? Infinity : w.floor - 4, most);
        return sized && sized.spots;
      });
      return { chasm, sized: sized as Sized | null, rows };
    };
    let out = lay(Math.ceil(box.h / CH));
    for (let k = 0; narrow && out.sized && k < 3; k++) {
      const need = out.sized.spots[n - 1].row + 13;
      if (need <= out.rows) break;
      out = lay(need);
    }
    return { left: Math.round((box.w - cols * box.cw) / 2), chasm: out.chasm, sized: out.sized, pageH: out.rows * CH };
  }, [box, n, narrow, aspects]);
  const pageH = grid?.pageH;

  const figs = useMemo(() => {
    if (!grid || !box) return [];
    const L = grid.chasm.ledges, S = grid.sized;
    return modules.map((x, i) => {
      const th = themeFor(x.boss.slug, x.boss.name), fid = FIGURE_OF[th.element], aspect = aspects[i];
      const g = L[i];
      const h = Math.round(S ? S.h[i] : Math.min(9 * CH, (g.cols * box.cw * 0.9) / aspect));
      return { x, th, fid, g, h, w: Math.round(h * aspect), px: grid.left + (g.foot + 0.5) * box.cw, py: g.row * CH + 12 };
    });
  }, [grid, box, modules, aspects]);

  const clears = useMemo<Clear[]>(() => {
    if (!box || !grid) return [];
    const out: Clear[] = figs.flatMap((f) => [
      { x: f.g.foot + 0.5, y: f.g.row + 0.7 - f.h / CH / 2, rx: f.w / box.cw / 2 + 2, ry: f.h / CH / 2 + 1 },
      { x: f.g.foot + 0.5, y: f.g.row - f.h / CH - 1.4, rx: f.th.name.length * 0.7 + 3, ry: 1.4 },
    ]);
    if (!narrow) out.push({ x: (box.hx - grid.left + box.hw / 2) / box.cw, y: (box.hy + box.hh / 2) / CH, rx: (box.hw / box.cw) * 0.66, ry: (box.hh / CH) * 0.72 });
    return out;
  }, [figs, box, grid, narrow]);

  const m = modules[Math.min(idx, Math.max(0, n - 1))];
  const b = m?.boss;
  const theme = b ? themeFor(b.slug, b.name) : null;
  const secondsLeft = useCountdown(b?.state === "cooldown" ? b.cooldown_seconds_left : 0, reload);

  const go = (i: number) => {
    const k = Math.max(0, Math.min(n - 1, i));
    if (k !== idx && modules[k]) sfx.select(themeFor(modules[k].boss.slug, modules[k].boss.name).element);
    setIdx(k);
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
      if (!dir) return;
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select")) return;
      e.preventDefault();
      go(idx + dir);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  if (!m || !b || !theme) return <div className="pn-wide"><p className="pn-faint">No monsters yet.</p></div>;

  const locked = b.state === "locked";
  const left = Math.max(0, Math.ceil(m.expeditions_total ?? 0) - (m.expeditions_done ?? 0));
  const won = b.times_defeated ?? 0;
  const ease = [0.22, 1, 0.36, 1] as const;

  return (
    <div className="pn-pit" ref={host} data-el={theme.element}
         style={{ height: pageH, ["--ac" as string]: theme.colour, ["--ag" as string]: theme.glow } as React.CSSProperties}>
      {grid && box && (
        <TartarusChasm chasm={grid.chasm} cw={box.cw} clears={clears} colour={theme.colour} on={idx} left={grid.left} />
      )}

      <header className="pn-pit-head" ref={head}>
        <motion.div key={b.slug} className="pn-pit-title"
          initial={reduced ? false : { opacity: 0, y: 12, filter: "blur(8px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 0.55, ease }}>
          <p className="pn-pit-kicker">{theme.epithet}</p>
          <h1 className="pn-pit-name"><BossTitle name={theme.name} /></h1>
          <p className="pn-pit-line">{theme.tagline}</p>
        </motion.div>
        <div className="pn-pit-act">
          {locked ? (
            <p className="pn-pit-note"><Icons.Lock width={15} height={15} />Finish {left} more topic{left === 1 ? "" : "s"} to face it</p>
          ) : b.state === "cooldown" ? (
            <p className="pn-pit-note">It returns in <b>{clock(secondsLeft)}</b></p>
          ) : (
            <button type="button" className="pn-pit-cta" onClick={() => { sfx.click(); navigate(`/app/bosses/${b.slug}`); }}>
              <span>{b.in_progress ? (b.expired ? "See how it ended" : "Back to the fight") : b.times_completed > 0 ? `Face ${theme.name} again` : `Face ${theme.name}`}</span>
              <svg width="15" height="11" viewBox="0 0 15 11" fill="none" aria-hidden="true">
                <path d="M0 5.5h13M9 1l4.5 4.5L9 10" stroke="currentColor" strokeWidth="1.7" />
              </svg>
            </button>
          )}
          <div className="pn-pit-meta">
            <RuleName rule={RULE_OF[theme.element]} />
            {won > 0 && <span>Beaten {won}×</span>}
          </div>
        </div>
      </header>

      {box && (
        <ol className="pn-pit-spots" aria-label="Monsters">
          {figs.map((f, i) => {
            const on = i === idx, hot = hover === i, shut = f.x.boss.state === "locked";
            return (
              <li key={f.x.boss.id} className="pn-pit-spot" data-on={on || undefined} data-locked={shut || undefined}
                  style={{ transform: `translate3d(${f.px}px, ${f.py}px, 0)`, ["--pc" as string]: f.th.colour, ["--fw" as string]: `${f.w}px`, ["--fh" as string]: `${f.h}px` } as React.CSSProperties}>
                <button type="button" onClick={() => go(i)} aria-pressed={on} aria-label={`${f.th.name}${shut ? ", locked" : ""}`}
                  onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover((k) => (k === i ? -1 : k))}
                  onFocus={() => setHover(i)} onBlur={() => setHover((k) => (k === i ? -1 : k))}>
                  <span className="pn-pit-fig" aria-hidden="true">
                    <i className="pn-pit-glow" />
                    <Figure id={f.fid} look={{ tone: "accent", colour: f.th.colour, glow: f.th.glow }} height={f.h} fps={20}
                      pose={shut ? "shadow" : on || hot ? "attack" : "idle"} buildFor={0.6}
                      build={reduced ? null : 0.2 + i * 0.12}
                      className={facesRight(f.th.element) === (f.g.side > 0) ? "pn-flip" : undefined} />
                  </span>
                </button>
                <span className="pn-pit-label" style={{ top: -(f.h * (on ? 1.1 : 1) + 26) }} aria-hidden="true">
                  {f.th.name}{shut && <Icons.Lock width={10} height={10} />}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
};

const BossPage: React.FC = () => {
  const state = useAsync(() => getRoute(), []);
  const modules = useMemo(
    () => (state.data?.modules ?? []).filter((m): m is WithBoss => m.boss !== null), [state.data]);
  if (state.error) return <ErrorState message={state.error} onRetry={state.reload} />;
  if (!state.data) return <div className="pn-wide"><Bars rows={4} /></div>;
  return <BossLair modules={modules} reload={state.reload} />;
};

export default BossPage;
