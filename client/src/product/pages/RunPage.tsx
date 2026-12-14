import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import CodeSandbox from "../sandbox/CodeSandbox";
import { useProgress } from "../AppShell";
import { useNotify } from "../Notify";
import {
  ApiError, abandonBreach, acceptRunMission, answerInRun, claimMission, declineRunMission, finishRun,
  getLives, getRunMission, getTutorial, offerRunMission, rollBreach, startRun, submitCode,
} from "../api";
import {
  Button, ErrorState, Icons, Notice, Prompt, Tag, codeShape, countWords, difficultyTone, useAsync,
} from "../ui";
import { Bars } from "../Loading";
import { LivesRow, useHeartClock } from "../Lives";
import { Cairn } from "../Tutorial";
import { pickBreak } from "../breach";
import { sfx } from "../sfx";
import { levelUp } from "../LevelUp";
import { MISSION_CHANCE, Mission, missionFromOffer, scoreMission } from "../missions";
import { MissionLayer, BreachFlash, BreachCard, Breach, Overlay } from "./RunEvents";
import type { TestOutcome } from "../sandbox/pyharness";
import {
  CodeVerdict, Lives, Review, RunQuestion, RunResultSet, RunStart,
} from "../types";
import CompletionPage from "./CompletionPage";

const TUTORIAL_VERSION = 2;
const seen = (moduleId: string) => `pinnacle.tut.v${TUTORIAL_VERSION}.${moduleId}`;

const clock = (s: number) =>
  [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60]
    .map((n) => String(n).padStart(2, "0")).join(":");

const KEYS = ["A", "B", "C", "D", "E", "F"];

const Answer: React.FC<{
  q: RunQuestion; value: Record<string, unknown>;
  onChange: (v: Record<string, unknown>) => void; disabled: boolean; accent: string;
}> = ({ q, value, onChange, disabled, accent }) => {
  if (q.question_type === "multiple_choice") {
    return (
      <div className="pn-choices" role="radiogroup" aria-label="Answer options">
        {q.options.map((o, i) => (
          <label key={o.id} className="pn-choice" data-on={value.optionId === o.id}
                 style={{ ["--nc" as string]: accent }}>
            <input type="radio" name={q.id} checked={value.optionId === o.id}
                   disabled={disabled} onChange={() => onChange({ optionId: o.id })} />
            <span className="pn-choice-key">{KEYS[i] ?? i + 1}</span>
            <span className="pn-choice-text">{o.label}</span>
          </label>
        ))}
      </div>
    );
  }

  const text = typeof value.text === "string" ? value.text : "";
  const min = q.expected_response.minWords ?? 0;
  return (
    <>
      <textarea className="pn-area" value={text} disabled={disabled}
                placeholder="Write your answer here"
                onChange={(e) => onChange({ text: e.target.value })} aria-label="Your response" />
      <div className="pn-row pn-mono" style={{ marginTop: "0.5rem" }}>
        <span className="pn-grow">
          {countWords(text)} words{min ? ` · ${min} minimum` : ""}
        </span>
      </div>
    </>
  );
};

