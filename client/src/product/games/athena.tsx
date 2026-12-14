import React, { useCallback, useEffect } from "react";
import { sfx } from "../sfx";
import { Inline } from "../ui";
import { Clock, CodeLines, Count, GameProps, Score, secondsForRound, useAdvance, useCountdown, useKeys, usePick, useRounds } from "./kit";

export const Athena: React.FC<GameProps> = ({ mission, finish, expired }) => {
  const r = useRounds(mission, finish, expired);
  const { round, hud } = r;
  const points = useCallback((ms: number) => Math.round(80 + 60 * Math.max(0, 1 - ms / 10_000)), []);
  const p = usePick(r, points);
  const secs = round && mission.seconds_per_round ? secondsForRound(mission.seconds_per_round, round) : null;
  const left = useCountdown(secs, round?.id, !p.chosen, () => { void p.pick(null); });
  const opts = round?.options ?? [];

  useEffect(() => {
    if (!p.verdict) return;
    if (p.verdict.correct) sfx.sealed(); else sfx.caught();
  }, [p.verdict]);

  useKeys(!p.chosen, opts.length, (i) => { sfx.click(); void p.pick(opts[i].id); });
  useAdvance(!!p.verdict, p.verdict?.correct ?? null, r.advance, [1100, 2200]);

  if (!round) return null;
  const pct = secs ? Math.max(0, left / secs) : 1;

  return (
    <div className="pn-arena pn-at" data-done={p.verdict ? true : undefined}>
      <div className="pn-ar-top">
        <Count hud={hud} />
        <span className="pn-grow" />
        {secs && <Clock left={left} total={secs} tone="gold" />}
        <Score hud={hud} gained={p.gained} />
      </div>

      <div className="pn-at-beam" data-low={pct < 0.3 || undefined} style={{ ["--t" as string]: pct }} aria-hidden="true">
        <i /><b />
      </div>

      <div className="pn-at-stage" key={round.id}>
        <h2 className="pn-at-q"><Inline text={round.prompt} /></h2>
        {round.context && <CodeLines text={round.context} className="pn-ar-code pn-at-code" />}

        <ol className="pn-at-ballot" data-count={opts.length}>
          {opts.map((o, i) => {
            const st = !p.verdict ? (p.chosen === o.id ? "picked" : undefined)
              : o.label === p.verdict.answer ? "right" : p.chosen === o.id ? "wrong" : "dim";
            return (
              <li key={o.id} style={{ ["--i" as string]: i }}>
                <button type="button" className="pn-at-opt" data-state={st} disabled={!!p.chosen || expired}
                        onClick={() => { sfx.click(); void p.pick(o.id); }}>
                  <span className="pn-mono pn-at-key">{"ABCD"[i]}</span>
                  <span className="pn-at-label"><Inline text={o.label} /></span>
                  {p.verdict && p.chosen === o.id && (
                    <span className="pn-at-seal" data-ok={p.verdict.correct || undefined} aria-hidden="true">
                      <svg viewBox="0 0 64 64">
                        <circle cx="32" cy="32" r="27" />
                        <circle cx="32" cy="32" r="22" />
                        {p.verdict.correct
                          ? <path d="M22 33l7 7 14-16" />
                          : <path d="M24 24l16 16M40 24L24 40" />}
                      </svg>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <p className="pn-ar-foot" aria-live="polite">
        {p.verdict && (p.verdict.correct ? "Wise call." : p.chosen === "timeout" ? "Too slow to call it." : "Not the wise call.")}
      </p>
    </div>
  );
};
