import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { getRoute } from "../api";
import { Button, ErrorState, Icons, Tag, difficultyTone, useAsync } from "../ui";
import { Bars } from "../Loading";
import { lift, popIn, rise, spring, stagger } from "../motion";
import { Expedition, RouteModule, RouteModules } from "../types";
import { BossModel, RULES, RULE_OF, themeFor } from "../bosses";
import { LivesReadout } from "../Lives";

const TIERS = [
  { key: "easy", label: "E", name: "Easy" },
  { key: "medium", label: "M", name: "Medium" },
  { key: "hard", label: "H", name: "Hard" },
  { key: "expert", label: "X", name: "Expert" },
  { key: "master", label: "◆", name: "Master" },
];

const Reps: React.FC<{ passed: string[]; open: string; colour: string }> = ({
  passed, open, colour,
}) => (
  <motion.span className="pn-reps"
               aria-label={`Cleared at ${passed.length ? passed.join(", ") : "no tier yet"}`}
               variants={stagger(0.06)} initial="hidden" animate="show">
    {TIERS.map((t) => {
      const done = passed.includes(t.key);
      return (
        <motion.span key={t.key} className="pn-rep"
                     data-on={done} data-next={!done && t.key === open}
                     style={{ ["--nc" as string]: colour }}
                     title={`${t.name}${done ? " (cleared)" : t.key === open ? " (next)" : ""}`}
                     variants={popIn}>
          {t.label}
        </motion.span>
      );
    })}
  </motion.span>
);

const AscentPage: React.FC = () => {
  const state = useAsync(() => getRoute(), []);
  if (state.error) return <ErrorState message={state.error} onRetry={state.reload} />;
  if (!state.data) return <div className="pn-wide"><Bars rows={4} /></div>;
  return <AscentView data={state.data} reload={state.reload} />;
};

const GlyphBar: React.FC<{ value: number; cells?: number }> = ({ value, cells = 10 }) => {
  const on = Math.round(Math.max(0, Math.min(1, value)) * cells);
  return (
    <span className="pn-asc-bar" aria-hidden="true">
      {Array.from({ length: cells }, (_, i) => <i key={i} data-on={i < on || undefined}>{i < on ? "▰" : "▱"}</i>)}
    </span>
  );
};

