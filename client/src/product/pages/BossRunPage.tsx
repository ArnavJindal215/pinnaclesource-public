import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from "framer-motion";
import { useNavigate, useParams } from "react-router-dom";
import { useProgress } from "../AppShell";
import {
  answerBossDraw, chooseBossDraw, finishBossFight, getBossEncounter, openBossStages, revealBossDraw, saveBossDraft,
  startBossAttempt, submitCode,
} from "../api";
import { Button, ErrorState, Icons, Inline, Notice, Prompt, Skeleton, countWords, duration, shapeOfCode, useAsync } from "../ui";
import { CodeLines } from "../games/kit";
import Artefacts from "../Artefacts";
import CodeSandbox from "../sandbox/CodeSandbox";
import { BossEncounter, BossStage, Fragment, MechanicKind, MechanicState, StageReveal, StageVerdict } from "../types";
import { useTitle } from "../title";
import {
  ATTACK_MS, ATTACKS, AttackOverlay, BossTitle, Cinematic, IMPACT, FightHud, MonsterDots, Pose, RULES, Rule, SWORD, Strike, facesRight, themeFor,
} from "../bosses";
import { Underworld } from "../arenas/Underworld";
import { FIGURE_OF } from "../arenas/orbitPaint";
import { FIGURES } from "../arenas/figures";
import { CairnMood } from "../Tutorial";
import { Clock, Crystal, Frost, Fuse, Links, Rocks, Secs, TickState, Ticks, Words, spot, unspot } from "../arenas/Omen";
import RaceBattle from "./RaceBattle";
import { RACE_TIERS, RaceTier } from "../raceApi";
import { levelUp } from "../LevelUp";
import { sfx } from "../sfx";

