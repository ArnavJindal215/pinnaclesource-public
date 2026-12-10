import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Button, Icons, Inline, Prompt, shapeOfCode } from "../ui";
import { GameHudBar, PointsPop, RoundVerdict, useGameHud } from "./shell";
import { checkOption, readableError, submitCode } from "../api";
import CodeSandbox from "../sandbox/CodeSandbox";
import { MissionStart } from "../types";

export interface GameResult {
  score: number;
  maxScore: number;
  detail: Record<string, unknown>;
}

export interface GameProps {
  mission: MissionStart;
  finish: (r: GameResult) => void;
  expired: boolean;
  totalLeft: number;
}

function secondsForRound(base: number, round: { prompt: string; context?: string | null;
                                                options?: Array<{ label: string }> | null }): number {
  const chars = round.prompt.length + (round.context?.length ?? 0)
    + (round.options ?? []).reduce((n, o) => n + o.label.length, 0);
  return Math.min(base * 5, Math.round(base + chars / 22));
}

const Rapid: React.FC<GameProps> = ({ mission, finish, expired, totalLeft }) => {
  const rounds = mission.rounds;
  const [chosen, setChosen] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<{ correct: boolean; answer: string } | null>(null);
  const [pop, setPop] = useState<number | null>(null);
  const log = useRef<boolean[]>([]);
  const settled = useRef(false);

  const end = useCallback((timeout: boolean) => {
    if (settled.current) return;
    settled.current = true;
    finish({
      score: log.current.filter(Boolean).length,
      maxScore: rounds.length,
      detail: { log: log.current, timeout },
    });
  }, [finish, rounds.length]);

  const [index, setIndex] = useState(0);
  const current = rounds[index];

  const hud = useGameHud({
    rounds: rounds.length,
    secondsPerRound: mission.seconds_per_round && current
      ? secondsForRound(mission.seconds_per_round, current) : undefined,
    onRoundTimeout: () => {
      if (verdict || chosen) return;
      setChosen("timeout");
      log.current.push(false);
      hud.settle({ correct: false });
      setVerdict({ correct: false, answer: "" });
      if (current) {
        void checkOption(current.id, null)
          .then((out) => setVerdict({ correct: false, answer: out.answer }))
          .catch(() => undefined);
      }
    },
  });

  const round = rounds[hud.round];
  useEffect(() => { setIndex(hud.round); }, [hud.round]);

  useEffect(() => { if (expired) end(true); }, [expired, end]);
  useEffect(() => { setChosen(null); setVerdict(null); setPop(null); }, [hud.round]);

  if (!round) return null;

  const pick = async (optionId: string) => {
    if (chosen || expired) return;
    setChosen(optionId);
    const speed = Math.max(0, 1 - hud.elapsed() / 12_000);
    const out = await checkOption(round.id, optionId);
    log.current.push(out.correct);
    const gained = hud.settle({ correct: out.correct, points: Math.round(80 + 60 * speed) });
    setPop(gained || null);
    setVerdict(out);
  };

  const advance = () => {
    if (hud.round + 1 >= rounds.length) { end(false); return; }
    hud.next();
  };

  return (
    <div className="pn-game">
      <GameHudBar hud={hud}
                  totalLeft={totalLeft} totalSeconds={mission.duration_seconds} />

      <motion.div key={round.id} className="pn-game-body"
        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}>
        <p className="pn-game-prompt"><Inline text={round.prompt} /></p>
        {round.context && <pre className="pn-game-context">{round.context}</pre>}

        <div className="pn-game-opts">
          {(round.options ?? []).map((o, i) => {
            const state = !verdict ? (chosen === o.id ? "picked" : "idle")
              : o.label === verdict.answer ? "right"
              : chosen === o.id ? "wrong" : "idle";
            return (
              <button key={o.id} className="pn-game-opt" data-state={state}
                      disabled={!!chosen || expired} onClick={() => void pick(o.id)}>
                <span className="pn-game-opt-key">{"ABCDEF"[i]}</span>
                <span>{o.label}</span>
              </button>
            );
          })}
        </div>
        <PointsPop value={pop} />
      </motion.div>

      <RoundVerdict correct={verdict ? verdict.correct : null}
                    note={verdict && !verdict.correct
                      ? (chosen === "timeout" ? "Out of time. " : "") + (verdict.answer ? `The answer was: ${verdict.answer}` : "")
                      : undefined}>
        <Button variant="primary" size="sm" onClick={advance}>
          {hud.round + 1 >= rounds.length ? "Finish" : "Next"}<Icons.ArrowRight />
        </Button>
      </RoundVerdict>
    </div>
  );
};

