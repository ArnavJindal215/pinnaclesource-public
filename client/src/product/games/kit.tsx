import React, { useCallback, useEffect, useRef, useState } from "react";
import { tokens } from "../../ascent/wall";
import { checkOption } from "../api";
import { MissionRound, MissionStart } from "../types";
import { GameHud, useGameHud } from "./shell";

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

export const still = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export const paint = (line: string) =>
  tokens(line).map(([tone, t], k) => (tone ? <span key={k} className={tone}>{t}</span> : <React.Fragment key={k}>{t}</React.Fragment>));

export const CodeLines: React.FC<{ text: string; className?: string; mark?: number | null }> = ({ text, className, mark }) => (
  <ol className={className ?? "pn-ar-code"}>
    {text.replace(/\n+$/, "").split("\n").map((ln, i) => (
      <li key={i} data-mark={mark === i || undefined} style={{ ["--i" as string]: i }}>
        <span>{ln ? paint(ln) : " "}</span>
      </li>
    ))}
  </ol>
);

export const useCountdown = (seconds: number | null, key: unknown, running: boolean, onEnd: () => void) => {
  const [left, setLeft] = useState(seconds ?? 0);
  const end = useRef(onEnd);
  end.current = onEnd;
  const remain = useRef(seconds ?? 0);

  useEffect(() => {
    remain.current = seconds ?? 0;
    setLeft(remain.current);
  }, [seconds, key]);

  useEffect(() => {
    if (!running || !seconds) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      if (!document.hidden) remain.current -= (now - last) / 1000;
      last = now;
      if (remain.current > 0) { setLeft(remain.current); return; }
      window.clearInterval(id);
      setLeft(0);
      end.current();
    }, 50);
    return () => window.clearInterval(id);
  }, [running, seconds, key]);

  return left;
};

export const secondsForRound = (base: number, round: MissionRound) => {
  const chars = round.prompt.length + (round.context?.length ?? 0)
    + (round.options ?? []).reduce((n, o) => n + o.label.length, 0);
  return Math.min(base * 5, Math.round(base + chars / 22));
};

export interface Rounds {
  rounds: MissionRound[];
  round: MissionRound | undefined;
  hud: GameHud;
  log: React.MutableRefObject<boolean[]>;
  end: (timeout: boolean) => void;
  advance: () => void;
  last: boolean;
}

export const useRounds = (mission: MissionStart, finish: GameProps["finish"], expired: boolean): Rounds => {
  const rounds = mission.rounds;
  const log = useRef<boolean[]>([]);
  const settled = useRef(false);
  const hud = useGameHud({ rounds: rounds.length });

  const end = useCallback((timeout: boolean) => {
    if (settled.current) return;
    settled.current = true;
    finish({ score: log.current.filter(Boolean).length, maxScore: rounds.length, detail: { log: log.current, timeout } });
  }, [finish, rounds.length]);

  useEffect(() => { if (expired) end(true); }, [expired, end]);

  const { round: at, next } = hud;
  const advance = useCallback(() => {
    if (at + 1 >= rounds.length) end(false); else next();
  }, [at, next, rounds.length, end]);

  return { rounds, round: rounds[hud.round], hud, log, end, advance, last: hud.round + 1 >= rounds.length };
};

export type Pick = { chosen: string | null; verdict: { correct: boolean; answer: string } | null; gained: number | null };

export const usePick = (r: Rounds, points: (elapsed: number) => number) => {
  const [state, setState] = useState<Pick>({ chosen: null, verdict: null, gained: null });
  const busy = useRef(false);
  const id = r.round?.id;

  useEffect(() => { busy.current = false; setState({ chosen: null, verdict: null, gained: null }); }, [id]);

  const pick = useCallback(async (optionId: string | null) => {
    const round = r.round;
    if (!round || busy.current) return;
    busy.current = true;
    const chosen = optionId ?? "timeout";
    setState({ chosen, verdict: null, gained: null });
    try {
      const out = await checkOption(round.id, optionId);
      const ok = !!out.correct && optionId !== null;
      r.log.current.push(ok);
      const gained = r.hud.settle({ correct: ok, points: points(r.hud.elapsed()) });
      setState({ chosen, verdict: { correct: ok, answer: out.answer }, gained: gained || null });
    } catch {
      r.log.current.push(false);
      r.hud.settle({ correct: false });
      setState({ chosen, verdict: { correct: false, answer: "" }, gained: null });
    }
  }, [r, points]);

  return { ...state, pick };
};

export const useAdvance = (ready: boolean, ok: boolean | null, go: () => void, wait?: [number, number]) => {
  const fire = useRef(go);
  fire.current = go;
  useEffect(() => {
    if (!ready) return;
    const [right, wrong] = wait ?? [1300, 2300];
    const t = window.setTimeout(() => fire.current(), ok ? right : wrong);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fire.current(); }
    };
    const arm = window.setTimeout(() => window.addEventListener("keydown", key), 250);
    return () => { window.clearTimeout(t); window.clearTimeout(arm); window.removeEventListener("keydown", key); };
  }, [ready, ok, wait]);
};

export const useKeys = (on: boolean, count: number, choose: (i: number) => void) => {
  const fire = useRef(choose);
  fire.current = choose;
  useEffect(() => {
    if (!on) return;
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|TEXTAREA)$/.test(t.tagName)) return;
      const n = "1234abcd".indexOf(e.key.toLowerCase());
      if (n < 0) return;
      const i = n % 4;
      if (i < count) { e.preventDefault(); fire.current(i); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [on, count]);
};

export const Score: React.FC<{ hud: GameHud; gained: number | null }> = ({ hud, gained }) => (
  <span className="pn-ar-score">
    <b key={hud.score} data-bump={hud.score > 0 || undefined}>{hud.score.toLocaleString()}</b>
    {hud.streak >= 2 && <i key={`s${hud.streak}`}>{hud.streak} in a row{hud.multiplier > 1 ? ` · ×${hud.multiplier}` : ""}</i>}
    {gained ? <em key={`g${hud.score}`}>+{gained}</em> : null}
  </span>
);

export const Count: React.FC<{ hud: GameHud }> = ({ hud }) => (
  <span className="pn-ar-count">
    <b>{String(hud.round + 1).padStart(2, "0")}</b>
    <span>/ {String(hud.rounds).padStart(2, "0")}</span>
  </span>
);

const ARC = 2 * Math.PI * 15;

export const Clock: React.FC<{ left: number; total: number; tone?: "gold" | "plain" }> = ({ left, total, tone = "plain" }) => {
  const sec = Math.max(0, Math.ceil(left));
  const low = total > 0 && left <= Math.min(5, total * 0.3);
  return (
    <span className="pn-ar-clock" data-low={low || undefined} data-tone={tone} role="timer" aria-label={`${sec} seconds left`}>
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <circle className="pn-ar-clock-track" cx="18" cy="18" r="15" />
        <circle className="pn-ar-clock-bar" cx="18" cy="18" r="15" strokeDasharray={`${ARC} ${ARC}`}
                style={{ strokeDashoffset: ARC * (1 - (total > 0 ? Math.max(0, left) / total : 0)) }} />
      </svg>
      <b>{sec}</b>
    </span>
  );
};
