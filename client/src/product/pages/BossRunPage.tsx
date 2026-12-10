import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from "framer-motion";
import { useNavigate, useParams } from "react-router-dom";
import { useProgress } from "../AppShell";
import {
  answerBossDraw, chooseBossDraw, finishBossFight, getBossEncounter, openBossStages, revealBossDraw, saveBossDraft,
  startBossAttempt, submitCode,
} from "../api";
import { Button, ErrorState, Icons, Inline, Notice, Prompt, Skeleton, countWords, duration, shapeOfCode, useAsync } from "../ui";
import Artefacts from "../Artefacts";
import CodeSandbox from "../sandbox/CodeSandbox";
import { BossEncounter, BossStage, Fragment, MechanicKind, MechanicState, StageReveal, StageVerdict } from "../types";
import { useTitle } from "../title";
import {
  ATTACK_MS, ATTACKS, AttackOverlay, BossModel, Cinematic, IMPACT, FIGHT_RULES, FightHud, PLANET, Pose, RULES, Rule, RuleName, SWORD, Scene, Strike, themeFor,
} from "../bosses";
import { CairnMood } from "../Tutorial";
import { FieldStatus, ThreatField } from "../arenas/ThreatField";
import RaceBattle from "./RaceBattle";
import { RACE_TIERS, RaceTier } from "../raceApi";
import { levelUp } from "../LevelUp";
import { sfx } from "../sfx";

