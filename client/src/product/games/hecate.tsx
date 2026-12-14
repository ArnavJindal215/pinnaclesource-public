import React, { useCallback, useEffect, useState } from "react";
import { Decode } from "../../ascent/why";
import { sfx } from "../sfx";
import { Inline } from "../ui";
import { CodeLines, Count, GameProps, Score, secondsForRound, useAdvance, useCountdown, useKeys, usePick, useRounds } from "./kit";

export const Hecate: React.FC<GameProps> = ({ mission, finish, expired }) => {
  const r = useRounds(mission, finish, expired);
  const { round, hud } = r;
  const points = useCallback((ms: number) => Math.round(80 + 60 * Math.max(0, 1 - ms / 12_000)), []);
  const p = usePick(r, points);
  const [hover, setHover] = useState<number | null>(null);
  const [traced, setTraced] = useState(false);
  const secs = round && mission.seconds_per_round ? secondsForRound(mission.seconds_per_round, round) : null;
  const left = useCountdown(secs, round?.id, !p.chosen, () => { void p.pick(null); });
  const opts = round?.options ?? [];
  const lines = (round?.context ?? "").replace(/\n+$/, "").split("\n").length;

  useEffect(() => { setTraced(false); setHover(null); }, [round?.id]);
  useEffect(() => {
    if (!p.verdict) return;
    if (p.verdict.correct) sfx.correct(); else sfx.wrong();
    const t = window.setTimeout(() => setTraced(true), Math.min(900, 90 * lines + 200));
    return () => window.clearTimeout(t);
  }, [p.verdict, lines]);

  useKeys(!p.chosen, opts.length, (i) => { sfx.click(); void p.pick(opts[i].id); });
  useAdvance(traced, p.verdict?.correct ?? null, r.advance, [1400, 2600]);

  if (!round) return null;
  const pct = secs ? Math.max(0, left / secs) : 1;
  const stateOf = (id: string, label: string) => !p.verdict ? (p.chosen === id ? "picked" : undefined)
    : !traced ? (p.chosen === id ? "picked" : undefined)
    : label === p.verdict.answer ? "right" : p.chosen === id ? "wrong" : "dim";

  return (
    <div className="pn-arena pn-hc" data-done={traced || undefined}>
      <div className="pn-ar-top">
        <Count hud={hud} />
        <p className="pn-ar-ask"><Inline text={round.prompt} /></p>
        <Score hud={hud} gained={traced ? p.gained : null} />
      </div>

      <div className="pn-hc-stage" key={round.id}>
        <div className="pn-hc-src" data-trace={p.chosen ? true : undefined} style={{ ["--n" as string]: lines }}>
          <span className="pn-hc-torch" data-low={pct < 0.3 || undefined} style={{ ["--t" as string]: pct }} aria-hidden="true" />
          <CodeLines text={round.context ?? ""} className="pn-ar-code pn-hc-code" />
          <div className="pn-hc-out">
            <span className="pn-mono">Output</span>
            {traced && p.verdict?.answer
              ? <Decode className="pn-hc-val" tone={p.verdict.correct ? "ok" : "live"} text={p.verdict.answer} />
              : <span className="pn-hc-wait" aria-hidden="true">{p.chosen ? "running" : "?"}</span>}
          </div>
        </div>

        <svg className="pn-hc-fork" viewBox="0 0 100 400" preserveAspectRatio="none" aria-hidden="true">
          {opts.map((o, i) => {
            const y = ((i + 0.5) / opts.length) * 400;
            const st = stateOf(o.id, o.label);
            return <path key={o.id} d={`M0 200 C 55 200, 45 ${y}, 100 ${y}`} pathLength={1}
                         data-state={st} data-hover={hover === i || undefined} />;
          })}
        </svg>

        <ol className="pn-hc-roads">
          {opts.map((o, i) => (
            <li key={o.id}>
              <button type="button" className="pn-hc-road" data-state={stateOf(o.id, o.label)}
                      disabled={!!p.chosen || expired} style={{ ["--i" as string]: i }}
                      onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
                      onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                      onClick={() => { sfx.click(); void p.pick(o.id); }}>
                <span className="pn-hc-key">{i + 1}</span>
                <code>{o.label}</code>
              </button>
            </li>
          ))}
        </ol>
      </div>

      <p className="pn-ar-foot" aria-live="polite">
        {traced && p.verdict && (p.verdict.correct ? "Right road." : p.chosen === "timeout" ? "Out of time." : "Wrong road.")}
      </p>
    </div>
  );
};