const Recall: React.FC<GameProps> = ({ mission, finish, expired, totalLeft }) => {
  const rounds = mission.rounds;
  const [stage, setStage] = useState<"study" | "answer">("study");
  const [studyLeft, setStudyLeft] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<{ correct: boolean; answer: string } | null>(null);
  const [pop, setPop] = useState<number | null>(null);
  const log = useRef<boolean[]>([]);
  const settled = useRef(false);

  const end = useCallback((timeout: boolean) => {
    if (settled.current) return;
    settled.current = true;
    finish({
      score: log.current.filter(Boolean).length,
      maxScore: rounds.length,
      detail: { log: log.current, timeout },
    });
  }, [finish, rounds.length]);

  const hud = useGameHud({ rounds: rounds.length });
  const round = rounds[hud.round];

  const studySeconds = useMemo(() => {
    const chars = (round?.prompt.length ?? 0) + (round?.context?.length ?? 0);
    return Math.min(30, Math.max(8, Math.round(chars / 55)));
  }, [round]);

  useEffect(() => {
    setStage("study"); setChosen(null); setVerdict(null); setPop(null);
    setStudyLeft(studySeconds);
    const id = window.setInterval(() => {
      setStudyLeft((n) => {
        if (n <= 1) { window.clearInterval(id); setStage("answer"); return 0; }
        return n - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [hud.round, studySeconds]);

  useEffect(() => { if (expired) end(true); }, [expired, end]);

  if (!round) return null;

  const pick = async (optionId: string) => {
    if (chosen || expired) return;
    setChosen(optionId);
    const out = await checkOption(round.id, optionId);
    log.current.push(out.correct);
    setPop(hud.settle({ correct: out.correct, points: 120 }) || null);
    setVerdict(out);
  };

  const advance = () => {
    if (hud.round + 1 >= rounds.length) { end(false); return; }
    hud.next();
  };

  return (
    <div className="pn-game">
      <GameHudBar hud={hud}
                  totalLeft={totalLeft} totalSeconds={mission.duration_seconds} />

      {stage === "study" ? (
        <motion.div key={`s-${round.id}`} className="pn-game-body pn-game-study"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
          <div className="pn-game-study-head">
            <span className="pn-mono">Read it. It goes away in</span>
            <span className="pn-game-study-n">{studyLeft}</span>
          </div>
          <p className="pn-game-prompt"><Inline text={round.prompt} /></p>
          {round.context && <pre className="pn-game-context">{round.context}</pre>}
          <Button variant="secondary" size="sm" onClick={() => setStage("answer")}>
            I have it<Icons.ArrowRight />
          </Button>
        </motion.div>
      ) : (
        <motion.div key={`a-${round.id}`} className="pn-game-body"
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}>
          <p className="pn-game-prompt"><Inline text={round.prompt} /></p>
          <p className="pn-game-recall-ask">
            The code is gone. Answer from memory.
          </p>
          <div className="pn-game-opts">
            {(round.options ?? []).map((o, i) => {
              const state = !verdict ? (chosen === o.id ? "picked" : "idle")
                : o.label === verdict.answer ? "right"
                : chosen === o.id ? "wrong" : "idle";
              return (
                <button key={o.id} className="pn-game-opt" data-state={state}
                        disabled={!!chosen || expired} onClick={() => void pick(o.id)}>
                  <span className="pn-game-opt-key">{"ABCDEF"[i]}</span>
                  <span>{o.label}</span>
                </button>
              );
            })}
          </div>
          <PointsPop value={pop} />
        </motion.div>
      )}

      <RoundVerdict correct={verdict ? verdict.correct : null}
                    note={verdict && !verdict.correct ? `The answer was: ${verdict.answer}` : undefined}>
        <Button variant="primary" size="sm" onClick={advance}>
          {hud.round + 1 >= rounds.length ? "Finish" : "Next"}<Icons.ArrowRight />
        </Button>
      </RoundVerdict>
    </div>
  );
};

const Fix: React.FC<GameProps> = ({ mission, finish, expired, totalLeft }) => {
  const rounds = mission.rounds;
  const [code, setCode] = useState<Record<string, string>>({});
  const [verdict, setVerdict] = useState<{ correct: boolean; passed: number; total: number } | null>(null);
  const [pop, setPop] = useState<number | null>(null);
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const log = useRef<boolean[]>([]);
  const settled = useRef(false);
  const reduced = useReducedMotion();

  const end = useCallback((timeout: boolean) => {
    if (settled.current) return;
    settled.current = true;
    finish({
      score: log.current.filter(Boolean).length,
      maxScore: rounds.length,
      detail: { log: log.current, timeout },
    });
  }, [finish, rounds.length]);

  const hud = useGameHud({
    rounds: rounds.length,
    secondsPerRound: mission.seconds_per_round ?? undefined,
    onRoundTimeout: () => {
      if (verdict) return;
      log.current.push(false);
      hud.settle({ correct: false });
      setVerdict({ correct: false, passed: 0, total: 0 });
    },
  });

  const round = rounds[hud.round];

  useEffect(() => { if (expired) end(true); }, [expired, end]);
  useEffect(() => { setVerdict(null); setPop(null); }, [hud.round]);

  if (!round) return null;

  const check = async () => {
    if (verdict || expired) return;
    if (!mission.draw_id) { setProblem("This game is out of date. Start it again."); return; }
    setChecking(true);
    setProblem(null);
    try {
      const v = await submitCode(mission.draw_id, round.id, code[round.id] ?? round.starter ?? "");
      const ok = !!v.correct;
      log.current.push(ok);
      setPop(hud.settle({ correct: ok, points: 200 }) || null);
      setVerdict({ correct: ok, passed: v.passed, total: v.total });
    } catch (cause) {
      setProblem(readableError(cause));
    } finally { setChecking(false); }
  };

  const advance = () => {
    if (hud.round + 1 >= rounds.length) { end(false); return; }
    hud.next();
  };

  return (
    <div className="pn-game">
      <GameHudBar hud={hud}
                  totalLeft={totalLeft} totalSeconds={mission.duration_seconds} />

      <motion.div key={round.id} className="pn-game-body"
        initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}>
        <div className="pn-row pn-wrap" style={{ marginBottom: "0.7rem" }}>
          <h3 className="pn-game-fix-title">{round.title}</h3>
          {round.bugType && <span className="pn-tag">{round.bugType}</span>}
        </div>
        <div style={{ marginBottom: "0.9rem" }}>
          <Prompt text={round.prompt} shape={shapeOfCode(round.kind, round.starter)} />
        </div>
        <CodeSandbox
          starter={round.starter ?? ""}
          exampleTest={round.exampleTest}
          spec={round.spec ?? undefined}
          runtime={round.runtime ?? {}}
          value={code[round.id] ?? ""}
          onChange={(c) => setCode((m) => ({ ...m, [round.id]: c }))}
          disabled={!!verdict || expired}
          height={300}
        />
        <PointsPop value={pop} />
      </motion.div>

      <div className="pn-row" style={{ marginTop: "1rem" }}>
        {!verdict ? (
          <Button variant="primary" size="sm" busy={checking} disabled={expired}
                  onClick={() => void check()}>
            Lock it in<Icons.Check />
          </Button>
        ) : (
          <Button variant="primary" size="sm" onClick={advance}>
            {hud.round + 1 >= rounds.length ? "Finish" : "Next function"}<Icons.ArrowRight />
          </Button>
        )}
      </div>

      {problem && <p className="pn-game-problem" role="alert">{problem}</p>}

      <RoundVerdict correct={verdict ? verdict.correct : null}
        note={verdict
          ? verdict.correct
            ? `All ${verdict.total} checks pass.`
            : `${verdict.passed} of ${verdict.total} checks pass. The bug is still there.`
          : undefined} />
    </div>
  );
};

export const ENGINES: Record<string, React.FC<GameProps>> = {
  rapid: Rapid,
  recall: Recall,
  fix: Fix,
};
