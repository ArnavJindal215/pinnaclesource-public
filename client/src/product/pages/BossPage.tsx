import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { getRoute } from "../api";
import { ErrorState, Icons, useAsync } from "../ui";
import { Bars } from "../Loading";
import { RouteModule } from "../types";
import { BossTitle, MonsterDots, facesRight, themeFor } from "../bosses";
import { FIGURE_OF } from "../arenas/orbitPaint";
import { FIGURES } from "../arenas/figures";
import { Underworld } from "../arenas/Underworld";
import { sfx } from "../sfx";

type WithBoss = RouteModule & { boss: NonNullable<RouteModule["boss"]> };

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

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

const useViewport = () => {
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return vp;
};

export const BossLair: React.FC<{ modules: WithBoss[]; reload: () => void }> = ({ modules, reload }) => {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const n = modules.length;
  const [idx, setIdx] = useState(() => modules.reduce((k, x, i) => (x.boss.state !== "locked" ? i : k), 0));
  const [hot, setHot] = useState(false);
  const [dir, setDir] = useState<1 | -1>(1);
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const wheelAt = useRef(0);
  const vp = useViewport();
  const narrow = vp.w < 900;

  const go = (i: number) => {
    const k = Math.max(0, Math.min(n - 1, i));
    if (k === idx || !modules[k]) return;
    sfx.select(themeFor(modules[k].boss.slug, modules[k].boss.name).element);
    setDir(k > idx ? 1 : -1);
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

  const onMove = (e: React.PointerEvent) => {
    const el = root.current;
    if (!el || reduced || e.pointerType !== "mouse") return;
    el.style.setProperty("--mx", ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3));
    el.style.setProperty("--my", ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3));
  };

  const onWheel = (e: React.WheelEvent) => {
    if (Math.abs(e.deltaY) < 24) return;
    const now = performance.now();
    if (now - wheelAt.current < 750) return;
    wheelAt.current = now;
    go(idx + (e.deltaY > 0 ? 1 : -1));
  };

  const m = modules[Math.min(idx, Math.max(0, n - 1))];
  const b = m?.boss;
  const theme = useMemo(() => (b ? themeFor(b.slug, b.name) : null), [b]);
  const secondsLeft = useCountdown(b?.state === "cooldown" ? b.cooldown_seconds_left : 0, reload);

  if (!m || !b || !theme) return <div className="pn-wide"><p className="pn-faint">No monsters yet.</p></div>;

  const locked = b.state === "locked";
  const left = Math.max(0, (m.expeditions_total ?? 0) - (m.expeditions_done ?? 0));
  const won = b.times_defeated ?? 0;
  const aspect = FIGURES[FIGURE_OF[theme.element]].aspect;
  const figH = Math.round(narrow
    ? Math.min(vp.h * 0.46, (vp.w * 0.86) / aspect)
    : Math.min(vp.h * 0.7, (vp.w * 0.46) / aspect, 640));
  const ease = [0.22, 1, 0.36, 1] as const;
  const deepest = modules.reduce((k, x, i) => (x.boss.state !== "locked" ? i : k), 0);

  return (
    <div ref={root} className="pn-tr pn-tt" onWheel={onWheel} onPointerMove={onMove} data-el={theme.element}
         style={{ ["--ac" as string]: theme.colour, ["--ag" as string]: theme.glow, ["--depth" as string]: n > 1 ? deepest / (n - 1) : 1 } as React.CSSProperties}>
      <Underworld colour={theme.colour} glow={theme.glow} bg={theme.bg} weather={theme.element} walls={narrow ? 0.12 : 0.2} rush={idx} dir={dir} source={stage} />

      <nav className="pn-tt-rail" aria-label="Monsters">
        <p className="pn-tt-rail-h">Tartarus</p>
        <ol>
          {modules.map((x, i) => {
            const th = themeFor(x.boss.slug, x.boss.name);
            const st = x.boss.state === "locked" ? "locked" : (x.boss.times_defeated ?? 0) > 0 ? "beaten" : "open";
            return (
              <li key={x.boss.id}>
                <button type="button" data-on={i === idx || undefined} data-st={st} aria-current={i === idx || undefined}
                        style={{ ["--pc" as string]: th.colour, ["--k" as string]: i } as React.CSSProperties} onClick={() => go(i)}
                        aria-label={`${th.name}${st === "locked" ? ", locked" : st === "beaten" ? ", beaten" : ""}`}>
                  <span className="pn-tt-rail-n">{ROMAN[i] ?? i + 1}</span>
                  <i className="pn-tt-rail-dot" aria-hidden="true" />
                  <span className="pn-tt-rail-name">{th.name}</span>
                  {st === "locked" && <Icons.Lock width={10} height={10} />}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="pn-tt-stage" ref={stage} onMouseEnter={() => setHot(true)} onMouseLeave={() => setHot(false)}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={b.slug} className="pn-tt-fig"
            initial={reduced ? false : { opacity: 0, y: dir * 60 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: dir * -90, scale: 0.94, filter: "blur(12px)" }}
            transition={{ duration: 0.8, ease }}>
            <MonsterDots theme={theme} height={figH} pad={30} host={stage}
              pose={locked ? "shadow" : hot ? "attack" : "idle"} lit={!locked}
              build={reduced ? null : 0.05} flip={facesRight(theme.element)} />
            <i className="pn-tt-floor" aria-hidden="true" />
          </motion.div>
        </AnimatePresence>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.section key={b.slug} className="pn-tt-copy"
          initial={reduced ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: -12 }} transition={{ duration: 0.45, ease }}>
          <p className="pn-tt-kicker"><b>{ROMAN[idx] ?? idx + 1}</b>{theme.epithet}</p>
          <h1 className="pn-tt-name"><BossTitle name={theme.name} /></h1>
          <p className="pn-tt-line">{theme.tagline}</p>
          <div className="pn-tt-act">
            {locked ? (
              <p className="pn-tt-note"><Icons.Lock width={14} height={14} />Clear {left} more topic{left === 1 ? "" : "s"} in {m.name}</p>
            ) : b.state === "cooldown" ? (
              <p className="pn-tt-note">Back in <b>{clock(secondsLeft)}</b></p>
            ) : (
              <button type="button" className="pn-pit-cta" onClick={() => { sfx.click(); navigate(`/app/bosses/${b.slug}`); }}>
                <span>{b.in_progress ? (b.expired ? "See how it ended" : "Back to the fight") : b.times_completed > 0 ? `Face ${theme.name} again` : `Face ${theme.name}`}</span>
                <Icons.ArrowRight />
              </button>
            )}
          </div>
          {won > 0 && <p className="pn-tt-won">Beaten {won === 1 ? "once" : won === 2 ? "twice" : `${won} times`}</p>}
        </motion.section>
      </AnimatePresence>

      <div className="pn-tt-hint">
        <button type="button" onClick={() => go(idx - 1)} disabled={idx === 0} aria-label="Previous monster"><Icons.ArrowLeft width={16} height={16} /></button>
        <button type="button" onClick={() => go(idx + 1)} disabled={idx >= n - 1} aria-label="Next monster"><Icons.ArrowRight width={16} height={16} /></button>
      </div>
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
