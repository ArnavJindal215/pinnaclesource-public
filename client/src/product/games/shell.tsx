import { useCallback, useEffect, useMemo, useRef, useState } from "react";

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