const mmss = (s: number) =>
  `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;

const chainMult = (n: number) => Math.min(2, 1 + 0.25 * Math.max(0, n - 1));
const TIMED: MechanicKind[] = ["flare", "fall"];


const BossRunPage: React.FC = () => {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const shell = useProgress();
  const reduced = useReducedMotion();
  const shaker = useAnimationControls();

  const [entered, setEntered] = useState(false);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [cur, setCur] = useState<{ stage: BossStage | null; index: number; total: number } | null>(null);
  const [wave, setWave] = useState<Fragment[] | null>(null);
  const [verdict, setVerdict] = useState<StageVerdict | null>(null);
  const [tried, setTried] = useState(false);
  const [pick, setPick] = useState<number | null>(null);
  const [order, setOrder] = useState<number[]>([]);
  const [text, setText] = useState<Record<string, string>>({});
  const [code, setCode] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [deadlineAt, setDeadlineAt] = useState<number | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const timeUp = useRef(false);
  const [outcome, setOutcome] = useState<{
    seconds: number; damage: number; maxDamage: number;
    cleared: number; total: number; defeated: boolean; xp: number; timedOut: boolean;
    fell?: boolean;
    reopensAt: number;
    win: number;
    rule?: { kind: string; frozen?: number; pull?: number; best_chain?: number } | null;
  } | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [raceTier, setRaceTier] = useState<RaceTier>("medium");
  const [film, setFilm] = useState(true);
  useEffect(() => { if (problem && !entered) setFilm(false); }, [problem, entered]);
  const [ash, setAsh] = useState(0);
  const won = !!outcome?.defeated;
  useEffect(() => {
    if (!won) { setAsh(0); return; }
    const t = window.setTimeout(() => setAsh(0.86), 1100);
    return () => window.clearTimeout(t);
  }, [won]);
  const introRef = useRef<HTMLDivElement>(null);
  const figRef = useRef<HTMLDivElement>(null);
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);

  const [mech, setMech] = useState<MechanicState | null>(null);
  const mechRef = useRef<MechanicState | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [chain, setChain] = useState({ run: 0, best: 0 });
  const [results, setResults] = useState<Record<string, "hit" | "miss" | "landed">>({});
  const mark = (id: string, r: "hit" | "miss" | "landed") => setResults((m) => ({ ...m, [id]: r }));
  const skew = useRef(0);

  const [life, setLife] = useState(100);
  const [dealt, setDealt] = useState(0);
  const lifeRef = useRef(100), dealtRef = useRef(0);
  const [strike, setStrike] = useState<Strike | null>(null);
  const [youPose, setYouPose] = useState<CairnMood>("idle");
  const [bossPose, setBossPose] = useState<Pose>("idle");
  const ending = useRef(false);
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const state = useAsync(() => getBossEncounter(slug), [slug]);
  const boss: BossEncounter | null = state.data ?? null;
  const theme = themeFor(slug, boss?.name);
  const who = theme.name.replace(/^The /, "");
  useTitle(boss ? theme.name : null);
  const stages = useMemo(() => boss?.stages ?? [], [boss]);
  const stage = cur?.stage ?? null;

  const mod = shell.route?.modules.find((m) => m.boss?.slug === slug) ?? null;
  const tint = theme.colour ?? mod?.accent ?? "var(--boss)";

  const syncClock = (deadline?: string | null, serverNow?: string | null) => {
    if (serverNow) skew.current = Date.parse(serverNow) - Date.now();
    if (!deadline) return;
    setDeadlineAt(Date.parse(deadline) - skew.current);
  };

  const kind: MechanicKind = mech?.kind ?? boss?.mechanic?.kind ?? "none";
  const rule: Rule | null = kind === "none" ? null : kind;

  const applyMech = (m?: MechanicState | null) => {
    if (!m || !m.kind) return;
    const prev = mechRef.current;
    const next = { ...(prev ?? {}) } as MechanicState;
    for (const [k, v] of Object.entries(m)) if (v !== undefined) (next as unknown as Record<string, unknown>)[k] = v;
    mechRef.current = next;
    setMech(next);
    if (m.deadline) syncClock(m.deadline, m.server_now);
    if (!prev) return;
    const fresh = (next.frozen ?? []).filter((id) => !(prev.frozen ?? []).includes(id));
    if (fresh.length) later(() => sfx.lock(), 300);
    const pulled = (next.pull ?? 0) - (prev.pull ?? 0);
    if (pulled > 0) later(() => sfx.pull(), 900);
  };

  const dueAt = (id: string): number | null => {
    if (!TIMED.includes(kind)) return null;
    const due = mech?.due?.[id];
    if (due) return Date.parse(due) - skew.current;
    const at = mech?.opened?.[id], secs = mech?.limits?.[id];
    if (!at || !secs) return null;
    return Date.parse(at) - skew.current + secs * 1000;
  };

  const LANDS = Math.round(ATTACK_MS * IMPACT);

  const play = (s: Omit<Strike, "id">) => {
    const id = Date.now() + Math.random();
    setStrike({ ...s, id });
    later(() => setStrike((cur) => (cur?.id === id ? null : cur)), s.ko ? 2600 : 1500);
  };
  const bossHits = (damage: number) => {
    const list = ATTACKS[theme.element];
    const attack = list[Math.floor(Math.random() * list.length)];
    play({ by: "boss", attack, damage });
    sfx.attack(theme.element, attack.fx);
    setBossPose("attack");
    later(() => setYouPose("alarm"), LANDS);
    if (!reduced) void shaker.start({ x: [0, -18, 14, -9, 6, -3, 0], transition: { duration: 0.5, delay: LANDS / 1000 } });
    later(() => { setBossPose("idle"); setYouPose("idle"); }, LANDS + 620);
  };
  const youHit = (damage: number) => {
    const attack = SWORD[Math.floor(Math.random() * SWORD.length)];
    play({ by: "you", attack, damage });
    sfx.strike(attack.fx);
    if (kind === "fall") later(() => sfx.shatter(), 380);
    setYouPose("strike");
    later(() => { setBossPose("hit"); sfx.hit(); }, LANDS);
    if (!reduced) void shaker.start({ x: [0, 7, -5, 3, 0], transition: { duration: 0.32, delay: LANDS / 1000 } });
    later(() => { setBossPose("idle"); setYouPose("idle"); }, LANDS + 620);
  };
  const syncFight = (hp?: number | null, d?: number | null, mult = 1) => {
    if (typeof hp === "number") {
      if (hp < lifeRef.current) bossHits(lifeRef.current - hp);
      lifeRef.current = hp; setLife(hp);
    }
    if (typeof d === "number") {
      if (d > dealtRef.current) youHit(Math.round((d - dealtRef.current) * mult));
      dealtRef.current = d; setDealt(d);
    }
  };

  const win = boss?.win_damage ?? 100;
  const shown = dealt;
  const bossLeft = Math.max(0, win - shown);

  const link = (id: string, clean: boolean) => {
    if (kind !== "chain") return 1;
    if (!clean) {
      if (chain.run > 1) later(() => sfx.chainBreak(), 700);
      setChain((c) => ({ ...c, run: 0 }));
      return 1;
    }
    const run = chain.run + 1, m = chainMult(run);
    setChain((c) => ({ run, best: Math.max(c.best, run) }));
    later(() => sfx.chain(run), 650);
    return m;
  };

  useEffect(() => {
    if (!entered || outcome || deadlineAt === null) return;
    const tick = () => { setNow(Date.now()); setLeft(Math.max(0, Math.ceil((deadlineAt - Date.now()) / 1000))); };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [entered, outcome, deadlineAt]);

  const finish = async () => {
    if (!attemptId) return;
    setBusy(true); setProblem(null);
    try {
      const out = await finishBossFight(attemptId);
      setOutcome({
        rule: out.mechanic ?? null,
        seconds: out.time_taken_seconds,
        damage: out.damage ?? shown,
        maxDamage: out.max_damage ?? 100,
        cleared: out.stages_cleared, total: out.stages_total,
        defeated: !!out.defeated, xp: out.xp, timedOut: !!out.timed_out, fell: !!out.fell,
        win: out.win_damage ?? win,
        reopensAt: out.cooldown_until ? Date.parse(out.cooldown_until)
                                      : Date.now() + (boss?.cooldown_hours ?? 3) * 3600_000,
      });
      void shell.refresh();
    } catch (cause) {
      ending.current = false;
      setProblem(cause instanceof Error ? cause.message : "Could not end the fight.");
    } finally { setBusy(false); }
  };

  const applyReveal = (r: StageReveal) => {
    applyMech(r.mechanic);
    syncClock(r.mechanic?.deadline, r.server_now);
    syncFight(r.player_hp, r.dealt);
    setCur({ stage: r.stage, index: r.index ?? r.total, total: r.total });
    setWave(r.wave ?? null);
    setVerdict(null); setPick(null); setOrder([]); setTried(false);
    const open = r.open ?? !!r.stage;
    if (!open && !r.fell && !r.won && !ending.current) { ending.current = true; later(() => void finish(), 600); }
  };

  const choose = async (stageId: string) => {
    if (!attemptId || busy) return;
    setBusy(true); setProblem(null);
    try {
      sfx.click();
      applyReveal(await chooseBossDraw(attemptId, stageId));
    } catch (cause) {
      setProblem(cause instanceof Error ? cause.message : "Couldn't target that rock.");
    } finally { setBusy(false); }
  };

  const reveal = async (id: string, _moveOn = false) => {
    setBusy(true); setProblem(null);
    try {
      applyReveal(await revealBossDraw(id));
    } catch (cause) {
      setProblem(cause instanceof Error ? cause.message : "Couldn't load the next question.");
    } finally { setBusy(false); }
  };

  useEffect(() => {
    if (!boss?.attempt_id) return;
    setAttemptId(boss.attempt_id);
    syncClock(boss.deadline, boss.server_now);
    mechRef.current = null;
    applyMech(boss.mechanic);
    lifeRef.current = boss.mechanic?.player_hp ?? 100; setLife(lifeRef.current);
    dealtRef.current = boss.mechanic?.dealt ?? 0; setDealt(dealtRef.current);
    if (boss.mechanic?.kind === "chain") {
      let run = 0, best = 0;
      Object.entries(boss.responses ?? {})
        .sort(([, a], [, b]) => Date.parse(a.at ?? "") - Date.parse(b.at ?? ""))
        .forEach(([, r]) => {
          if (r.cleared && r.first_correct !== false) { run += 1; best = Math.max(best, run); } else run = 0;
        });
      setChain({ run, best });
    }
    setEntered(true);
    if (theme.element !== "code") void reveal(boss.attempt_id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boss]);

  const begin = async () => {
    if (!boss) return;
    setBusy(true); setProblem(null);
    try {
      const a = await startBossAttempt(boss.id);
      setAttemptId(a.attempt_id);
      syncClock(a.deadline, a.server_now);
      mechRef.current = null;
      applyMech(a.mechanic);
      lifeRef.current = a.mechanic?.player_hp ?? 100; setLife(lifeRef.current);
      dealtRef.current = a.mechanic?.dealt ?? 0; setDealt(dealtRef.current);
      setEntered(true);
      if (theme.element !== "code") await reveal(a.attempt_id);
    } catch (cause) {
      setProblem(cause instanceof Error ? cause.message : "Could not begin.");
    } finally { setBusy(false); }
  };

  const writeText = (stageId: string, value: string) => {
    setText((t) => ({ ...t, [stageId]: value }));
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      if (attemptId) void saveBossDraft(attemptId, { ...text, [stageId]: value }).catch(() => {});
    }, 1200);
  };
  useEffect(() => () => { if (saveTimer.current) clearTimeout(saveTimer.current); }, []);

  const settle = async (response: Record<string, unknown>) => {
    if (!attemptId || !stage) return;
    setBusy(true); setProblem(null);
    try {
      const out = await answerBossDraw(attemptId, stage.id, Number(response.choice));
      setVerdict(out);
      mark(stage.id, out.cleared ? "hit" : out.late ? "landed" : "miss");
      link(stage.id, !!out.cleared);
      applyMech(out.mechanic);
      if (kind === "fall" && wave) wave.forEach((f) => mark(f.id, out.cleared ? "hit" : "landed"));
      syncFight(out.mechanic?.player_hp, out.mechanic?.dealt);
    } catch (cause) {
      setProblem(cause instanceof Error ? cause.message : "Couldn't save that answer. Try again.");
    } finally { setBusy(false); }
  };

  useEffect(() => { if (stage?.id) sfx.reveal(); }, [stage?.id]);
  const secsLeft = (() => { if (!stage) return null; const d = dueAt(stage.id); return d === null ? null : Math.ceil((d - now) / 1000); })();
  useEffect(() => {
    if (secsLeft === null || secsLeft > 10 || secsLeft <= 0 || verdict) return;
    sfx.tick(secsLeft <= 3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secsLeft]);

  const done = !!stage && !!verdict && (stage.kind !== "fix" || verdict.cleared);
  const timedId = stage?.id ?? (kind === "fall" ? wave?.[0]?.id : undefined);
  const burnt = !!timedId && !done && (() => { const d = dueAt(timedId); return d !== null && now >= d; })();
  const told = useRef(new Set<string>());
  useEffect(() => {
    if (!burnt || !timedId || told.current.has(timedId)) return;
    told.current.add(timedId);
    if (kind === "fall" && wave) wave.forEach((f) => mark(f.id, "landed")); else mark(timedId, "landed");
    if (!verdict && !tried) syncFight(Math.max(0, lifeRef.current - 34));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [burnt]);

  const end = (ko: "you" | "boss") => {
    if (ending.current) return;
    ending.current = true;
    later(() => {
      if (ko === "boss") { setBossPose("down"); sfx.victory(); } else sfx.defeat();
      play({ by: ko === "boss" ? "you" : "boss", attack: { name: "", fx: ko === "boss" ? "ring" : "vortex" }, damage: 0, ko });
      later(() => void finish(), 2400);
    }, 1300);
  };
  useEffect(() => {
    if (!entered || outcome || !attemptId || theme.element === "code") return;
    if (life <= 0) end("you");
    else if (boss && shown >= win) end("boss");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [life, shown, entered]);

  useEffect(() => {
    if (left !== 0 || outcome || timeUp.current || !attemptId || ending.current) return;
    timeUp.current = true; ending.current = true;
    void finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, outcome, attemptId]);
  const over = left === 0;

  const style = { ["--nc" as string]: tint, ["--bel" as string]: theme.bg, ["--bglow" as string]: theme.glow,
    ["--ac" as string]: theme.colour, ["--ag" as string]: theme.glow } as React.CSSProperties;
  const aspect = FIGURES[FIGURE_OF[theme.element]].aspect;
  const wide = vp.w >= 900;
  const world = (walls: number, dense = 1, source?: React.RefObject<HTMLElement | null>, heat = 0) => (
    <Underworld colour={theme.colour} glow={theme.glow} bg={theme.bg} weather={theme.element} walls={walls} dense={dense} source={source} heat={heat} />
  );
  const parallax = (e: React.PointerEvent) => {
    const el = introRef.current;
    if (!el || reduced || e.pointerType !== "mouse") return;
    el.style.setProperty("--mx", ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3));
    el.style.setProperty("--my", ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3));
  };

  if (state.error) {
    return (
      <div className="pn-mid">
        <ErrorState message={state.error} onRetry={state.reload} />
        <div className="pn-row" style={{ justifyContent: "center", marginTop: "1rem" }}>
          <Button variant="ghost" onClick={() => navigate("/app/bosses")}>
            <Icons.ArrowLeft />Back to Tartarus
          </Button>
        </div>
      </div>
    );
  }

  if (!boss) {
    return <div className="pn-mid"><Skeleton w="40%" h={30} style={{ marginBottom: 24 }} />
      <Skeleton h={320} /></div>;
  }

  if (outcome) {
    const restMs = Math.max(0, outcome.reopensAt - Date.now());
    const restH = Math.ceil(restMs / 3600_000);
    const reopens = `Returns in ${restH} hour${restH === 1 ? "" : "s"}`;
    const again = () => {
      setOutcome(null); setEntered(false); setAttemptId(null); setCur(null);
      setDeadlineAt(null); setLeft(null); timeUp.current = false; ending.current = false;
      mechRef.current = null; setMech(null); setChain({ run: 0, best: 0 });
      told.current.clear(); setStrike(null); setResults({}); setWave(null);
      lifeRef.current = 100; setLife(100); dealtRef.current = 0; setDealt(0);
      setYouPose("idle"); setBossPose("idle");
      state.reload();
    };
    const ratio = Math.min(1, outcome.damage / Math.max(1, outcome.win));
    const outH = Math.round(Math.min(vp.h * (wide ? 0.44 : 0.36), (vp.w * 0.82) / aspect, 480));
    const ease = [0.22, 1, 0.36, 1] as const;
    return (
      <div className="pn-mid pn-boss pn-in pn-tr pn-bo-page" data-element={theme.element} style={style}>
        {world(0.16)}
        <section className="pn-bo" aria-labelledby="pn-bout-name">
          <div className="pn-bo-fig" aria-hidden="true">
            <MonsterDots theme={theme} height={outH} pad={24} pose={outcome.defeated ? "down" : "attack"} fade={ash}
                         flip={facesRight(theme.element)} build={reduced ? null : 0.1} />
            <i className="pn-tt-floor" />
          </div>
          <motion.div className="pn-bo-copy" initial={reduced ? false : { opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: reduced ? 0 : 0.6, ease }}>
            <p className="pn-bo-kicker" data-won={outcome.defeated || undefined}>
              {outcome.defeated ? "Beaten"
                : theme.element === "code" ? `${who} finished first`
                : outcome.fell ? "Out of health" : outcome.timedOut ? "Time's up" : "Not beaten"}
            </p>
            <h1 className="pn-bo-name" id="pn-bout-name"><BossTitle name={theme.name} /></h1>
            <dl className="pn-bo-reads">
              <div><dt>Damage</dt><dd>{outcome.damage}<small>/{outcome.win}</small></dd></div>
              <div><dt>Time</dt><dd>{duration(outcome.seconds)}</dd></div>
              <div><dt>XP</dt><dd data-sign={outcome.xp > 0 ? "up" : outcome.xp < 0 ? "down" : undefined}>{outcome.xp > 0 ? `+${outcome.xp}` : outcome.xp < 0 ? `\u2212${Math.abs(outcome.xp)}` : "0"}</dd></div>
            </dl>
            <span className="pn-bo-bar" aria-hidden="true">
              <motion.i initial={reduced ? false : { scaleX: 0 }} animate={{ scaleX: ratio }} transition={{ duration: 1.3, delay: reduced ? 0 : 1, ease }} />
            </span>
            {restMs > 0 && <p className="pn-bo-note">{reopens}.</p>}
            <div className="pn-bo-go">
              {restMs === 0 && (
                <button type="button" className="pn-pit-cta" onClick={again}><span>Fight again</span><Icons.ArrowRight /></button>
              )}
              <button type="button" className={restMs === 0 ? "pn-tr-ghost" : "pn-pit-cta"} onClick={() => navigate("/app/bosses")}>
                <span>Tartarus</span>{restMs === 0 ? null : <Icons.ArrowRight />}
              </button>
            </div>
          </motion.div>
        </section>
      </div>
    );
  }

  const canFight = boss.endless ? (boss.pool_size ?? 1) > 0 : stages.length > 0;
  if (!entered) {
    const tierPicker = (
    <div className="pn-race-tiers" role="radiogroup" aria-label="Difficulty">
      {RACE_TIERS.map((t) => (
        <button key={t.key} type="button" role="radio" aria-checked={raceTier === t.key}
                className="pn-race-tier" data-on={raceTier === t.key || undefined}
                onClick={() => setRaceTier(t.key)}>
          <b>{t.label}</b>
          <span className="pn-mono">{Math.round(t.seconds / 60)} min · +{t.xp} XP</span>
        </button>
      ))}
    </div>
    );
    const fight = () => { if (!busy) void begin(); };
    if (film && canFight) {
      return (
        <div className="pn-mid pn-boss pn-in" data-element={theme.element} style={style}>
          <Cinematic theme={theme} busy={busy} onFight={fight}
            onBack={() => navigate("/app/bosses")} onRules={() => setFilm(false)}
            extra={theme.element === "code" ? <div className="pn-cine2-tiers">{tierPicker}</div> : undefined} />
        </div>
      );
    }
    const inH = Math.round(wide
      ? Math.min(vp.h * 0.66, (vp.w * 0.46) / aspect, 600)
      : Math.min(vp.h * 0.36, (vp.w * 0.8) / aspect));
    return (
      <div ref={introRef} className="pn-mid pn-boss pn-in pn-tr pn-bi-page" data-element={theme.element} style={style} onPointerMove={parallax}>
        {world(0.16, 1, figRef)}
        <div className="pn-bi">
          <div className="pn-bi-copy">
            <button type="button" className="pn-tr-back" onClick={() => navigate("/app/bosses")}>
              <Icons.ArrowLeft width={14} height={14} /><span>Tartarus</span>
            </button>
            <p className="pn-tt-kicker">{theme.epithet}</p>
            <h1 className="pn-tt-name"><BossTitle name={theme.name} /></h1>
            {rule && (
              <div className="pn-bi-rule">
                <h2>{RULES[rule].name}</h2>
                <p>{RULES[rule].plain}</p>
              </div>
            )}
            {theme.element === "code" ? tierPicker : (
              <dl className="pn-bi-facts">
                <div><dt>Your health</dt><dd>100</dd></div>
                <div><dt>Wrong answer</dt><dd data-bad>−34</dd></div>
                {TIMED.includes(kind)
                  ? <div><dt>Each question</dt><dd>{kind === "fall" ? "30s" : "20s"}</dd></div>
                  : <div><dt>Clock</dt><dd>{mmss(boss.time_limit_seconds ?? 900)}</dd></div>}
              </dl>
            )}
            {canFight && (
              <div className="pn-bi-go">
                <button type="button" className="pn-pit-cta" onClick={fight} disabled={busy}>
                  <span>{busy ? "Starting…" : `Face ${who}`}</span><Icons.ArrowRight />
                </button>
                <button type="button" className="pn-tr-ghost" onClick={() => setFilm(true)}>Replay intro</button>
              </div>
            )}
            {problem && <div style={{ marginTop: "1.2rem" }}><Notice tone="error">{problem}</Notice></div>}
            {!canFight && <div style={{ marginTop: "1.2rem" }}><Notice tone="error">This monster has no questions published yet.</Notice></div>}
          </div>
          <div className="pn-bi-fig" ref={figRef} aria-hidden="true">
            <MonsterDots theme={theme} height={inH} pad={28} host={figRef} flip={facesRight(theme.element)} build={reduced ? null : 0.1} />
            <i className="pn-tt-floor" />
          </div>
        </div>
      </div>
    );
  }

  if (theme.element === "code" && attemptId) {
    return (
      <div className="pn-mid pn-boss pn-in pn-tr pn-race-page" data-element={theme.element} style={style}>
        {world(0.1, 0.6)}
        <div className="pn-race-ghost" aria-hidden="true">
          <MonsterDots theme={theme} height={Math.round(Math.min(vp.h * 0.78, (vp.w * 0.5) / aspect, 720))} pad={20} flip={facesRight(theme.element)} />
        </div>
        <RaceBattle attemptId={attemptId} theme={theme} tier={raceTier} onLeave={() => navigate("/app/bosses")} onDone={(f) => {
          setOutcome({
            seconds: f.time_taken_seconds, damage: f.damage, maxDamage: f.max_damage,
            cleared: f.stages_cleared, total: f.stages_total, defeated: f.defeated, xp: f.xp,
            timedOut: f.timed_out, win: f.win_damage,
            reopensAt: Date.parse(f.cooldown_until),
          });
          if (f.award?.levelled_up && f.award.level) { const lv = f.award.level; window.setTimeout(() => levelUp(lv), 1200); }
          void shell.refresh();
        }} />
      </div>
    );
  }

  const frozenLeft = stage?.frozen_until ? Math.max(0, Math.ceil((Date.parse(stage.frozen_until) - skew.current - now) / 1000)) : 0;
  const index = cur?.index ?? 0;
  const statusOf = (i: number): TickState => {
    const s = stages[i];
    if (!s) return "ahead";
    if ((mech?.frozen ?? []).includes(s.id)) return "frozen";
    if (results[s.id]) return results[s.id];
    if (i === index) return "now";
    if (i < index) { const r = boss.responses?.[s.id]; return r ? (r.cleared ? "hit" : "miss") : "landed"; }
    const d = dueAt(s.id);
    return d !== null && now >= d ? "landed" : "ahead";
  };
  const shut = over || burnt || ending.current || frozenLeft > 0;
  const fuseOf = (id?: string | null) => {
    if (!id || !TIMED.includes(kind)) return null;
    const d = dueAt(id);
    if (d === null) return null;
    const l = mech?.limits?.[id] ?? (kind === "flare" ? 20 : 30);
    return { p: Math.max(0, Math.min(1, 1 - (d - now) / (l * 1000))), secs: Math.max(0, Math.ceil((d - now) / 1000)) };
  };
  const fuse = !verdict && !burnt ? fuseOf(timedId) : null;
  const low = !!fuse && fuse.secs <= 5;
  const waveState: "falling" | "shattered" | "landed" = wave && wave.some((f) => results[f.id] === "hit") ? "shattered"
    : wave && (burnt || wave.some((f) => results[f.id] === "landed" || results[f.id] === "miss")) ? "landed" : "falling";
  const norm = (t: string) => t.replace(/\s+/g, " ").trim();
  const answerAt = verdict?.answer && stage ? stage.options.findIndex((o) => norm(o) === norm(verdict.answer!)) : -1;
  const parts = (stage?.brief ?? "").split(/\n{2,}/).map((t) => t.trim()).filter(Boolean);
  const ask = parts.length ? parts[parts.length - 1] : stage?.title ?? "";
  const context = parts.slice(0, -1);
  const scroll = (stage?.artefacts ?? []).filter((x) => x.type === "code");
  const rest = (stage?.artefacts ?? []).filter((x) => x.type !== "code");
  const next = () => { if (attemptId) void reveal(attemptId); };
  const mult = kind === "chain" ? chainMult(chain.run) : 1;
  const pulled = mech?.pull ?? 0;

  const omen = (
    <span className="pn-omen">
      {kind === "chain" && <Links run={chain.run} mult={mult} />}
      {kind === "freeze" && <Crystal armed={!!mech?.freeze_next} />}
      {fuse && <Secs value={fuse.secs} low={low} />}
    </span>
  );

  return (
    <div className="pn-mid pn-boss pn-in pn-tr pn-fight" data-element={theme.element} data-low={low || undefined} style={style}>
      {world(0.1, 0.8, undefined, fuse ? fuse.p : 0)}
      <AttackOverlay strike={strike} theme={theme} />

      <motion.div animate={shaker} className="pn-fight-in">
        <div className="pn-ftop">
          <button type="button" className="pn-tr-back pn-ftop-back" onClick={() => navigate("/app/bosses")} aria-label="Leave the fight">
            <Icons.ArrowLeft width={14} height={14} /><span>Leave</span>
          </button>
          {!TIMED.includes(kind) && <Clock left={left} total={boss.time_limit_seconds ?? 900} pulled={kind === "pull" ? pulled : 0} />}
        </div>

        <AnimatePresence mode="wait" initial={false}>
        {!stage && kind === "fall" && wave ? (
          <motion.section key="wave" className="pn-fcard pn-fcard--wave" data-state={waveState}
            initial={reduced ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}
            transition={{ type: "spring", stiffness: 260, damping: 28 }}>
            {fuse && <Fuse p={fuse.p} kind="fall" low={low} />}
            <header className="pn-fcard-bar">
              <Ticks count={stages.length} index={index} statusOf={statusOf} />
              {omen}
            </header>
            <h1 className="pn-fq">{burnt ? "It landed." : "Break one before it lands."}</h1>
            <Rocks wave={wave} state={waveState} p={fuseOf(wave[0]?.id)?.p ?? 1} onChoose={(id) => void choose(id)} choosing={busy} />
            {burnt && (
              <footer className="pn-fnext">
                <button type="button" className="pn-fgo" onClick={next} disabled={busy}><span>Next wave</span><Icons.ArrowRight /></button>
              </footer>
            )}
            {problem && <div className="pn-fproblem"><Notice tone="error">{problem}</Notice></div>}
          </motion.section>
        ) : !stage ? (
          <motion.div key="wait" className="pn-fwait" initial={false} exit={{ opacity: 0 }}>
            {problem ? <Notice tone="error">{problem}</Notice> : <span className="pn-fwait-dots" aria-label="Loading"><i /><i /><i /></span>}
          </motion.div>
        ) : (
        <motion.section key={stage.id} className="pn-fcard" data-kind={stage.kind} onPointerMove={spot} onPointerLeave={unspot}
          data-state={verdict ? (verdict.cleared ? "right" : "wrong") : burnt ? "burnt" : frozenLeft > 0 ? "frozen" : undefined}
          initial={reduced ? false : { opacity: 0, y: 28, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduced ? undefined : { opacity: 0, y: -14, scale: 0.99, transition: { duration: 0.18 } }}
          transition={{ type: "spring", stiffness: 240, damping: 26 }}>
          {fuse && <Fuse p={fuse.p} kind={kind === "fall" ? "fall" : "flare"} low={low} />}
          <header className="pn-fcard-bar">
            <Ticks count={stages.length} index={index} statusOf={statusOf} />
            {omen}
          </header>

          {context.map((c, i) => <p key={i} className="pn-fctx"><Inline text={c} /></p>)}
          {stage.kind === "fix" ? (
            <>
              <h1 className="pn-fq">{stage.title}</h1>
              {stage.question?.prompt && (
                <div className="pn-fprompt"><Prompt text={stage.question.prompt} shape={shapeOfCode(stage.question.kind, stage.question.starter)} /></div>
              )}
            </>
          ) : (
            <h1 className="pn-fq" data-long={ask.length > 110 || undefined}><Words text={ask} /></h1>
          )}

          {scroll.map((x, i) => x.type === "code" && (
            <div key={i} className="pn-fwell"><CodeLines text={x.lines.join("\n")} className="pn-fcode" /></div>
          ))}
          {rest.length > 0 && <Artefacts items={rest} />}

          {stage.kind === "pick" && (
            <div className="pn-fopts" data-mono={/\b(prints?|outputs?|returns?|evaluates?|shows?)\b/i.test(ask) || undefined}>
              {stage.options.map((o, i) => {
                const st = !verdict ? (pick === i ? "picked" : "idle")
                  : pick === i ? (verdict.cleared ? "right" : "wrong")
                  : i === answerAt && !verdict.cleared ? "answer" : "idle";
                return (
                  <motion.button key={i} type="button" className="pn-fopt" data-state={st}
                    disabled={busy || shut || !!verdict}
                    initial={reduced ? false : { opacity: 0, x: -10 }} animate={{ opacity: verdict && st === "idle" ? 0.34 : 1, x: 0 }}
                    transition={{ duration: 0.4, delay: reduced || verdict ? 0 : 0.08 + i * 0.045, ease: [0.22, 1, 0.36, 1] }}
                    onClick={() => { setPick(i); void settle({ choice: i }); }}>
                    <span className="pn-fopt-key" aria-hidden="true">
                      {st === "right" || st === "answer" ? <Icons.Check width={12} height={12} /> : st === "wrong" ? <Icons.X width={12} height={12} /> : "ABCDEF"[i]}
                    </span>
                    <span className="pn-fopt-t">{o}</span>
                  </motion.button>
                );
              })}
            </div>
          )}

          {stage.kind === "order" && (
            <>
              <div className="pn-fopts">
                {stage.options.map((o, i) => {
                  const at = order.indexOf(i);
                  return (
                    <button key={i} type="button" className="pn-fopt" data-state={verdict ? (verdict.cleared ? "right" : at >= 0 ? "wrong" : "idle") : at >= 0 ? "picked" : "idle"}
                            disabled={busy || shut || !!verdict}
                            onClick={() => setOrder((c) => c.includes(i) ? c.filter((n) => n !== i) : [...c, i])}>
                      <span className="pn-fopt-key" aria-hidden="true">{at >= 0 ? at + 1 : ""}</span>
                      <span className="pn-fopt-t">{o}</span>
                    </button>
                  );
                })}
              </div>
              {!verdict && (
                <div className="pn-fact">
                  <button type="button" className="pn-tr-ghost" onClick={() => setOrder([])} disabled={!order.length || shut}>Clear</button>
                  <button type="button" className="pn-fgo" disabled={busy || shut || order.length !== stage.options.length}
                          onClick={() => void settle({ order })}><span>Lock order</span><Icons.Check /></button>
                </div>
              )}
            </>
          )}

          {stage.kind === "fix" && stage.question && (
            <div className="pn-feditor">
              <CodeSandbox
                skin="night" accent={theme.colour} submitLabel="Strike"
                starter={stage.question.starter ?? ""}
                exampleTest={stage.question.exampleTest}
                spec={stage.question.spec ?? undefined}
                runtime={stage.question.runtime ?? {}}
                value={code[stage.id] ?? ""}
                onChange={(c) => setCode((m) => ({ ...m, [stage.id]: c }))}
                disabled={busy || shut || !!verdict?.cleared}
                height={300}
                onSubmit={async (c) => {
                  const v = await submitCode(attemptId!, stage.question!.id, c);
                  const first = !tried;
                  setTried(true);
                  const m0 = first ? link(stage.id, v.correct && v.first_correct !== false) : 1;
                  if (v.correct) { if (kind === "fall" && wave) wave.forEach((f) => mark(f.id, "hit")); else mark(stage.id, "hit"); }
                  setVerdict(v.correct ? { cleared: true, hp: stage.hp, graded: true, answer: null }
                    : { cleared: false, hp: 0, graded: true, answer: null, solution: v.review?.solution ?? null });
                  if (v.mechanic) applyMech(v.mechanic);
                  try {
                    const m = await openBossStages(attemptId!, []);
                    applyMech(m);
                    syncFight(m.player_hp, m.dealt, m0);
                  } catch { syncFight(v.correct ? undefined : Math.max(0, lifeRef.current - 15), v.correct ? dealtRef.current + stage.hp : undefined, m0); }
                  return v;
                }}
              />
            </div>
          )}

          {stage.kind === "write" && (
            <>
              <textarea className="pn-farea" value={text[stage.id] ?? ""} disabled={busy || !!verdict}
                        onChange={(e) => writeText(stage.id, e.target.value)} aria-label={ask} />
              {!verdict && (
                <div className="pn-fact">
                  <span className="pn-fcount" data-ok={!stage.min_words || countWords(text[stage.id] ?? "") >= stage.min_words || undefined}>
                    {countWords(text[stage.id] ?? "")}{stage.min_words ? <small>/{stage.min_words}</small> : null}
                  </span>
                  <button type="button" className="pn-fgo" disabled={busy || shut}
                          onClick={() => void settle({ text: text[stage.id] ?? "" })}><span>Send</span><Icons.ArrowRight /></button>
                </div>
              )}
            </>
          )}

          <AnimatePresence>
            {frozenLeft > 0 && !verdict && <Frost key="frost" left={frozenLeft} />}
          </AnimatePresence>

          <AnimatePresence initial={false}>
            {(burnt || (verdict && !(stage.kind === "fix" && !verdict.cleared && !verdict.solution))) && (
              <motion.footer key="next" className="pn-fnext"
                initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.3, delay: reduced ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}>
                {verdict && !verdict.cleared && verdict.answer && answerAt < 0 && (
                  <p className="pn-fans">{verdict.answer}</p>
                )}
                {verdict?.solution && (
                  <div className="pn-fwell pn-fwell--sol"><CodeLines text={verdict.solution} className="pn-fcode" /></div>
                )}
                <div className="pn-fact">
                  {burnt && !verdict && <span className="pn-fsay">{kind === "fall" ? "It landed." : "Out of time."}</span>}
                  {verdict?.late && <span className="pn-fsay">Too late.</span>}
                  {stage.kind === "fix" && verdict && !verdict.cleared ? (
                    <button type="button" className="pn-tr-ghost" disabled={busy}
                            onClick={() => { mark(stage.id, "miss"); next(); }}>{kind === "fall" ? "Let it land" : "Move on"}</button>
                  ) : (
                    <button type="button" className="pn-fgo" disabled={busy || ending.current} onClick={next}>
                      <span>Next</span><Icons.ArrowRight />
                    </button>
                  )}
                </div>
              </motion.footer>
            )}
          </AnimatePresence>
          {stage.kind === "fix" && verdict && !verdict.cleared && !verdict.solution && (
            <div className="pn-fact pn-fact--quiet">
              <button type="button" className="pn-tr-ghost" disabled={busy}
                      onClick={() => { mark(stage.id, "miss"); next(); }}>{kind === "fall" ? "Let it land" : "Move on"}</button>
            </div>
          )}

          {problem && <div className="pn-fproblem"><Notice tone="error">{problem}</Notice></div>}
        </motion.section>
        )}
        </AnimatePresence>
      </motion.div>

      <FightHud theme={theme} you={life} boss={bossLeft} bossMax={win} youPose={youPose} bossPose={bossPose} />
    </div>
  );
};

export default BossRunPage;