export const AscentView: React.FC<{ data: RouteModules; reload: () => void }> = ({ data, reload }) => {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const [openId, setOpenId] = useState<string | null>(null);
  const [pick, setPick] = useState<string | null>(null);

  const current = useMemo(() =>
    data.modules.find((m) => !m.complete && m.expeditions.some((e) => e.questions_total > 0)) ?? data.modules[0] ?? null,
  [data]);
  useEffect(() => { if (current && !openId) setOpenId(current.id); }, [current, openId]);
  const open = data.modules.find((m) => m.id === openId) ?? current;

  const wall = useMemo(() => {
    if (!open) return null;
    const cleared = open.expeditions.reduce((n, e) => n + e.completions, 0);
    const total = open.expeditions.reduce((n, e) => n + e.required, 0);
    return { cleared, total };
  }, [open]);

  const pickTopic = (id: string) => {
    setPick(id);
    window.setTimeout(() => document.getElementById(`pn-stop-${id}`)
      ?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" }), 60);
  };

  const bossTheme = open?.boss ? themeFor(open.boss.slug, open.boss.name) : null;

  return (
    <div className="pn-wide pn-in pn-ascent3">
      <header className="pn-head pn-head-split">
        <h1>Ascent</h1>
        <LivesReadout lives={data.lives} onRefresh={reload} />
      </header>

      <div className="pn-asc-grid">
        <nav className="pn-asc-subjects" aria-label="Subjects">
          {data.modules.map((m, i) => {
            const isOpen = m.id === open?.id;
            const shut = m.unlocked === false;
            const pct = m.reps_total ? m.reps_done / m.reps_total : 0;
            return (
              <button key={m.id} type="button" className="pn-asc-subject" data-open={isOpen || undefined} data-shut={shut || undefined}
                      onClick={() => { setOpenId(m.id); setPick(null); }} aria-current={isOpen ? "true" : undefined}>
                <span className="pn-mono pn-asc-n">{String(i + 1).padStart(2, "0")}</span>
                <span className="pn-asc-subject-body">
                  <span className="pn-asc-subject-name">{m.name}</span>
                  <GlyphBar value={pct} />
                  <span className="pn-mono pn-asc-subject-meta">
                    {shut && m.blocked_by_module ? `opens after ${m.blocked_by_module}` : `${m.expeditions_done}/${m.expeditions_total} topics`}
                  </span>
                </span>
                {m.complete ? <Icons.Check width={13} height={13} /> : shut ? <Icons.Lock width={12} height={12} /> : null}
              </button>
            );
          })}
        </nav>

        {open && wall && (
          <motion.section key={open.id} className="pn-asc-main"
            initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: spring.glide }}>
            <header className="pn-asc-head">
              <p className="pn-mono pn-asc-kicker">Subject {String(data.modules.indexOf(open) + 1).padStart(2, "0")} · {open.expeditions_total} topics</p>
              <h2 className="pn-asc-name">{open.name}</h2>
            </header>

            <RouteWall mod={open} pick={pick} onPick={pickTopic} reduced={!!reduced} />
            <p className="pn-mono pn-asc-foot">{wall.cleared} of {wall.total} cells cleared</p>

            <motion.ol className="pn-trail pn-asc-trail" variants={stagger(0.06, 0.05)} initial="hidden" animate="show">
              {open.expeditions.map((e, i) => (
                <Stop key={e.id} exp={e} colour="var(--accent)" index={i}
                      last={i === open.expeditions.length - 1}
                      openPanel={pick === e.id}
                      moduleShut={open.unlocked === false}
                      moduleAfter={open.blocked_by_module ?? null}
                      outOfLives={data.lives.locked}
                      onToggle={() => setPick(pick === e.id ? null : e.id)}
                      onGo={(to) => navigate(to)} reduced={!!reduced} />
              ))}
            </motion.ol>

            <motion.div className="pn-rewards pn-asc-rewards" variants={stagger(0.1, 0.2)} initial="hidden" animate="show">
              <Reward kind="game" name={open.game?.name ?? "—"} sub={open.game?.tagline ?? ""}
                unlocked={!!open.game?.unlocked}
                hint={`Opens after ${Math.ceil(open.expeditions_total / 2)} of ${open.expeditions_total} topics`}
                colour="var(--accent)"
                onGo={open.game?.unlocked ? () => navigate(`/app/expeditions/${open.game!.slug}`) : undefined} />
              <Reward kind="boss" name={bossTheme?.name ?? open.boss?.name ?? "—"}
                sub={bossTheme ? `The final fight of ${open.name}. ${RULES[RULE_OF[bossTheme.element]].short}` : ""}
                unlocked={!!open.boss?.unlocked}
                hint={`Opens when all ${open.expeditions_total} topics are done`}
                colour={bossTheme?.colour ?? "var(--accent)"}
                art={bossTheme ? <BossModel theme={bossTheme} size={84} pose={open.boss?.unlocked ? "idle" : "shadow"} /> : undefined}
                state={open.boss?.state} cooldown={open.boss?.cooldown_seconds_left ?? 0}
                onGo={open.boss?.unlocked && open.boss.state !== "cooldown" ? () => navigate(`/app/bosses/${open.boss!.slug}`) : undefined} />
            </motion.div>
          </motion.section>
        )}
      </div>
    </div>
  );
};

type Cell = "done" | "now" | "shut";