const RunPage: React.FC = () => {
  const { slug = "" } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const shell = useProgress();
  const { toast } = useNotify();
  const reduced = useReducedMotion();

  const [phase, setPhase] = useState<"tutorial" | "run" | "result" | null>(null);
  const [run, setRun] = useState<RunStart | null>(null);
  const [idx, setIdx] = useState(0);
  const [draft, setDraft] = useState<Record<string, Record<string, unknown>>>({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [result, setResult] = useState<RunResultSet | null>(null);
  const [lives, setLives] = useState<Lives | null>(null);
  const [verdicts, setVerdicts] = useState<Record<string, CodeVerdict>>({});
  const [review, setReview] = useState<
    { q: RunQuestion; correct: boolean; review: Review | null } | null>(null);
  const [redemption, setRedemption] = useState<string[]>([]);
  const [outcomes, setOutcomes] = useState<Record<string, boolean>>({});
  const [left, setLeft] = useState<number | null>(null);
  const startedAt = useRef(Date.now());

  const [breach, setBreach] = useState<Breach | null>(null);
  const breached = useRef(false);
  const liveQ = useRef<string | null>(null);
  const [mission, setMission] = useState<Mission | null>(null);
  const [unlockSeen, setUnlockSeen] = useState(false);
  const offered = useRef(false);
  const force = process.env.NODE_ENV !== "production" ? params.get("force") : null;
  const missionChance = force === "mission" ? 1 : MISSION_CHANCE;

  const meta = useAsync(() => getTutorial(slug), [slug]);

  useEffect(() => {
    if (!meta.data) return;
    if (params.get("tutorial") === "1") { setPhase("tutorial"); return; }
    const dismissed = window.localStorage.getItem(seen(meta.data.id)) === "done";
    const owed = meta.data.first_visit && !dismissed;
    setPhase(owed ? "tutorial" : "run");
  }, [meta.data, params]);

  const begin = useCallback(async () => {
    if (!meta.data) return;
    setBusy(true); setProblem(null);
    try {
      const r = await startRun(meta.data.id, params.get("tier") ?? undefined);
      setRun(r); setLives(r.lives); setDraft({});

      const already = r.answers ?? {};
      const seenOutcomes: Record<string, boolean> = {};
      const stillOwed: string[] = [];
      for (const [id, a] of Object.entries(already)) {
        const first = a?.first_correct ?? a?.correct;
        seenOutcomes[id] = first === true;
        if (first === false && a?.correct !== true) stillOwed.push(id);
      }
      setOutcomes(seenOutcomes);
      setRedemption(stillOwed);
      setVerdicts({});
      setReview(null);

      const nextUp = r.questions.findIndex((x) => !(x.id in already));
      setIdx(nextUp === -1 ? r.questions.length : nextUp);

      offered.current = false;
      setMission(null);
      if (Object.keys(already).length > 0) {
        try {
          const row = await getRunMission(r.session_id);
          if (row) {
            offered.current = true;
            if (row.state === "offered") setMission(missionFromOffer(row));
            else if (row.state === "active") {
              let progress = 0; let state: Mission["state"] = "active";
              for (const id of row.question_ids) {
                const a = already[id];
                if (!a) break;
                if (a.first_correct === false) { state = "lost"; break; }
                progress += 1;
              }
              if (state === "active" && progress >= row.need) state = "won";
              setMission({ ...missionFromOffer(row), state, progress,
                           startedAt: row.started_at ? Date.parse(row.started_at) : Date.now() });
            }
          }
        } catch {  }
      }

      startedAt.current = Date.now();
      setPhase((p) => (p === "tutorial" ? p : "run"));
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not start.";
      setProblem(msg);
      if (e instanceof ApiError && e.pgCode === "55000") {
        try { setLives(await getLives()); } catch {  }
      }
    } finally { setBusy(false); }
  }, [meta.data, params]);

  useEffect(() => { if (phase === "run" && !run && meta.data) void begin(); },
            [phase, run, meta.data, begin]);

  const sequence = useMemo(
    () => (run ? [...run.questions.map((x) => x.id), ...redemption] : []),
    [run, redemption]);
  const inRedemption = !!run && idx >= run.questions.length;
  const q = run?.questions.find((x) => x.id === sequence[idx]);
  const value = useMemo(() => (q ? draft[q.id] ?? {} : {}), [q, draft]);
  useEffect(() => { liveQ.current = q?.id ?? null; }, [q?.id]);
  const breachOn = !!breach && !!q && breach.qId === q.id && breach.phase === "alert";

  useEffect(() => {
    if (phase !== "run" || !run || !q || inRedemption || offered.current || idx < 1) return;
    if (Math.random() >= missionChance) return;
    offered.current = true;
    const session = run.session_id;
    offerRunMission(session)
      .then((o) => setMission((cur) => cur ?? missionFromOffer(o)))
      .catch(() => {  });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, phase, run?.session_id]);

  const answered = useMemo(() => {
    if (!q) return false;
    if (q.question_type === "multiple_choice") return !!value.optionId;
    if (q.question_type === "code_response") return !!verdicts[q.id];
    const t = typeof value.text === "string" ? value.text : "";
    return countWords(t) >= (q.expected_response.minWords ?? 1);
  }, [q, value, verdicts]);

  const allowance = useMemo(() => {
    if (!run?.seconds_per_question || !q) return null;
    const chars = q.prompt.length + (q.context?.length ?? 0)
      + q.options.reduce((n, o) => n + o.label.length, 0);
    return Math.round(run.seconds_per_question + chars / 22);
  }, [run?.seconds_per_question, q]);

  useEffect(() => {
    if (phase !== "run" || !run || busy) return;
    if (sequence.length > 0 && idx >= sequence.length) void complete();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, run, idx, sequence.length]);

  const expire = useRef<() => void>(() => {});
  useEffect(() => {
    if (!allowance || !q) { setLeft(null); return; }
    setLeft(allowance);
    const id = window.setInterval(() => {
      setLeft((n) => {
        if (n === null) return null;
        if (n <= 1) { window.clearInterval(id); expire.current(); return 0; }
        return n - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [allowance, q?.id, q]);

  const queueRedemption = (id: string) => {
    if (inRedemption) return;
    setRedemption((ids) => (ids.includes(id) ? ids : [...ids, id]));
  };

  const tally = (qq: RunQuestion, correct: boolean) => {
    if (inRedemption || qq.id in outcomes) return;
    setMission((m) => m && scoreMission(m, { correct, code: qq.question_type === "code_response" }));
  };

  const claimed = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!mission || (mission.state !== "won" && mission.state !== "lost") || mission.xp !== undefined) return;
    const id = mission.id;
    if (claimed.current.has(id)) return;
    claimed.current.add(id);
    setMission((m) => m && m.id === id ? { ...m, state: "claiming" } : m);
    let tries = 0;
    const settle = (state: "won" | "lost", xp: number) => {
      setMission((m) => m && m.id === id ? { ...m, state, xp } : m);
      if (state === "won") sfx.win(); else sfx.wrong();
      if (xp !== 0) void shell.refresh();
    };
    const claim = async () => {
      try {
        const out = await claimMission(id);
        if (out.state === "active" && tries++ < 4) { window.setTimeout(claim, 1500); return; }
        settle(out.state === "won" ? "won" : "lost", out.xp ?? 0);
        if (out.award?.levelled_up && out.award.level) levelUp(out.award.level);
      } catch {
        settle("lost", 0);
      }
    };
    void claim();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mission?.state, mission?.id]);

  const acceptMission = async () => {
    if (!mission || mission.state !== "offer") return;
    const id = mission.id;
    setMission((m) => m && m.id === id ? { ...m, state: "active", startedAt: Date.now() } : m);
    try {
      await acceptRunMission(id);
    } catch (e) {
      setMission((m) => m && m.id === id ? { ...m, state: "offer", startedAt: 0 } : m);
      toast({ tone: "bad", text: "That mission could not start",
              detail: e instanceof Error ? e.message : undefined });
    }
  };

  const declineMission = () => {
    if (!mission || mission.priority === "high") return;
    const id = mission.id;
    setMission(null);
    void declineRunMission(id).catch(() => {  });
  };

  const maybeSabotage = async (qq: RunQuestion, code: string) => {
    if (!run || inRedemption || breached.current) return;
    breached.current = true;
    if (force === "breach") { void sabotage(qq, code, null); return; }
    try {
      const roll = await rollBreach(run.session_id, qq.id);
      if (roll.armed && roll.id) void sabotage(qq, code, roll.id);
    } catch {  }
  };

  const sabotage = async (qq: RunQuestion, code: string, id: string | null) => {
    const t0 = Date.now();
    const hit = await pickBreak(code, qq.example_test, qq.expected_response.timeoutMs ?? 5000,
                                qq.expected_response.runtime ?? {});
    const drop = () => { if (id) void abandonBreach(id).catch(() => {}); };
    if (!hit) { drop(); return; }
    await new Promise((r) => window.setTimeout(r, Math.max(0, 1600 - (Date.now() - t0))));
    if (liveQ.current !== qq.id) { drop(); return; }
    setDraft((d) => ({ ...d, [qq.id]: { code: hit.code } }));
    await new Promise((r) => window.setTimeout(r, 1500));
    if (liveQ.current !== qq.id) {
      setDraft((d) => ({ ...d, [qq.id]: { code } }));
      drop();
      return;
    }
    setBreach({ id, qId: qq.id, line: hit.line, original: code, phase: "alert", fails: 0 });
  };

  const submitRepair = async (code: string) => {
    if (!run || !breach) throw new Error("Nothing to repair.");
    const v = await submitCode(run.session_id, breach.qId, code);
    const b = v.review?.breach;
    if (b?.state === "contained") {
      sfx.win();
      if (b.award?.levelled_up && b.award.level) window.setTimeout(() => levelUp(b.award!.level!), 900);
      setBreach({ ...breach, phase: "contained", xp: b.xp, verdict: null });
      toast({ tone: "good", text: "Breach contained", detail: `+${b.xp} XP. Your code works again.` });
      void shell.refresh();
    } else {
      sfx.wrong();
    setBreach({ ...breach, fails: breach.fails + 1, verdict: v });
    }
    return v;
  };

  const onPractice = (qq: RunQuestion) => (o: TestOutcome) => {
    if (!breach || breach.qId !== qq.id || breach.phase !== "alert") return;
    const fixed = o.total > 0 && o.passed === o.total && !o.timedOut && !o.crashed;
    if (fixed && !breach.id) {
      toast({ tone: "good", text: "Breach contained", detail: "Your code works again." });
      setBreach({ ...breach, phase: "contained", verdict: null });
      return;
    }
    setBreach({ ...breach, fails: fixed ? breach.fails : breach.fails + 1, verdict: null });
  };

  const giveUp = () => {
    if (!breach) return;
    setDraft((d) => ({ ...d, [breach.qId]: { code: breach.original } }));
    setBreach({ ...breach, phase: "abandoned", verdict: null });
    if (breach.id) void abandonBreach(breach.id).catch(() => {});
  };

  const remember = (id: string, ok: boolean) =>
    setOutcomes((m) => (id in m ? m : { ...m, [id]: ok }));

  const advance = async () => {
    if (!run) return;
    setReview(null);
    if (idx + 1 >= sequence.length) { await complete(); return; }

    const nextId = sequence[idx + 1];
    if (idx + 1 >= run.questions.length && verdicts[nextId]) {
      setVerdicts(({ [nextId]: _gone, ...rest }) => rest);
    }
    setIdx(idx + 1);
  };

  const next = async (timedOut = false) => {
    if (!run || !q) return;
    setBusy(true); setProblem(null);
    try {
      if (q.question_type !== "code_response") {
        const out = await answerInRun(run.session_id, q.id, timedOut ? {} : value);
        if (out.lives) setLives(out.lives);
        tally(q, out.correct === true);
        if (out.correct === true) sfx.correct(); else sfx.wrong();
        if (timedOut) {
          toast({ tone: "bad", text: "Out of time",
                  detail: `${out.lives?.lives ?? "?"} of 5 lives left` });
        }
        remember(q.id, out.correct === true);
        if (out.correct === false) queueRedemption(q.id);
        setReview({ q, correct: out.correct === true, review: out.review ?? null });
        return;
      } else {
        const v = verdicts[q.id];
        if (v) {
          remember(q.id, v.correct);
          if (!v.correct) queueRedemption(q.id);
          setReview({ q, correct: v.correct, review: v.review ?? null });
          return;
        }
      }
      await advance();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Couldn't save that answer. Try again.");
    } finally { setBusy(false); }
  };

  const complete = async () => {
    if (!run) return;
    setBusy(true);
    try {
      const out = await finishRun(run.session_id);
      setResult(out); setLives(out.lives); setPhase("result");
      const ms = out.mission;
      if (ms && (ms.state === "won" || ms.state === "lost")) {
        setMission((m) => m && m.xp === undefined ? { ...m, state: ms.state as "won" | "lost", xp: ms.xp } : m);
      }
      void shell.refresh();
      if (out.passed) sfx.pass(); else sfx.fail();
      if (out.xp?.levelled_up && out.xp.level) {
        const lv = out.xp.level;
        window.setTimeout(() => levelUp(lv), 1400);
      }
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Couldn't score that run. Try again.");
    } finally { setBusy(false); }
  };

  expire.current = () => { if (!busy) void next(true); };

  if (meta.error) return <div className="pn-mid"><ErrorState message={meta.error} onRetry={meta.reload} /></div>;
  if (!meta.data || phase === null) return <div className="pn-mid"><Bars rows={3} /></div>;

  const accent = meta.data.accent;
  const tut = meta.data.tutorial;

  if (lives?.locked) {
    return (
      <OutOfHearts lives={lives}
        onArrive={async () => {
          try {
            const fresh = await getLives();
            setLives(fresh);
            if (!fresh.locked) { setProblem(null); void begin(); }
          } catch {  }
        }}
        onLeave={() => navigate("/app")} />
    );
  }

  if (phase === "tutorial") {
    return (
      <div className="pn-mid pn-in" style={{ ["--nc" as string]: accent } as React.CSSProperties}>
        <button className="pn-back" onClick={() => navigate("/app/ascent")}
                style={{ marginBottom: "1.6rem" }}>
          <Icons.ArrowLeft width={14} height={14} />Ascent
        </button>

        <div className="pn-brief">
          <div className="pn-brief-mark"><Cairn mood="point" size={86} /></div>
          <div>
            <p className="pn-mono" style={{ color: accent, marginBottom: "0.7rem" }}>
              Before you start
            </p>
            <h1 className="pn-h1" style={{ marginBottom: "0.7rem" }}>
              {meta.data.name}
            </h1>
            {tut.intro && <p className="pn-lede" style={{ maxWidth: "56ch" }}>{tut.intro}</p>}
          </div>
        </div>

        <ol className="pn-brief-steps">
          {(tut.steps ?? []).map((s, i) => (
            <motion.li key={i}
              initial={reduced ? false : { opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 + i * 0.09, duration: 0.4 }}>
              <span className="pn-mono pn-brief-n">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <p className="pn-brief-h">{s.heading}</p>
                <p className="pn-brief-b">{s.body}</p>
              </div>
            </motion.li>
          ))}
        </ol>

        {(tut.steps ?? []).length === 0 && (
          <Notice>There's no walkthrough for this topic yet.</Notice>
        )}

        <div className="pn-row pn-wrap" style={{ marginTop: "2rem" }}>
          <Button variant="primary" busy={busy}
                  onClick={() => {
                    window.localStorage.setItem(seen(meta.data!.id), "done");
                    setPhase("run");
                  }}>
            Start the run<Icons.ArrowRight />
          </Button>
          {lives && <LivesRow lives={lives} />}
        </div>
      </div>
    );
  }

  if (phase === "result" && result?.expedition_complete && unlockSeen) {
    return (
      <CompletionPage result={result} accent={accent}
        onAgain={() => { setRun(null); setResult(null); setPhase("run"); }} />
    );
  }

  if (phase === "result" && result) {
    const pass = result.passed;
    const again = () => { setRun(null); setResult(null); setUnlockSeen(false); setPhase("run"); };
    return (
      <div className="pn-mid" style={{ ["--nc" as string]: accent } as React.CSSProperties}>
        <div className="pn-run-steps" style={{ opacity: 0.4, marginTop: "2rem" }}>
          {sequence.map((id, i) => (
            <span key={`${id}-${i}`} className="pn-run-step"
                  data-state={outcomes[id] === false ? "missed" : "done"} />
          ))}
        </div>
        <Overlay><div className="pn-res-scrim">
          <motion.div className="pn-res" data-pass={pass ? "yes" : "no"} role="dialog" aria-modal="true"
            aria-labelledby="pn-res-badge"
            initial={reduced ? false : { opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 20 }}>
            <Cairn mood={pass ? "cheer" : "idle"} size={78} />
            <div><span className="pn-res-badge" id="pn-res-badge">{pass ? "PASSED" : "FAILED"}</span></div>
            <p className="pn-res-name">{meta.data.name}</p>
            <p className="pn-res-tier">{result.tier}</p>
            <p className="pn-res-acc">{result.accuracy}%</p>
            <div className="pn-res-bar" aria-hidden="true">
              <div className="pn-res-fill" style={{ width: `${Math.max(2, Math.min(100, result.accuracy))}%` }} />
              <div className="pn-res-mark" style={{ left: `${result.pass_accuracy}%` }}>
                <span>Need {result.pass_accuracy}%</span>
              </div>
            </div>
            <p className="pn-res-line">
              {pass
                ? `You needed ${result.pass_accuracy}% and got ${result.accuracy}%.`
                : `You needed ${result.pass_accuracy}% but got ${result.accuracy}%. Try it again.`}
            </p>
            <div className="pn-res-stats">
              <div><b>{result.correct}/{result.scored}</b><span>right first try</span></div>
              {!!result.recovered && <div><b>{result.recovered}</b><span>fixed on 2nd try</span></div>}
              {!!result.xp?.awarded && (
                <div data-loss={result.xp.awarded < 0 || undefined}>
                  <b>{result.xp.awarded > 0 ? `+${result.xp.awarded}` : `\u2212${Math.abs(result.xp.awarded)}`}</b><span>XP</span>
                </div>
              )}
              {lives && <div><b>{lives.lives}/{lives.max}</b><span>lives left</span></div>}
            </div>
            <div className="pn-res-acts">
              {pass && result.expedition_complete ? (
                <Button variant="primary" onClick={() => setUnlockSeen(true)}>
                  See what you unlocked<Icons.ArrowRight />
                </Button>
              ) : pass ? (
                <Button variant="primary" onClick={() => navigate("/app/ascent")}>
                  Back to Ascent<Icons.ArrowRight />
                </Button>
              ) : (
                <Button variant="primary" busy={busy} onClick={again}>
                  Try again<Icons.Refresh />
                </Button>
              )}
              {!pass && <Button variant="ghost" onClick={() => navigate("/app/ascent")}>Back to Ascent</Button>}
              {pass && !result.expedition_complete && <Button variant="ghost" onClick={again}>Run it again</Button>}
            </div>
          </motion.div>
        </div></Overlay>
      </div>
    );
  }

  if (!run || !q) {
    return (
      <div className="pn-mid">
        {problem ? (
          <>
            <Notice tone="error">{problem}</Notice>
            <div className="pn-row" style={{ marginTop: "1.2rem" }}>
              <Button variant="secondary" onClick={() => navigate("/app/ascent")}>
                <Icons.ArrowLeft />Ascent
              </Button>
            </div>
          </>
        ) : <Bars rows={3} />}
      </div>
    );
  }

  return (
    <div className="pn-mid" style={{ ["--nc" as string]: accent } as React.CSSProperties}>
      <header className="pn-run-top">
        <button className="pn-back" onClick={() => navigate("/app/ascent")}>
          <Icons.ArrowLeft width={14} height={14} /><span className="pn-hide-sm">Ascent</span>
        </button>
        <span className="pn-mono pn-grow pn-run-name">{meta.data.name}</span>
        {left !== null && (
          <span className={`pn-qclock${left <= 10 ? " low" : ""}`} role="timer">
            {Math.max(0, Math.floor(left / 60))}:{String(Math.max(0, left % 60)).padStart(2, "0")}
          </span>
        )}
        {lives && <LivesRow lives={lives} />}
      </header>

      <div className="pn-run-steps">
        {sequence.map((id, i) => (
          <span key={`${id}-${i}`} className="pn-run-step"
                data-second={i >= run.questions.length}
                data-state={
                  i === idx ? "now"
                    : i > idx ? "ahead"
                    : outcomes[id] === false ? "missed"
                    : "done"} />
        ))}
        <span className="pn-mono" style={{ marginLeft: "auto" }}>
          {idx + 1} / {sequence.length}
        </span>
      </div>

      <AnimatePresence initial={false}>
        {inRedemption && (
          <motion.div className="pn-second-pass"
            initial={reduced ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
            <b className="pn-redeem">Redemption</b>
            <span className="pn-mono">no lives at stake</span>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div key={q.id}
        initial={reduced ? false : { opacity: 0, x: 18 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}>

          <div className="pn-row pn-wrap" style={{ margin: "1.4rem 0 1rem" }}>
            <Tag tone={difficultyTone(q.difficulty)}>{q.difficulty}</Tag>
            <Tag>{q.question_type_label}</Tag>
          </div>

          <h1 className="pn-qtitle">{q.title}</h1>

          <Prompt text={q.prompt} shape={codeShape(q)} />

          {q.context && q.question_type !== "code_response" && (
            <div className="pn-material">
              <p className="pn-mono">Supporting material</p>
              <pre>{q.context}</pre>
            </div>
          )}

          {breach && breach.qId === q.id && <BreachCard breach={breach} onGiveUp={giveUp} />}

          <div style={{ marginTop: "1.8rem" }}>
            {q.question_type === "code_response" ? (
              <CodeSandbox
                starter={q.expected_response.starter ?? ""}
                exampleTest={q.example_test}
                spec={q.context}
                specLabel={codeShape(q) === "output" ? "Note" : undefined}
                language={q.expected_response.language ?? "python"}
                runtime={q.expected_response.runtime ?? {}}
                timeoutMs={q.expected_response.timeoutMs ?? 5000}
                value={typeof value.code === "string" ? value.code : ""}
                onChange={(code) => setDraft((d) => ({ ...d, [q.id]: { code } }))}
                disabled={busy || (!!verdicts[q.id] && !breachOn)}
                verdict={breachOn ? breach?.verdict ?? null : verdicts[q.id] ?? null}
                alert={breachOn}
                showVerdict={breachOn}
                markLine={breachOn ? breach?.line ?? null : null}
                onRun={onPractice(q)}
                onSubmit={breachOn ? (breach?.id ? submitRepair : undefined) : async (code) => {
                  const v = await submitCode(run.session_id, q.id, code);
                  setVerdicts((prev) => ({ ...prev, [q.id]: v }));
                  tally(q, v.correct);
                  remember(q.id, v.correct);
                  if (v.correct) sfx.correct(); else sfx.wrong();
                  if (v.correct) void maybeSabotage(q, code);
                  if (v.lives) setLives(v.lives);
                  if (!v.correct) queueRedemption(q.id);
                  setReview({ q, correct: v.correct, review: v.review ?? null });
                  return v;
                }}
              />
            ) : (
              <Answer q={q} value={value} disabled={busy} accent={accent}
                      onChange={(v) => setDraft((d) => ({ ...d, [q.id]: v }))} />
            )}
          </div>

        <AnimatePresence initial={false}>
          {review && review.q.id === q.id && (
            <motion.div className="pn-review" data-tone={review.correct ? "good" : "bad"}
              initial={reduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}>

              {review.correct ? (
                <p className="pn-mono pn-review-kicker">
                  <Icons.Check width={13} height={13} />
                  {verdicts[q.id]
                    ? `Right, ${verdicts[q.id].total === 1
                        ? "it passes"
                        : `all ${verdicts[q.id].total} cases pass`}`
                    : inRedemption ? "Right, recovered" : "Right"}
                </p>
              ) : (
                <p className="pn-mono pn-review-kicker">
                  <Icons.Alert width={13} height={13} />
                  {inRedemption ? "Still not right" : "Wrong. You lost a life"}
                </p>
              )}

              {!review.correct && review.review?.correct_label && (
                <>
                  <p className="pn-review-label">The answer was</p>
                  <p className="pn-review-answer">{review.review.correct_label}</p>
                </>
              )}

              {!review.correct && verdicts[q.id]?.failures?.length ? (
                <>
                  <p className="pn-review-label">What the tests found</p>
                  <ul className="pn-ide-fails">
                    {verdicts[q.id].failures.slice(0, 3).map((f, i) => (
                      <li key={i}><code>{f}</code></li>
                    ))}
                  </ul>
                </>
              ) : null}

              {!review.correct && review.review?.solution && (
                <>
                  <p className="pn-review-label">One way to write it</p>
                  <pre className="pn-review-code">{review.review.solution}</pre>
                </>
              )}

              {!review.correct && review.review?.rationale && (
                <p className="pn-review-why">{review.review.rationale}</p>
              )}

              {!review.correct && !inRedemption && (
                <p className="pn-redeem pn-redeem-note">Redemption at the end</p>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {problem && <div style={{ marginTop: "1rem" }}><Notice tone="error">{problem}</Notice></div>}
      </motion.div>

      <div className="pn-row" style={{ marginTop: "2rem", paddingTop: "1.2rem",
                                       borderTop: "1px solid var(--line)" }}>
        <span className="pn-grow" />
        <Button variant="primary" busy={busy}
                disabled={(!review && !answered) || breachOn}
                onClick={() => void (review ? advance() : next())}>
          {review
            ? (idx + 1 < sequence.length ? "Continue" : "Finish run")
            : (idx + 1 < sequence.length ? "Next" : "Finish run")}
          <Icons.ArrowRight />
        </Button>
      </div>

      <BreachFlash on={breachOn} />
      <MissionLayer mission={mission}
        onAccept={() => void acceptMission()}
        onDecline={declineMission}
        onExpire={() => setMission((m) => m && m.state === "active" ? { ...m, state: "lost" } : m)}
        onDone={() => setMission(null)} />
    </div>
  );
};

const OutOfHearts: React.FC<{
  lives: Lives;
  onArrive: () => void; onLeave: () => void;
}> = ({ lives, onArrive, onLeave }) => {
  const left = useHeartClock(lives, onArrive);
  useEffect(() => {
    if ((lives.next_in ?? 0) <= 0) { const id = window.setTimeout(onArrive, 1200); return () => window.clearTimeout(id); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lives.next_in]);
  const every = lives.regen_minutes ?? 10;
  return (
    <div className="pn-mid pn-in" style={{ textAlign: "center", paddingTop: "3rem" }}>
      <Cairn mood="idle" size={92} />
      <h1 className="pn-h1" style={{ margin: "1.2rem 0 0.6rem" }}>Out of lives</h1>
      <p className="pn-lede" style={{ maxWidth: "44ch", margin: "0 auto 1.6rem" }}>
        You get one back every {every} minutes, and all {lives.max} in{" "}
        {every * lives.max} minutes. The run starts on its own when the first one is back.
      </p>
      <p className="pn-count" style={{ fontSize: "2rem" }} role="timer"
         aria-label="Time until your next life">
        {clock(left)}
      </p>
      <p className="pn-mono" style={{ marginBottom: "1.8rem" }}>until your next life</p>
      <Button variant="secondary" onClick={onLeave}>
        See the Record<Icons.ArrowRight />
      </Button>
    </div>
  );
};

export default RunPage;
