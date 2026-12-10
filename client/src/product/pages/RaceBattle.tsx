import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import CodeSandbox from "../sandbox/CodeSandbox";
import { Notice, Prompt, shapeOfCode } from "../ui";
import { submitCode } from "../api";
import { BossModel, BossTheme } from "../bosses";
import { Cairn } from "../Tutorial";
import { sfx } from "../sfx";
import { Race, RaceFinish, RaceQuestion, RaceTier, finishBossRace, spinRaceRoulette, startBossRace } from "../raceApi";
import { Overlay } from "./RunEvents";

const mmss = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, Math.floor(s) % 60)).padStart(2, "0")}`;
const FREEZE_MS = 60_000;

const slips = (script: string) => {
  const out: number[] = [];
  let a = script.length * 31 + 7;
  for (let i = 40; i < script.length - 10; i += 45 + (a % 40)) {
    a = (a * 1103515245 + 12345) % 2147483648;
    out.push(i);
  }
  return out;
};

const BossScreen: React.FC<{ script: string; progress: number; frozen: boolean }> = ({ script, progress, frozen }) => {
  const n = Math.floor(script.length * Math.min(1, progress));
  const mistakes = useMemo(() => slips(script), [script]);
  const slip = mistakes.find((p) => n >= p && n < p + 7);
  const junk = slip !== undefined ? "▒▒▒▒".slice(0, Math.max(1, 4 - Math.abs(n - slip - 3))) : "";
  const lines = script.slice(0, n).split("\n");
  const shown = lines.slice(-16);
  return (
    <div className="pn-race-screen" data-frozen={frozen || undefined} aria-hidden="true">
      <div className="pn-race-screen-bar"><i /><i /><i /><span>shadow_coder.py</span></div>
      <pre>
        {shown.map((l, i) => (
          <div key={lines.length - shown.length + i} className="pn-race-line">
            <span className="pn-race-ln">{lines.length - shown.length + i + 1}</span>
            <span>{l}</span>
            {i === shown.length - 1 && (<>{junk && <span className="pn-race-junk">{junk}</span>}<span className="pn-race-caret" /></>)}
          </div>
        ))}
      </pre>
      {frozen && <div className="pn-race-ice"><span>FROZEN</span></div>}
    </div>
  );
};

const SLICES = 12;
const FREEZE = [0, 4, 8];

const Roulette: React.FC<{
  disabled: boolean; waitS: number; spinning: boolean; angle: number; note: string; onSpin: () => void;
}> = ({ disabled, waitS, spinning, angle, note, onSpin }) => (
  <div className="pn-roul">
    <div className="pn-roul-wheel-wrap">
      <span className="pn-roul-pin" aria-hidden="true" />
      <motion.svg viewBox="-50 -50 100 100" className="pn-roul-wheel" aria-hidden="true"
        animate={{ rotate: angle }} transition={{ duration: spinning ? 1.8 : 0, ease: [0.15, 0.85, 0.25, 1] }}>
        {Array.from({ length: SLICES }, (_, i) => {
          const a0 = (i / SLICES) * Math.PI * 2, a1 = ((i + 1) / SLICES) * Math.PI * 2;
          const p = (a: number) => `${(Math.sin(a) * 46).toFixed(2)} ${(-Math.cos(a) * 46).toFixed(2)}`;
          return <path key={i} d={`M0 0 L${p(a0)} A46 46 0 0 1 ${p(a1)} Z`}
            fill={FREEZE.includes(i) ? "#5CC8FF" : i % 2 ? "#15161B" : "#1D1E24"} stroke="#07080A" strokeWidth="0.6" />;
        })}
        <circle r="9" fill="#07080A" stroke="#2E2F36" />
        <text y="3" textAnchor="middle" fontSize="7" fill="#5CC8FF" fontFamily="monospace">❄</text>
      </motion.svg>
    </div>
    <div className="pn-roul-side">
      <p className="pn-mono">Freeze roulette</p>
      <p className="pn-roul-rule">Lands 1 time in 4. Hit: a 15-second puzzle that freezes it for 1 minute. Miss: you lose 2 lines of your code.</p>
      <button type="button" className="pn-roul-btn" disabled={disabled} onClick={onSpin}>
        {spinning ? "Spinning…" : waitS > 0 ? `Spin in ${waitS}s` : "Spin"}
      </button>
      {note && <p className="pn-roul-note">{note}</p>}
    </div>
  </div>
);

const deleteTwoLines = (code: string) => {
  const lines = code.split("\n");
  const first = lines.findIndex((l) => /^\s*(def|class)\s/.test(l));
  let removed = 0;
  for (let i = lines.length - 1; i > first && removed < 2; i--) {
    if (lines[i].trim()) { lines.splice(i, 1); removed++; }
  }
  return { code: lines.join("\n"), removed };
};

export const RaceBattle: React.FC<{
  attemptId: string; theme: BossTheme; tier: RaceTier;
  onDone: (f: RaceFinish) => void;
}> = ({ attemptId, theme, tier, onDone }) => {
  const reduced = useReducedMotion();
  const [race, setRace] = useState<Race | null>(null);
  const [skew, setSkew] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [last, setLast] = useState<{ passed: number; total: number } | null>(null);
  const [freeze, setFreeze] = useState<{ q: RaceQuestion; endsAt: number } | null>(null);
  const [freezeCode, setFreezeCode] = useState("");
  const [taunt, setTaunt] = useState<string | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [angle, setAngle] = useState(0);
  const [note, setNote] = useState("");
  const [nextSpinAt, setNextSpinAt] = useState(0);
  const finishing = useRef(false);
  const judging = useRef(0);

  useEffect(() => {
    startBossRace(attemptId, tier)
      .then((r) => {
        const sk = Date.parse(r.server_now) - Date.now();
        setRace(r); setSkew(sk);
        setNextSpinAt(r.next_spin_at ? Date.parse(r.next_spin_at) : Date.parse(r.started_at) + 20_000);
      })
      .catch((e) => setProblem(e instanceof Error ? e.message : "The race could not start."));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attemptId]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, []);

  const t = now + skew;
  const started = race ? Date.parse(race.started_at) : t;
  const frozenAt = race?.frozen_at ? Date.parse(race.frozen_at) : null;
  const frozenNow = !!frozenAt && t - frozenAt < FREEZE_MS;
  const frozenSoFar = (race?.frozen_seconds ?? 0) * 1000 - (frozenNow && frozenAt ? frozenAt + FREEZE_MS - t : 0);
  const elapsed = Math.max(0, t - started - frozenSoFar) / 1000;
  const total = race?.boss_seconds ?? 450;
  const progress = Math.min(1, elapsed / total);
  const bossLeft = Math.max(0, total - elapsed);
  const waitS = Math.max(0, Math.ceil((nextSpinAt - t) / 1000));

  const finish = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true;
    try {
      const f = await finishBossRace(attemptId);
      if (f.defeated) sfx.victory(); else sfx.defeat();
      onDone(f);
    } catch (e) {
      finishing.current = false;
      setProblem(e instanceof Error ? e.message : "Couldn't finish the race.");
    }
  }, [attemptId, onDone]);

  useEffect(() => {
    if (race && race.state === "racing" && progress >= 1 && judging.current === 0) void finish();
  }, [race, progress, finish]);

  useEffect(() => {
    if (!freeze || t <= freeze.endsAt + 2000) return;
    setFreeze(null);
    setTaunt("Charon does not wait.");
    sfx.wrong();
  }, [t, freeze]);

  useEffect(() => {
    if (!taunt) return;
    const id = window.setTimeout(() => setTaunt(null), 3200);
    return () => window.clearTimeout(id);
  }, [taunt]);

  const submit = async (c: string) => {
    judging.current++;
    try {
      const v = await submitCode(attemptId, race!.question.id, c);
      setLast({ passed: v.passed, total: v.total });
      const r = v.review as { race?: { state?: string } } | null | undefined;
      if (r?.race?.state === "won") {
        setRace((x) => x && { ...x, state: "won" });
        sfx.correct();
        void finish();
      } else if (r?.race?.state === "lost") {
        setRace((x) => x && { ...x, state: "lost" });
        void finish();
      } else {
        sfx.wrong();
        setTaunt(["Sisyphus is still pushing. So are you.", "Tantalus reaches too. He never arrives.", "The dead are patient. I am more so.", "The Styx is wider than it looks."][Math.floor(Math.random() * 4)]);
      }
      return v;
    } finally {
      judging.current--;
    }
  };

  const spin = async () => {
    if (spinning || waitS > 0 || frozenNow || freeze) return;
    setSpinning(true); setNote("");
    sfx.spin(reduced ? 0.1 : 1.8);
    try {
      const s = await spinRaceRoulette(attemptId);
      setNextSpinAt(Date.parse(s.next_spin_at));
      const misses = Array.from({ length: SLICES }, (_, i) => i).filter((i) => !FREEZE.includes(i));
      const pool = s.landed ? FREEZE : misses;
      const slice = pool[Math.floor(Math.random() * pool.length)];
      const target = 360 * 5 + (360 - (slice + 0.5) * (360 / SLICES));
      setAngle((a) => a - (a % 360) + target);
      window.setTimeout(() => {
        setSpinning(false);
        if (s.landed && s.question) {
          sfx.win();
          setFreezeCode("");
          setFreeze({ q: s.question, endsAt: Date.parse(s.started_at) + s.seconds * 1000 });
          setNote("Landed! Solve it to freeze it.");
        } else {
          sfx.erase();
          const cut = deleteTwoLines(code);
          if (cut.removed) setCode(cut.code);
          setNote(cut.removed ? `Missed. You lost ${cut.removed} line${cut.removed === 1 ? "" : "s"}.` : "Missed. You had no code to lose yet.");
          setTaunt("The Fates spin for me.");
        }
      }, reduced ? 50 : 1850);
    } catch (e) {
      setSpinning(false);
      setNote(e instanceof Error ? e.message : "The wheel is stuck.");
    }
  };

  const submitFreeze = async (c: string) => {
    judging.current++;
    try {
      const v = await submitCode(attemptId, freeze!.q.id, c);
      const r = v.review as { race?: { freeze?: string; frozen_at?: string; frozen_seconds?: number } } | null | undefined;
      setFreeze(null);
      if (r?.race?.freeze === "used") {
        sfx.freeze();
        setRace((x) => x && { ...x, frozen_seconds: r.race?.frozen_seconds ?? x.frozen_seconds + 60,
          frozen_at: r.race?.frozen_at ?? new Date(Date.now() + skew).toISOString() });
        setTaunt("You dare bind a god?");
        setNote("Frozen for 60 seconds.");
      } else {
        sfx.wrong();
        setTaunt("The thread was never yours to cut.");
        setNote("Puzzle failed.");
      }
      return v;
    } finally {
      judging.current--;
    }
  };

  if (problem && !race) return <Notice tone="error">{problem}</Notice>;
  if (!race) return <p className="pn-mono" style={{ padding: "2rem 0" }}>{theme.name} is waking up…</p>;

  const q = race.question;
  const freezeLeft = freeze ? Math.max(0, Math.ceil((freeze.endsAt - t) / 1000)) : 0;
  const frozenLeft = frozenNow && frozenAt ? Math.ceil((frozenAt + FREEZE_MS - t) / 1000) : 0;

  return (
    <div className="pn-race">
      <div className="pn-race-head">
        <div className="pn-race-who">
          <Cairn mood="point" size={64} />
          <div>
            <p className="pn-mono">You</p>
            <p className="pn-race-stat">{last ? `${last.passed}/${last.total} tests` : "No submission yet"}</p>
          </div>
        </div>
        <div className="pn-race-clock" data-low={bossLeft < 60 || undefined}>
          <span className="pn-mono">{frozenNow ? "Frozen for" : "It finishes in"}</span>
          <b>{frozenNow ? `${frozenLeft}s` : mmss(bossLeft)}</b>
        </div>
        <div className="pn-race-who pn-race-who--boss">
          <div>
            <p className="pn-mono">{theme.name}</p>
            <p className="pn-race-stat">{Math.round(progress * 100)}% written</p>
          </div>
          <BossModel theme={theme} pose={frozenNow ? "hit" : "idle"} size={90} />
        </div>
      </div>
      <div className="pn-race-track"><div className="pn-race-track-fill" style={{ width: `${progress * 100}%` }} /></div>

      <AnimatePresence>
        {taunt && (
          <motion.p className="pn-race-taunt" initial={reduced ? false : { opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <b>{theme.name}:</b> “{taunt}”
          </motion.p>
        )}
      </AnimatePresence>

      <div className="pn-race-grid">
        <div className="pn-race-mine">
          <h2 className="pn-qtitle" style={{ marginTop: 0 }}>{q.title}</h2>
          <Prompt text={q.prompt} shape={shapeOfCode("fn", q.expected_response.starter)} />
          <CodeSandbox
            starter={q.expected_response.starter ?? ""}
            exampleTest={q.example_test}
            spec={q.context}
            language={q.expected_response.language ?? "python"}
            runtime={q.expected_response.runtime ?? {}}
            timeoutMs={q.expected_response.timeoutMs ?? 5000}
            value={code}
            onChange={setCode}
            disabled={race.state !== "racing"}
            height={420}
            onSubmit={race.state === "racing" ? submit : undefined}
          />
        </div>
        <div className="pn-race-his">
          <BossScreen script={q.boss_script ?? ""} progress={progress} frozen={frozenNow} />
          <Roulette disabled={race.state !== "racing" || spinning || waitS > 0 || frozenNow || !!freeze}
                    waitS={frozenNow ? frozenLeft : waitS} spinning={spinning} angle={angle} note={note}
                    onSpin={() => void spin()} />
        </div>
      </div>

      {problem && <div style={{ marginTop: "1rem" }}><Notice tone="error">{problem}</Notice></div>}

      <Overlay>
        <AnimatePresence>
          {freeze && (
            <motion.div className="pn-freeze-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div className="pn-freeze" role="dialog" aria-modal="true" aria-label="Freeze puzzle"
                initial={reduced ? false : { scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }}>
                <div className="pn-freeze-top">
                  <p className="pn-mono">Freeze puzzle · solve it and Hades stops for 1 minute</p>
                  <b data-low={freezeLeft <= 5 || undefined}>{freezeLeft}s</b>
                </div>
                <p className="pn-freeze-spec">{freeze.q.context}</p>
                <CodeSandbox
                  starter={freeze.q.expected_response.starter ?? ""}
                  exampleTest={freeze.q.example_test}
                  language="python"
                  runtime={freeze.q.expected_response.runtime ?? {}}
                  timeoutMs={3000}
                  value={freezeCode}
                  onChange={setFreezeCode}
                  height={150}
                  onSubmit={submitFreeze}
                />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </Overlay>
    </div>
  );
};

export default RaceBattle;