const RouteWall: React.FC<{
  mod: RouteModule; pick: string | null; onPick: (id: string) => void; reduced: boolean;
}> = ({ mod, pick, onPick, reduced }) => {
  const [hover, setHover] = useState<string | null>(null);
  const exps = mod.expeditions;
  const shown = exps.find((e) => e.id === (hover ?? pick)) ?? null;

  const cellOf = (e: Expedition, rank: number, key: string): Cell => {
    if ((e.tiers_passed ?? []).includes(key)) return "done";
    const locked = e.questions_total === 0 || !e.unlocked || mod.unlocked === false;
    if (locked || rank > mod.open_tier_rank) return "shut";
    return "now";
  };

  const rows = TIERS.map((t, i) => ({ ...t, rank: i + 1 })).reverse();

  return (
    <div className="pn-wall" style={{ ["--cols" as string]: exps.length }}>
      <div className="pn-wall-grid" role="grid" aria-label={`${mod.name}: topics by difficulty`}>
        {rows.map((t, r) => {
          const fromGround = rows.length - 1 - r;
          const st = t.rank < mod.open_tier_rank ? "done" : t.rank === mod.open_tier_rank ? "now" : "ahead";
          return (
            <div key={t.key} className="pn-wall-row" role="row" data-state={st}>
              <span className="pn-mono pn-wall-tier" role="rowheader">
                <b>{t.name}</b><i>{t.label}</i>
                {st === "now" && <em>{mod.tier_cleared}/{mod.expeditions_total}</em>}
              </span>
              {exps.map((e, c) => {
                const cell = cellOf(e, t.rank, t.key);
                return (
                  <motion.button key={e.id} type="button" role="gridcell" className="pn-wall-cell"
                    data-cell={cell} data-col={(e.id === (hover ?? pick)) || undefined}
                    aria-label={`${e.name}, ${t.name}: ${cell === "done" ? "cleared" : cell === "now" ? "next" : "locked"}`}
                    onClick={() => onPick(e.id)}
                    onMouseEnter={() => setHover(e.id)} onMouseLeave={() => setHover(null)}
                    onFocus={() => setHover(e.id)} onBlur={() => setHover(null)}
                    initial={reduced ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: fromGround * 0.07 + c * 0.025, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
                  </motion.button>
                );
              })}
            </div>
          );
        })}
        <div className="pn-wall-row pn-wall-base" aria-hidden="true">
          <span />
          {exps.map((e, c) => (
            <span key={e.id} className="pn-mono pn-wall-num" data-col={(e.id === (hover ?? pick)) || undefined}
                  data-state={e.state}>
              {String(c + 1).padStart(2, "0")}
            </span>
          ))}
        </div>
      </div>
      <p className="pn-wall-caption" aria-live="polite">
        {shown && (
          <>
            <b>{shown.name}</b>
            <span className="pn-mono">{shown.completions}/{shown.required} difficulties{shown.state === "completed" ? " · cleared" : ""}</span>
          </>
        )}
      </p>
    </div>
  );
};

const Stop: React.FC<{
  exp: Expedition; colour: string; index: number; last: boolean;
  openPanel: boolean; outOfLives: boolean;
  moduleShut?: boolean; moduleAfter?: string | null;
  onToggle: () => void; onGo: (to: string) => void; reduced: boolean;
}> = ({ exp, colour, index, last, openPanel, outOfLives, moduleShut, moduleAfter,
        onToggle, onGo, reduced }) => {
  const locked = exp.questions_total > 0 && exp.state !== "completed"
    && (!exp.unlocked || !!moduleShut);

  return (
    <motion.li id={`pn-stop-${exp.id}`} className="pn-stop2" data-state={exp.state}
               style={{ ["--nc" as string]: colour }} variants={rise}>
      {!last && <span className="pn-trail-line" />}
      <button className="pn-stop2-btn" onClick={onToggle} aria-expanded={openPanel}>
        <span className="pn-stop2-glyph">
          <span className="pn-stop2-ring" />
          <span className="pn-stop2-core" />
          {locked && <Icons.Lock className="pn-stop2-lock" width={11} height={11} />}
        </span>
        <span className="pn-grow" style={{ minWidth: 0 }}>
          <span className="pn-stop2-name">{exp.name}</span>
          {exp.premise && <span className="pn-stop2-desc">{exp.premise}</span>}
        </span>
        {exp.questions_total === 0 ? <Tag>Unexplored</Tag>
          : locked ? <span className="pn-mono pn-stop2-locked">Locked</span>
          : <Reps passed={exp.tiers_passed ?? []} open={exp.tier_open} colour={colour} />}
      </button>

      <AnimatePresence>
        {openPanel && (
          <motion.div className="pn-stop2-panel"
            initial={reduced ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="pn-stop2-panel-in">
              {exp.questions_total === 0 ? (
                <p className="pn-faint" style={{ fontSize: "0.8rem", margin: 0 }}>
                  Nothing here yet.
                </p>
              ) : locked ? (
                <div className="pn-stop2-act">
                  <Icons.Lock width={13} height={13} style={{ color: "var(--text-faint)" }} />
                  <span className="pn-faint" style={{ fontSize: "0.82rem" }}>
                    {moduleShut && moduleAfter
                      ? <>Half of <strong style={{ color: "var(--text-soft)" }}>{moduleAfter}</strong> first.</>
                      : exp.blocked_by
                      ? <>Finish <strong style={{ color: "var(--text-soft)" }}>{exp.blocked_by}</strong> first.</>
                      : <>Finish the earlier topics in this module first.</>}
                  </span>
                </div>
              ) : (
                <div className="pn-stop2-act">
                  <Tag tone={difficultyTone(exp.tier_open ?? "easy")}>
                    {(exp.tier_open ?? "easy").replace(/^\w/, (c: string) => c.toUpperCase())}
                  </Tag>
                  <Tag>{exp.completions}/{exp.required} difficulties</Tag>
                  <span className="pn-grow" />
                  <Button
                    variant={exp.state === "completed" ? "secondary" : "primary"} size="sm"
                    disabled={outOfLives}
                    onClick={() => onGo(`/app/run/${exp.slug}`)}
                  >
                    {outOfLives ? "Out of lives"
                      : exp.state === "completed" ? "Run again"
                      : `${(exp.tier_open ?? "easy").replace(/^\w/, (c: string) => c.toUpperCase())} run`}
                    {!outOfLives && <Icons.ArrowRight />}
                  </Button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
};

const clock = (s: number) =>
  [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60]
    .map((n) => String(n).padStart(2, "0")).join(":");

const Reward: React.FC<{
  kind: "game" | "boss"; name: string; sub: string; unlocked: boolean;
  hint: string; colour: string; state?: string; cooldown?: number;
  onGo?: () => void; art?: React.ReactNode;
}> = ({ kind, name, sub, unlocked, hint, colour, state, cooldown = 0, onGo, art }) => (
  <motion.div className="pn-reward" data-unlocked={unlocked} data-art={art ? true : undefined}
              style={{ ["--nc" as string]: colour }}
              variants={rise} {...(unlocked ? lift : {})}>
    {art && <div className="pn-reward-art" aria-hidden="true">{art}</div>}
    <p className="pn-mono" style={{ color: unlocked ? colour : "var(--text-faint)" }}>
      {kind === "game" ? "Trial" : "Monster"}
    </p>
    <p className="pn-reward-name">{name}</p>
    {sub && (
      <p className="pn-faint" style={{ fontSize: "0.82rem", lineHeight: 1.5, margin: "0.3rem 0 0.9rem" }}>{sub}</p>
    )}
    {state === "cooldown" ? (
      <p className="pn-count" style={{ fontSize: "1.05rem" }}>{clock(cooldown)}</p>
    ) : unlocked && onGo ? (
      <Button variant={kind === "boss" ? "boss" : "secondary"} size="sm" onClick={onGo}>
        {kind === "boss" ? "Enter" : "Play"}<Icons.ArrowRight />
      </Button>
    ) : !unlocked ? (
      <span className="pn-mono pn-reward-lock"><Icons.Lock width={11} height={11} />{hint}</span>
    ) : null}
  </motion.div>
);

export default AscentPage;