const mmss = (s: number) =>
  `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;

const chainMult = (n: number) => Math.min(2, 1 + 0.25 * Math.max(0, n - 1));
const TIMED: MechanicKind[] = ["flare", "fall"];


const KindIcon: React.FC<{ kind: BossStage["kind"]; size?: number }> = ({ kind, size = 16 }) => (
  <svg className="pn-kind" data-kind={kind} viewBox="0 0 24 24" width={size} height={size}
       fill="none" stroke="currentColor" strokeWidth={1.7}
       strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {kind === "pick" && (
      <>
        <circle cx="12" cy="12" r="8" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="12" cy="12" r="0.9" fill="currentColor" />
      </>
    )}
    {kind === "order" && (
      <>
        <path d="M9.5 6h10.5" /><path d="M9.5 12h10.5" /><path d="M9.5 18h10.5" />
        <path d="M4.2 5.6l1.3-.8v3" strokeWidth={1.3} />
        <path d="M4 11.2c.4-.6 2-.6 2 .4 0 .8-2 1.6-2 2.4h2.1" strokeWidth={1.3} />
        <path d="M4 16.9h2l-1 1.1c1 0 1.2 1.9-.1 1.9H4" strokeWidth={1.3} />
      </>
    )}
    {kind === "fix" && (
      <>
        <path d="M8.5 7L3.5 12l5 5" /><path d="M15.5 7l5 5-5 5" /><path d="M13.4 4.5l-2.8 15" />
      </>
    )}
    {kind === "write" && (
      <>
        <path d="M4 20h4L19.4 8.6a2.1 2.1 0 0 0-3-3L5 17z" /><path d="M14.6 7.4l3 3" />
      </>
    )}
  </svg>
);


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

  const [mech, setMech] = useState<MechanicState | null>(null);
  const mechRef = useRef<MechanicState | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [note, setNote] = useState<{ id: number; line: string } | null>(null);
  const [chain, setChain] = useState({ run: 0, best: 0 });
  const [hits, setHits] = useState<Record<string, number>>({});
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
  const tell = (line: string) => setNote({ id: Date.now() + Math.random(), line });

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
    if (fresh.length) { tell(`${who} froze this question. It thaws in 15 seconds.`); later(() => sfx.lock(), 300); }
    const pulled = (next.pull ?? 0) - (prev.pull ?? 0);
    if (pulled > 0) { tell(`${who} took ${pulled} seconds off the clock.`); later(() => sfx.pull(), 900); }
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
      if (chain.run > 1) { tell(`Chain broken at ${chain.run}.`); later(() => sfx.chainBreak(), 700); }
      setChain((c) => ({ ...c, run: 0 }));
      return 1;
    }
    const run = chain.run + 1, m = chainMult(run);
    setChain((c) => ({ run, best: Math.max(c.best, run) }));
    setHits((h) => ({ ...h, [id]: m }));
    if (run > 1) tell(`Chain of ${run}: that hit dealt ${m}× damage.`);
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
      const h: Record<string, number> = {};
      Object.entries(boss.responses ?? {})
        .sort(([, a], [, b]) => Date.parse(a.at ?? "") - Date.parse(b.at ?? ""))
        .forEach(([id, r]) => {
          if (r.cleared && r.first_correct !== false) { run += 1; best = Math.max(best, run); h[id] = chainMult(run); } else run = 0;
        });
      setChain({ run, best }); setHits(h);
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
    tell(kind === "fall" ? `The wave landed on ${PLANET}.` : `${who} burned that question.`);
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

  const style = { ["--nc" as string]: tint, ["--bel" as string]: theme.bg, ["--bglow" as string]: theme.glow } as React.CSSProperties;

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
      mechRef.current = null; setMech(null); setChain({ run: 0, best: 0 }); setHits({});
      told.current.clear(); setNote(null); setStrike(null); setResults({}); setWave(null);
      lifeRef.current = 100; setLife(100); dealtRef.current = 0; setDealt(0);
      setYouPose("idle"); setBossPose("idle");
      state.reload();
    };
    return (
      <div className="pn-mid pn-boss pn-in pn-bout" data-element={theme.element} style={style}>
        <div className="pn-boss-world" aria-hidden="true"><Scene el={theme.element} full /></div>
        <div className="pn-bout-sigil">
          <BossModel theme={theme} pose={outcome.defeated ? "down" : "idle"} size={170} />
        </div>
        <p className="pn-mono pn-bout-kicker">
          {outcome.defeated ? `${PLANET} is safe`
            : theme.element === "code" ? `${theme.name} finished first`
            : outcome.fell ? `${PLANET} has fallen` : outcome.timedOut ? "Time's up" : `${PLANET} took the hit`}
        </p>
        <h1 className="pn-bout-name">{outcome.defeated ? `${who} is down` : theme.name}</h1>

        <div className="pn-bout-reads">
          <div><b>{outcome.damage}<small> / {outcome.win}</small></b><span className="pn-mono">Damage</span></div>
          <div><b>{duration(outcome.seconds)}</b><span className="pn-mono">Time</span></div>
          <div><b style={{ color: outcome.xp > 0 ? "var(--accent)" : outcome.xp < 0 ? "#E5484D" : undefined }}>{outcome.xp > 0 ? `+${outcome.xp}` : outcome.xp < 0 ? `\u2212${Math.abs(outcome.xp)}` : "0"}</b><span className="pn-mono">XP</span></div>
        </div>

        {restMs > 0 && <p className="pn-bout-note">{reopens}.</p>}

        <div className="pn-row pn-bout-go">
          {restMs === 0 && (
            <Button variant="boss" onClick={again}>Fight again<Icons.ArrowRight /></Button>
          )}
          <Button variant={restMs === 0 ? "secondary" : "primary"} onClick={() => navigate("/app/bosses")}>
            Tartarus{restMs === 0 ? null : <Icons.ArrowRight />}
          </Button>
        </div>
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
    return (
      <div className="pn-mid pn-boss pn-in" data-element={theme.element} style={style}>
        {film && canFight && (
          <Cinematic theme={theme} busy={busy} onFight={fight}
            onBack={() => navigate("/app/bosses")} onRules={() => setFilm(false)}
            extra={theme.element === "code" ? <div className="pn-cine2-tiers">{tierPicker}</div> : undefined} />
        )}
        <div className="pn-boss-world" aria-hidden="true"><Scene el={theme.element} full /></div>
        <button className="pn-back" onClick={() => navigate("/app/bosses")}
                style={{ marginBottom: "1.6rem" }}>
          <Icons.ArrowLeft width={14} height={14} />Tartarus
        </button>

        <p className="pn-mono pn-bintro-kicker">{theme.epithet}</p>
        <h1 className="pn-bintro-name">{theme.name}</h1>
        <p className="pn-lede" style={{ fontSize: "1.02rem", maxWidth: "52ch", marginBottom: "1.2rem" }}>{theme.tagline}</p>

        {canFight && (
          <div className="pn-row" style={{ gap: "1rem", margin: "0.4rem 0 1.6rem", alignItems: "center" }}>
            <button type="button" className="pn-lair-start" style={{ ["--ac" as string]: theme.colour } as React.CSSProperties} onClick={fight} disabled={busy}>
              {busy ? "Starting…" : "Fight"}<Icons.ArrowRight />
            </button>
            <button type="button" className="pn-cine2-ghost" onClick={() => setFilm(true)}>Watch the scene again</button>
          </div>
        )}

        {theme.element === "code" ? (
          <div className="pn-race-rules">
            <p className="pn-mono">Pick a difficulty</p>
            {tierPicker}
            <p className="pn-mono" style={{ marginTop: "1rem" }}>How this fight works</p>
            <ul>
              <li>You and {theme.name} get the same problem at the same time. Easy and Medium are one short function; Hard and above are longer problems with several functions or a whole class.</li>
              <li>Get your code passing before {theme.name} finishes ({Math.round((RACE_TIERS.find((t) => t.key === raceTier)?.seconds ?? 780) / 60)} minutes at {RACE_TIERS.find((t) => t.key === raceTier)?.label}) and {PLANET} is saved.</li>
              <li>You can see its screen, but its names and values are blacked out.</li>
              <li>Every 20 seconds you can spin the freeze roulette. It lands 1 time in 4: solve a 15-second puzzle and it stops for a minute. If it misses, you lose 2 lines of your code.</li>
            </ul>
          </div>
        ) : (
          <div className="pn-race-rules pn-brule">
            {rule && <p className="pn-brule-name"><RuleName rule={rule} /></p>}
            {rule && <p className="pn-brule-plain">{RULES[rule].plain}</p>}
            <p className="pn-mono" style={{ marginTop: "1rem" }}>How this fight works</p>
            <ul>{FIGHT_RULES(who).map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
        )}

        {problem && <div style={{ marginBottom: "1rem" }}><Notice tone="error">{problem}</Notice></div>}

        {!canFight && (
          <Notice tone="error">This monster has no questions published yet.</Notice>
        )}
      </div>
    );
  }

  if (theme.element === "code" && attemptId) {
    return (
      <div className="pn-mid pn-boss pn-in pn-race-page" data-element={theme.element} style={style}>
        <div className="pn-boss-world" aria-hidden="true"><Scene el={theme.element} full /></div>
        <button className="pn-back" onClick={() => navigate("/app/bosses")} style={{ marginBottom: "1rem" }}>
          <Icons.ArrowLeft width={14} height={14} />Tartarus
        </button>
        <RaceBattle attemptId={attemptId} theme={theme} tier={raceTier} onDone={(f) => {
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
  const statusOf = (i: number): FieldStatus => {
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

  return (
    <div className="pn-mid pn-boss pn-in pn-fight" data-element={theme.element} style={style}>
      <div className="pn-boss-world" aria-hidden="true"><Scene el={theme.element} full /></div>
      <AttackOverlay strike={strike} theme={theme} who={who} />

      <motion.div animate={shaker} className="pn-fight-in">
        <div className="pn-ftop">
          <button className="pn-back pn-ftop-back" onClick={() => navigate("/app/bosses")} aria-label="Leave the fight">
            <Icons.ArrowLeft width={14} height={14} /><span>Tartarus</span>
          </button>
          <div className="pn-ftop-mid">{rule && <RuleName rule={rule} />}</div>
          <b className="pn-ftop-clock" data-low={(left !== null && left <= 60) || undefined}>{left === null ? "--:--" : mmss(left)}</b>
        </div>
        <p className="pn-fnote" aria-live="polite">
          <AnimatePresence mode="wait">
            {note && <motion.span key={note.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{note.line}</motion.span>}
          </AnimatePresence>
        </p>

        {rule && rule !== "race" && (
          <ThreatField kind={kind} who={who} stages={stages} index={index} statusOf={statusOf}
            wave={wave} onChoose={(id) => void choose(id)} choosing={busy}
            freezeNext={!!mech?.freeze_next} frozenLeft={frozenLeft} currentId={stage?.id ?? null}
            waveState={wave && wave.some((f) => results[f.id] === "hit") ? "shattered"
              : wave && (burnt || wave.some((f) => results[f.id] === "landed" || results[f.id] === "miss")) ? "landed" : "falling"}
            dueAt={dueAt} now={now}
            limitOf={() => (kind === "flare" ? 20 : kind === "fall" ? 30 : null)}
            chain={chain.run} pull={mech?.pull ?? 0} pullCap={Math.floor((boss.time_limit_seconds ?? 900) / 2)} />
        )}

        {!stage && kind === "fall" && wave ? (
          <div className="pn-fstage pn-fchoose">
            {burnt ? (
              <>
                <p className="pn-bshut-head">The wave landed.</p>
                <p className="pn-faint">No rock was targeted in time. That cost you 34 health.</p>
                <Button variant="boss" size="sm" busy={busy} onClick={() => attemptId && void reveal(attemptId)}>Next wave<Icons.ArrowRight /></Button>
              </>
            ) : (
              <p className="pn-fchoose-line">Choose a rock above. Its question appears here, and the clock is already running.</p>
            )}
            {problem && <div style={{ marginTop: "1rem" }}><Notice tone="error">{problem}</Notice></div>}
          </div>
        ) : !stage ? (
          <div className="pn-fwait">{problem ? <Notice tone="error">{problem}</Notice> : <Skeleton h={220} />}</div>
        ) : (
        <motion.div key={stage.id} className="pn-fstage"
          initial={reduced ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}>

          <p className="pn-mono pn-bstage-kick">
            <KindIcon kind={stage.kind} size={15} />
            {stage.kind === "pick" ? "Pick one" : stage.kind === "order" ? "Put in order" : stage.kind === "fix" ? "Write code" : "Write"}
            <span aria-hidden="true">·</span>deals {stage.hp}{kind === "chain" && chain.run > 0 ? ` × ${chainMult(chain.run + 1)}` : ""}
          </p>
          <h1 className="pn-boss-stage-title">{stage.title}</h1>

          {burnt && (
            <div className="pn-bshut">
              <p className="pn-bshut-head">{kind === "fall" ? "The wave landed." : "Out of time."}</p>
              <p className="pn-faint">{kind === "fall" ? "Your target wasn't cleared in time, so all three rocks landed" : "This question counts as wrong"}{!tried ? " and cost you 34 health" : ""}.</p>
              <Button variant="boss" size="sm" busy={busy} onClick={() => attemptId && void reveal(attemptId)}>{kind === "fall" ? "Next wave" : "Next question"}<Icons.ArrowRight /></Button>
            </div>
          )}

          {frozenLeft > 0 && (
            <p className="pn-mono pn-bfrozen" role="status">❄ {who} froze this question. It thaws in <b>{frozenLeft}s</b>.</p>
          )}
          <p className="pn-boss-brief"><Inline text={stage.brief ?? ""} /></p>
          <Artefacts items={stage.artefacts} />

          {stage.kind === "pick" && (
            <div className="pn-game-opts" style={{ marginTop: "1.4rem" }}>
              {stage.options.map((o, i) => {
                const optState = !verdict ? (pick === i ? "picked" : "idle")
                  : verdict.cleared && pick === i ? "right"
                  : pick === i ? "wrong" : "idle";
                return (
                  <button key={i} className="pn-game-opt" data-state={optState}
                          disabled={busy || shut || !!verdict}
                          onClick={() => { setPick(i); void settle({ choice: i }); }}>
                    <span className="pn-game-opt-key">{"ABCDEF"[i]}</span>
                    <span>{o}</span>
                  </button>
                );
              })}
            </div>
          )}

          {stage.kind === "order" && (
            <div style={{ marginTop: "1.4rem" }}>
              <div className="pn-game-opts">
                {stage.options.map((o, i) => {
                  const at = order.indexOf(i);
                  return (
                    <button key={i} className="pn-game-opt" data-state={at >= 0 ? "picked" : "idle"}
                            disabled={busy || shut || !!verdict}
                            onClick={() => setOrder((c) => c.includes(i) ? c.filter((n) => n !== i) : [...c, i])}>
                      <span className="pn-game-opt-key">{at >= 0 ? at + 1 : "·"}</span>
                      <span>{o}</span>
                    </button>
                  );
                })}
              </div>
              <div className="pn-row pn-wrap" style={{ marginTop: "1rem" }}>
                <Button variant="boss" size="sm" busy={busy}
                        disabled={order.length !== stage.options.length || shut || !!verdict}
                        onClick={() => void settle({ order })}>
                  Lock the sequence<Icons.Check />
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setOrder([])} disabled={!!verdict}>Clear</Button>
                <span className="pn-mono pn-faint">{order.length} of {stage.options.length} placed</span>
              </div>
            </div>
          )}

          {stage.kind === "fix" && stage.question && (
            <div style={{ marginTop: "1.4rem" }}>
              {stage.question.title !== stage.title && (
                <h3 className="pn-game-fix-title" style={{ marginBottom: "0.7rem" }}>{stage.question.title}</h3>
              )}
              <div style={{ marginBottom: "1rem" }}>
                <Prompt text={stage.question.prompt} shape={shapeOfCode(stage.question.kind, stage.question.starter)} />
              </div>
              <CodeSandbox
                starter={stage.question.starter ?? ""}
                exampleTest={stage.question.exampleTest}
                spec={stage.question.spec ?? undefined}
                runtime={stage.question.runtime ?? {}}
                value={code[stage.id] ?? ""}
                onChange={(c) => setCode((m) => ({ ...m, [stage.id]: c }))}
                disabled={busy || shut || !!verdict?.cleared}
                height={330}
                onSubmit={async (c) => {
                  const v = await submitCode(attemptId!, stage.question!.id, c);
                  const first = !tried;
                  setTried(true);
                  const mult = first ? link(stage.id, v.correct && v.first_correct !== false) : 1;
                  if (v.correct) { if (kind === "fall" && wave) wave.forEach((f) => mark(f.id, "hit")); else mark(stage.id, "hit"); }
                  setVerdict(v.correct ? { cleared: true, hp: stage.hp, graded: true, answer: null }
                    : { cleared: false, hp: 0, graded: true, answer: null, solution: v.review?.solution ?? null });
                  if (v.mechanic) applyMech(v.mechanic);
                  try {
                    const m = await openBossStages(attemptId!, []);
                    applyMech(m);
                    syncFight(m.player_hp, m.dealt, mult);
                  } catch { syncFight(v.correct ? undefined : Math.max(0, lifeRef.current - 15), v.correct ? dealtRef.current + stage.hp : undefined, mult); }
                  return v;
                }}
              />
            </div>
          )}

          {stage.kind === "write" && (
            <div style={{ marginTop: "1.4rem" }}>
              <textarea className="pn-area" style={{ marginTop: "0.9rem" }}
                        value={text[stage.id] ?? ""} disabled={busy || !!verdict}
                        onChange={(e) => writeText(stage.id, e.target.value)}
                        aria-label={stage.title} />
              <div className="pn-row pn-mono" style={{ marginTop: "0.5rem" }}>
                <span className="pn-grow">
                  {countWords(text[stage.id] ?? "")} words{stage.min_words ? ` · ${stage.min_words} minimum` : ""}
                </span>
                <Button variant="boss" size="sm" busy={busy} disabled={!!verdict || shut}
                        onClick={() => void settle({ text: text[stage.id] ?? "" })}>
                  Record it<Icons.Check />
                </Button>
              </div>
            </div>
          )}

          <AnimatePresence initial={false}>
            {verdict && !burnt && (
              <motion.div className="pn-verdict" data-correct={verdict.cleared}
                initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.24 }}>
                <div className="pn-verdict-in">
                  <p className="pn-verdict-head">
                    <span className="pn-verdict-mark">
                      {verdict.cleared ? <Icons.Check width={13} height={13} /> : <Icons.X width={13} height={13} />}
                    </span>
                    {verdict.cleared
                      ? kind === "fall" && wave ? `The wave shattered · ${wave.reduce((n, f) => n + f.hp, 0)} damage to ${who}`
                      : `Hit · ${Math.round(verdict.hp * (kind === "chain" ? hits[stage.id] ?? 1 : 1))} damage to ${who}`
                      : verdict.late ? "Too late · the timer had already run out"
                      : stage.kind === "fix" ? `Tests failed · ${who} hit you for 15`
                      : kind === "fall" ? `Wrong · the wave landed for 34` : `Wrong · ${who} hit you for 34`}
                  </p>
                  {verdict.answer && (<><p className="pn-review-label">The answer was</p><p className="pn-review-answer">{verdict.answer}</p></>)}
                  {verdict.solution && (<><p className="pn-review-label">One way to write it</p><pre className="pn-review-code">{verdict.solution}</pre></>)}
                  <div className="pn-row pn-wrap" style={{ gap: "0.6rem" }}>
                    {stage.kind === "fix" && !verdict.cleared ? (
                      <>
                        <span className="pn-faint pn-grow">Fix it and submit again (each failed try costs 15), or move on.</span>
                        <Button variant="ghost" size="sm" busy={busy} onClick={() => { mark(stage.id, "miss"); if (attemptId) void reveal(attemptId, true); }}>
                          {kind === "fall" ? "Let it land" : "Move on"}<Icons.ArrowRight />
                        </Button>
                      </>
                    ) : (
                      <Button variant="boss" size="sm" busy={busy} disabled={ending.current}
                              onClick={() => attemptId && void reveal(attemptId)}>
                        {kind === "fall" ? "Next wave" : "Next question"}<Icons.ArrowRight />
                      </Button>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {problem && <div style={{ marginTop: "1rem" }}><Notice tone="error">{problem}</Notice></div>}
        </motion.div>
        )}
      </motion.div>

      <FightHud theme={theme} you={life} boss={bossLeft} bossMax={win} youPose={youPose} bossPose={bossPose} />
    </div>
  );
};

export default BossRunPage;
