import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Fragment, MechanicKind } from "../types";

export type FieldStatus = "now" | "hit" | "miss" | "frozen" | "landed" | "ahead";

const mmss = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;
const chainMult = (n: number) => Math.min(2, 1 + 0.25 * Math.max(0, n - 1));

export const ThreatField: React.FC<{
  kind: MechanicKind; who: string;
  wave?: Fragment[] | null; waveState?: "falling" | "shattered" | "landed"; waveCount?: number;
  onChoose?: (id: string) => void; choosing?: boolean;
  freezeNext?: boolean; frozenLeft?: number;
  currentId?: string | null;
  stages?: Array<{ id: string; hp: number }>; index?: number;
  statusOf?: (i: number) => FieldStatus;
  dueAt: (id: string) => number | null; limitOf: (id: string) => number | null;
  now: number; chain: number; pull: number; pullCap: number;
}> = ({ kind, who, wave, waveState = "falling", onChoose, choosing, freezeNext, frozenLeft = 0, currentId, dueAt, limitOf, now, chain, pull, pullCap }) => {
  const reduced = useReducedMotion();
  const left = (id: string) => { const d = dueAt(id); return d === null ? null : Math.max(0, Math.ceil((d - now) / 1000)); };
  const spent = (id: string) => {
    const d = dueAt(id), l = limitOf(id);
    if (d === null || !l) return 0;
    return Math.max(0, Math.min(1, 1 - (d - now) / ((l + 2) * 1000)));
  };

  if (kind === "fall") {
    const frags = wave ?? [];
    const chosen = frags.find((f) => f.chosen);
    const first = frags[0];
    const p = first ? spent(first.id) : 0;
    const t = first ? left(first.id) : null;
    const KIND: Record<string, string> = { pick: "Pick one", order: "Put in order", fix: "Write code", write: "Write" };
    return (
      <div className="pn-tf pn-tf-fall" data-state={waveState} aria-label="Three rocks falling">
        <div className="pn-tf-sky">
          {frags.map((f, k) => {
            const st = waveState === "shattered" ? "hit" : waveState === "landed" ? "landed" : f.chosen ? "now" : chosen ? "doomed" : "ahead";
            const body = (
              <>
                <motion.div className="pn-tf-rock" animate={{ top: `${6 + (st === "landed" ? 1 : st === "hit" ? p : p) * 58}%` }}
                  transition={{ duration: reduced ? 0 : 0.9, ease: "linear" }}>
                  {st === "hit" ? <span className="pn-tf-shards" aria-hidden="true">* · ✱ ·<br />· *  ·</span>
                    : <pre aria-hidden="true">{" ▄██▄\n▐████▌\n ▀██▀"}</pre>}
                  {st === "now" && <i className="pn-tf-aim" aria-hidden="true" />}
                  {(st === "now" || st === "ahead" || st === "doomed") && <span className="pn-tf-trail" aria-hidden="true">{"·\n:\n¦"}</span>}
                </motion.div>
                <p className="pn-tf-cap">
                  <b>{f.title ?? KIND[f.kind] ?? f.kind}</b>
                  {st === "hit" ? "Shattered" : st === "landed" ? "Landed" : st === "now" ? "Your target" : st === "doomed" ? "Lands unless you clear your target" : `deals ${f.hp}`}
                </p>
              </>
            );
            return !chosen && waveState === "falling" && onChoose ? (
              <button key={f.id} type="button" className="pn-tf-lane pn-tf-pick" data-st={st} disabled={choosing}
                onClick={() => onChoose(f.id)} aria-label={`Target rock ${k + 1}: ${f.title ?? KIND[f.kind] ?? f.kind}, deals ${f.hp}`}>{body}</button>
            ) : (
              <div key={f.id} className="pn-tf-lane" data-st={st}>{body}</div>
            );
          })}
        </div>
        <div className="pn-tf-ground" aria-hidden="true">{"‿".repeat(240)}</div>
        <p className="pn-tf-note">
          {waveState === "shattered" ? "The whole wave shattered."
            : waveState === "landed" ? "The wave landed on Olympus."
            : !chosen ? <><b>Choose one rock to target.</b> Clear its question before the wave lands and all three shatter. It lands in <b>{t === null ? "--" : mmss(t)}</b>.</>
            : <>Clear your target before the wave lands and all three shatter. Lands in <b>{t === null ? "--" : mmss(t)}</b>.</>}
        </p>
      </div>
    );
  }

  if (kind === "flare") {
    const p = currentId ? spent(currentId) : 0, t = currentId ? left(currentId) : null;
    const cells = 48, lit = Math.round(p * cells);
    return (
      <div className="pn-tf pn-tf-flare" aria-label={t === null ? "Fire charging" : `Fire reaches Olympus in ${mmss(t)}`}>
        <div className="pn-tf-track">
          <span className="pn-tf-planet" aria-hidden="true">▲</span>
          <span className="pn-tf-beam" aria-hidden="true">
            {Array.from({ length: cells }, (_, k) => {
              const from = cells - 1 - k;
              const on = from < lit;
              return <i key={k} data-on={on || undefined} data-front={from === lit - 1 || undefined}>{on ? (from > lit - 4 ? "≈" : "=") : "·"}</i>;
            })}
          </span>
          <span className="pn-tf-sun" aria-hidden="true">✺</span>
        </div>
        <p className="pn-tf-note">{t === null ? `${who} is charging.` : t > 0 ? <>The fire reaches Olympus in <b>{mmss(t)}</b>. Answer before it does.</> : "The fire hit."}</p>
      </div>
    );
  }

  if (kind === "freeze") {
    const state = frozenLeft > 0 ? "frozen" : freezeNext ? "armed" : "clear";
    return (
      <div className="pn-tf pn-tf-freeze" data-state={state}>
        <div className="pn-tf-ice" aria-hidden="true">
          {Array.from({ length: 24 }, (_, k) => (
            <i key={k} data-on={(state === "frozen" ? k < Math.ceil((frozenLeft / 15) * 24) : state === "armed" ? k % 3 === 0 : false) || undefined}>✱</i>
          ))}
        </div>
        <p className="pn-tf-note">
          {state === "frozen" ? <>This question is frozen. It thaws in <b>{frozenLeft}s</b>; the clock keeps running.</>
            : state === "armed" ? <>{who} is ready: the next question will be frozen for 15 seconds.</>
            : <>A wrong answer freezes your next question for 15 seconds.</>}
        </p>
      </div>
    );
  }

  if (kind === "chain") {
    return (
      <div className="pn-tf pn-tf-chain">
        <div className="pn-tf-links" aria-label={`Chain of ${chain}`}>
          {Array.from({ length: Math.max(chain, 0) }, (_, k) => (
            <motion.span key={k} className="pn-tf-link" initial={reduced ? false : { scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
              {k > 0 && <i aria-hidden="true">ϟ</i>}◆
            </motion.span>
          ))}
          {chain === 0 && <span className="pn-tf-empty">no chain yet</span>}
        </div>
        <div className="pn-tf-mult">
          <b>×{chainMult(chain).toFixed(2)}</b>
          <span>next right answer ×{chainMult(chain + 1).toFixed(2)}</span>
        </div>
      </div>
    );
  }

  if (kind === "pull") {
    const p = pullCap > 0 ? Math.min(1, pull / pullCap) : 0;
    return (
      <div className="pn-tf pn-tf-pull">
        <div className="pn-tf-well">
          <motion.span className="pn-tf-planet" aria-hidden="true" animate={{ left: `${4 + p * 72}%` }} transition={{ duration: reduced ? 0 : 1.2, ease: [0.5, 0, 0.75, 0] }}>▲</motion.span>
          <span className="pn-tf-lines" aria-hidden="true">{"- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -"}</span>
          <span className="pn-tf-hole" aria-hidden="true"><i /></span>
        </div>
        <p className="pn-tf-note">
          {pull > 0 ? <>{who} has taken <b>{mmss(pull)}</b> off the clock. </> : null}
          Every first-try miss takes 30 seconds more (at most {mmss(pullCap)}).
        </p>
      </div>
    );
  }

  return null;
};
