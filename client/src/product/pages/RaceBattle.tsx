import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import CodeSandbox from "../sandbox/CodeSandbox";
import { Icons, Notice, Prompt, shapeOfCode } from "../ui";
import { submitCode } from "../api";
import { BossTheme } from "../bosses";
import { paint } from "../games/kit";
import { Clock, Frost, spot, unspot } from "../arenas/Omen";
import { sfx } from "../sfx";
import { Race, RaceFinish, RaceQuestion, RaceTier, finishBossRace, spinRaceRoulette, startBossRace } from "../raceApi";
import { Overlay } from "./RunEvents";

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

const TICKS = 40;

const Track: React.FC<{ rows: { k: string; name: string; p: number }[]; label: string }> = ({ rows, label }) => (
  <div className="pn-rc-lanes" role="img" aria-label={label}>
    {rows.map((l) => {
      const lit = Math.round(Math.min(1, l.p) * TICKS);
      return (
        <div key={l.k} className="pn-rc-lane" data-who={l.k}>
          <span className="pn-rc-lane-name">{l.name}</span>
          <span className="pn-rc-ticks">
            {Array.from({ length: TICKS }, (_, i) => (
              <i key={i} data-on={i < lit || undefined} data-head={(lit > 0 && i === lit - 1) || undefined} data-end={i === TICKS - 1 || undefined} />
            ))}
          </span>
        </div>
      );
    })}
  </div>
);

