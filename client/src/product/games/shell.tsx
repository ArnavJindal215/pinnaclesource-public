import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Icons } from "../ui";

export const multiplierFor = (streak: number): number =>
  streak >= 10 ? 4 : streak >= 6 ? 3 : streak >= 3 ? 2 : 1;

export interface RoundOutcome {
  correct: boolean;
  points?: number;
}

export interface GameHud {
  round: number;
  rounds: number;
  score: number;
  streak: number;
  best: number;
  multiplier: number;
  roundLeft: number | null;
  settle: (o: RoundOutcome) => number;
  next: () => void;
  elapsed: () => number;
}

export function useGameHud(opts: {
  rounds: number;
  secondsPerRound?: number;
  onRoundTimeout?: () => void;
}): GameHud {
  const { rounds, secondsPerRound, onRoundTimeout } = opts;
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [roundLeft, setRoundLeft] = useState<number | null>(secondsPerRound ?? null);
  const startedAt = useRef(Date.now());
  const timeoutRef = useRef(onRoundTimeout);
  timeoutRef.current = onRoundTimeout;

  useEffect(() => {
    startedAt.current = Date.now();
    if (!secondsPerRound) { setRoundLeft(null); return; }
    setRoundLeft(secondsPerRound);
    const id = window.setInterval(() => {
      setRoundLeft((n) => {
        if (n === null) return null;
        if (n <= 1) { window.clearInterval(id); timeoutRef.current?.(); return 0; }
        return n - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [round, secondsPerRound]);

  const settle = useCallback(({ correct, points = 100 }: RoundOutcome) => {
    if (!correct) { setStreak(0); return 0; }
    const nextStreak = streak + 1;
    const gained = Math.round(points * multiplierFor(nextStreak));
    setStreak(nextStreak);
    setBest((b) => Math.max(b, nextStreak));
    setScore((s) => s + gained);
    return gained;
  }, [streak]);

  const next = useCallback(() => setRound((r) => r + 1), []);
  const elapsed = useCallback(() => Date.now() - startedAt.current, []);

  return useMemo(() => ({
    round, rounds, score, streak, best,
    multiplier: multiplierFor(streak + 1),
    roundLeft, settle, next, elapsed,
  }), [round, rounds, score, streak, best, roundLeft, settle, next, elapsed]);
}

export const GameHudBar: React.FC<{
  hud: GameHud;
  totalLeft: number;
  totalSeconds: number;
}> = ({ hud, totalLeft, totalSeconds }) => {
  const reduced = useReducedMotion();
  const roundPct = hud.roundLeft !== null && hud.roundLeft >= 0
    ? null : null;
  void roundPct;

  return (
    <div className="pn-hud">

      <div className="pn-hud-row">
        <span className="pn-hud-pips" aria-label={`Round ${hud.round + 1} of ${hud.rounds}`}>
          {Array.from({ length: hud.rounds }, (_, i) => (
            <span key={i} className="pn-hud-pip"
                  data-state={i < hud.round ? "done" : i === hud.round ? "now" : "ahead"} />
          ))}
        </span>

        <span className="pn-grow" />

        <AnimatePresence mode="popLayout">
          {hud.streak >= 2 && (
            <motion.span key={hud.streak} className="pn-hud-streak"
              initial={reduced ? false : { scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", stiffness: 520, damping: 22 }}>
              {hud.streak}× streak
              {hud.multiplier > 1 && <b> ·  ×{hud.multiplier}</b>}
            </motion.span>
          )}
        </AnimatePresence>

        <span className="pn-hud-score" aria-live="off">
          {hud.score.toLocaleString()}
        </span>

        {hud.roundLeft !== null && (
          <span className={`pn-hud-round-clock${hud.roundLeft <= 3 ? " low" : ""}`}>
            {hud.roundLeft}s
          </span>
        )}
      </div>

      <div className="pn-hud-bar" data-low={totalLeft <= 10}>
        <span style={{ width: `${Math.max(0, (totalLeft / Math.max(1, totalSeconds)) * 100)}%` }} />
      </div>
    </div>
  );
};

export const PointsPop: React.FC<{ value: number | null }> = ({ value }) => {
  const reduced = useReducedMotion();
  return (
    <AnimatePresence>
      {value !== null && value > 0 && (
        <motion.span key={`${value}-${Math.random()}`} className="pn-pop"
          initial={reduced ? false : { opacity: 0, y: 6, scale: 0.9 }}
          animate={{ opacity: 1, y: -18, scale: 1 }}
          exit={{ opacity: 0, y: -34 }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}>
          +{value}
        </motion.span>
      )}
    </AnimatePresence>
  );
};

export const RoundVerdict: React.FC<{
  correct: boolean | null;
  note?: string;
  children?: React.ReactNode;
}> = ({ correct, note, children }) => (
  <AnimatePresence initial={false}>
    {correct !== null && (
      <motion.div className="pn-verdict" data-correct={correct}
        initial={{ opacity: 0, height: 0 }}
        animate={{ opacity: 1, height: "auto" }}
        exit={{ opacity: 0, height: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}>
        <div className="pn-verdict-in">
          <p className="pn-verdict-head">
            {correct ? <Icons.Check width={13} height={13} /> : <Icons.X width={13} height={13} />}
            {correct ? "Right" : "Not that one"}
          </p>
          {note && <p className="pn-verdict-note">{note}</p>}
          {children}
        </div>
      </motion.div>
    )}
  </AnimatePresence>
);