const BossScreen: React.FC<{ script: string; progress: number; frozen: number; who: string; taunt: string | null }> = ({ script, progress, frozen, who, taunt }) => {
  const reduced = useReducedMotion();
  const n = Math.floor(script.length * Math.min(1, progress));
  const mistakes = useMemo(() => slips(script), [script]);
  const slip = mistakes.find((p) => n >= p && n < p + 7);
  const junk = slip !== undefined ? "#%&@".slice(0, Math.max(1, 4 - Math.abs(n - slip - 3))) : "";
  const lines = script.slice(0, n).split("\n");
  const shown = lines.slice(-16);
  const first = lines.length - shown.length;
  return (
    <div className="pn-rc-his" data-frozen={frozen > 0 || undefined}
         style={{ ["--p" as string]: Math.min(1, progress).toFixed(4) } as React.CSSProperties}>
      <i className="pn-rc-his-bar" aria-hidden="true" />
      <div className="pn-rc-his-top" aria-hidden="true">
        <span>{who.toLowerCase()}.py</span>
        <b data-on={(progress > 0 && progress < 1 && frozen === 0) || undefined} />
      </div>
      <AnimatePresence mode="wait">
        {taunt && (
          <motion.p key={taunt} className="pn-rc-taunt" initial={reduced ? false : { opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {taunt}
          </motion.p>
        )}
      </AnimatePresence>
      <ol className="pn-fcode pn-rc-his-code" aria-hidden="true" style={{ counterReset: `ln ${first}` }}>
        {shown.map((l, i) => (
          <li key={first + i}>
            <span>{l ? paint(l) : " "}{i === shown.length - 1 && <>{junk && <em className="pn-rc-junk">{junk}</em>}<b className="pn-rc-caret" /></>}</span>
          </li>
        ))}
      </ol>
      <AnimatePresence>{frozen > 0 && <Frost key="ice" left={frozen} total={60} />}</AnimatePresence>
    </div>
  );
};

const SLICES = 12;
const FREEZE = [0, 4, 8];
const RIM = 72;
const WAIT = 20;
const pt = (a: number, r: number) => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;

const Roulette: React.FC<{
  disabled: boolean; waitS: number; spinning: boolean; angle: number; note: string; landed: number | null; who: string; onSpin: () => void;
}> = ({ disabled, waitS, spinning, angle, note, landed, who, onSpin }) => {
  const ready = !disabled && !spinning;
  return (
    <div className="pn-rc-fates" data-ready={ready || undefined} data-spin={spinning || undefined}>
      <div className="pn-rc-wheel">
        <svg className="pn-rc-rim" viewBox="-60 -60 120 120" aria-hidden="true">
          {Array.from({ length: RIM }, (_, i) => {
            const a = (i / RIM) * Math.PI * 2, long = i % 6 === 0;
            return <line key={i} data-long={long || undefined} x1={Math.sin(a) * (long ? 52.5 : 54.5)} y1={-Math.cos(a) * (long ? 52.5 : 54.5)} x2={Math.sin(a) * 57.5} y2={-Math.cos(a) * 57.5} />;
          })}
        </svg>
        <motion.svg className="pn-rc-disc" viewBox="-50 -50 100 100" aria-hidden="true"
          animate={{ rotate: angle }} transition={{ duration: spinning ? 1.8 : 0, ease: [0.15, 0.85, 0.25, 1] }}>
          <circle r="49" className="pn-rc-disc-bg" />
          {Array.from({ length: SLICES }, (_, i) => {
            const a0 = (i / SLICES) * Math.PI * 2 + 0.025, a1 = ((i + 1) / SLICES) * Math.PI * 2 - 0.025, m = (a0 + a1) / 2;
            const ice = FREEZE.includes(i);
            return (
              <g key={i} className="pn-rc-slice" data-ice={ice || undefined} data-hit={landed === i || undefined}>
                <path d={`M${pt(a0, 19)} L${pt(a0, 47)} A47 47 0 0 1 ${pt(a1, 47)} L${pt(a1, 19)} A19 19 0 0 0 ${pt(a0, 19)} Z`} />
                {ice ? (
                  <g className="pn-rc-flake" transform={`translate(${pt(m, 34).replace(" ", ",")}) rotate(${(m * 180) / Math.PI})`}>
                    {[0, 60, 120].map((r) => <line key={r} x1="0" y1="-4.6" x2="0" y2="4.6" transform={`rotate(${r})`} />)}
                  </g>
                ) : (
                  <g className="pn-rc-cut" transform={`translate(${pt(m, 34).replace(" ", ",")}) rotate(${(m * 180) / Math.PI})`}>
                    <line x1="-3.4" y1="-1.6" x2="3.4" y2="-1.6" /><line x1="-3.4" y1="1.6" x2="1.6" y2="1.6" />
                  </g>
                )}
              </g>
            );
          })}
          <circle r="18.5" className="pn-rc-disc-hole" />
        </motion.svg>
        <button type="button" className="pn-rc-hub" disabled={disabled} onClick={onSpin}
                style={{ ["--w" as string]: (Math.min(WAIT, waitS) / WAIT).toFixed(3) } as React.CSSProperties}
                aria-label={spinning ? "Spinning" : waitS > 0 ? `Spin in ${waitS} seconds` : "Spin the wheel"}>
          <span>{spinning ? "" : waitS > 0 ? waitS : "Spin"}</span>
        </button>
        <span className="pn-rc-pin" aria-hidden="true" />
      </div>
      <div className="pn-rc-fates-side">
        <p className="pn-rc-key" data-k="ice"><i aria-hidden="true" />Freeze {who} for a minute</p>
        <p className="pn-rc-key" data-k="cut"><i aria-hidden="true" />Lose two of your lines</p>
        <AnimatePresence mode="wait">
          {note && <motion.p key={note} className="pn-rc-note" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{note}</motion.p>}
        </AnimatePresence>
      </div>
    </div>
  );
};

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
  onDone: (f: RaceFinish) => void; onLeave: () => void;
}> = ({ attemptId, theme, tier, onDone, onLeave }) => {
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
  const [landed, setLanded] = useState<number | null>(null);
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
    setSpinning(true); setNote(""); setLanded(null);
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
        setLanded(slice);
        window.setTimeout(() => setLanded((l) => (l === slice ? null : l)), 2600);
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
  if (!race) return <div className="pn-fwait"><span className="pn-fwait-dots" aria-label="Loading"><i /><i /><i /></span></div>;

  const q = race.question;
  const freezeLeft = freeze ? Math.max(0, Math.ceil((freeze.endsAt - t) / 1000)) : 0;
  const frozenLeft = frozenNow && frozenAt ? Math.ceil((frozenAt + FREEZE_MS - t) / 1000) : 0;
  const mine = last && last.total ? last.passed / last.total : 0;
  const who = theme.name.replace(/^The /, "");

  return (
    <div className="pn-rc" data-frozen={frozenNow || undefined}>
      <div className="pn-ftop">
        <button type="button" className="pn-tr-back pn-ftop-back" onClick={onLeave} aria-label="Leave the race">
          <Icons.ArrowLeft width={14} height={14} /><span>Leave</span>
        </button>
        <Clock left={Math.ceil(bossLeft)} total={total} />
      </div>

      <Track rows={[{ k: "you", name: "You", p: mine }, { k: "boss", name: who, p: progress }]}
             label={`You ${Math.round(mine * 100)} percent, ${who} ${Math.round(progress * 100)} percent`} />

      <div className="pn-rc-grid">
        <section className="pn-fcard pn-rc-mine" onPointerMove={spot} onPointerLeave={unspot}>
          <h1 className="pn-fq">{q.title}</h1>
          <div className="pn-fprompt"><Prompt text={q.prompt} shape={shapeOfCode("fn", q.expected_response.starter)} /></div>
          <div className="pn-feditor">
            <CodeSandbox
              skin="night" accent={theme.colour} submitLabel="Submit"
              starter={q.expected_response.starter ?? ""}
              exampleTest={q.example_test}
              spec={q.context}
              language={q.expected_response.language ?? "python"}
              runtime={q.expected_response.runtime ?? {}}
              timeoutMs={q.expected_response.timeoutMs ?? 5000}
              value={code}
              onChange={setCode}
              disabled={race.state !== "racing"}
              height={400}
              onSubmit={race.state === "racing" ? submit : undefined}
            />
          </div>
          {problem && <div className="pn-fproblem"><Notice tone="error">{problem}</Notice></div>}
        </section>
        <BossScreen script={q.boss_script ?? ""} progress={progress} frozen={frozenLeft} who={who} taunt={taunt} />
        <Roulette disabled={race.state !== "racing" || spinning || waitS > 0 || frozenNow || !!freeze}
                  waitS={frozenNow ? frozenLeft : waitS} spinning={spinning} angle={angle} note={note}
                  landed={landed} who={who} onSpin={() => void spin()} />
      </div>

      <Overlay>
        <AnimatePresence>
          {freeze && (
            <motion.div className="pn-rc-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div className="pn-rc-freeze" role="dialog" aria-modal="true" aria-label="Freeze puzzle"
                initial={reduced ? false : { scale: 0.94, y: 24 }} animate={{ scale: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 26 }}>
                <div className="pn-rc-freeze-top">
                  <h2>Solve it and {who} stops for a minute.</h2>
                  <b data-low={freezeLeft <= 5 || undefined}>{freezeLeft}<small>s</small></b>
                </div>
                {freeze.q.context && <p className="pn-rc-freeze-spec">{freeze.q.context}</p>}
                <CodeSandbox
                  skin="night" accent="#5CC8FF" submitLabel="Freeze"
                  starter={freeze.q.expected_response.starter ?? ""}
                  exampleTest={freeze.q.example_test}
                  language="python"
                  runtime={freeze.q.expected_response.runtime ?? {}}
                  timeoutMs={3000}
                  value={freezeCode}
                  onChange={setFreezeCode}
                  height={170}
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
