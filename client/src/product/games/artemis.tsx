import React, { useCallback, useEffect, useMemo, useState } from "react";
import { sfx } from "../sfx";
import { Inline } from "../ui";
import { CodeLines, Count, GameProps, Score, useAdvance, useCountdown, useKeys, usePick, useRounds } from "./kit";

const Moon: React.FC<{ t: number }> = ({ t }) => {
  const x = 20 + 40 * (1 - t);
  return (
    <svg className="pn-am-moon" viewBox="0 0 40 40" aria-hidden="true">
      <defs>
        <mask id="pn-am-phase">
          <rect width="40" height="40" fill="#fff" />
          <circle cx={x} cy="20" r="17" fill="#000" />
        </mask>
      </defs>
      <circle cx="20" cy="20" r="16" className="pn-am-moon-dark" />
      <circle cx="20" cy="20" r="16" className="pn-am-moon-lit" mask="url(#pn-am-phase)" />
    </svg>
  );
};

export const Artemis: React.FC<GameProps> = ({ mission, finish, expired }) => {
  const r = useRounds(mission, finish, expired);
  const { round, hud } = r;
  const points = useCallback(() => 120, []);
  const p = usePick(r, points);
  const [face, setFace] = useState<"up" | "down">("up");
  const opts = round?.options ?? [];

  const study = useMemo(() => {
    const chars = (round?.prompt.length ?? 0) + (round?.context?.length ?? 0);
    return Math.min(30, Math.max(8, Math.round(chars / 55)));
  }, [round]);

  useEffect(() => { setFace("up"); }, [round?.id]);
  const left = useCountdown(study, round?.id, face === "up" && !p.chosen, () => { sfx.reveal(); setFace("down"); });

  useEffect(() => {
    if (!p.verdict) return;
    if (p.verdict.correct) sfx.correct(); else sfx.wrong();
    const t = window.setTimeout(() => setFace("up"), 650);
    return () => window.clearTimeout(t);
  }, [p.verdict]);

  useKeys(face === "down" && !p.chosen, opts.length, (i) => { sfx.click(); void p.pick(opts[i].id); });
  useAdvance(!!p.verdict, p.verdict?.correct ?? null, r.advance, [1900, 3200]);

  if (!round) return null;
  const answering = face === "down" || !!p.chosen;

  return (
    <div className="pn-arena pn-am" data-face={face} data-done={p.verdict ? true : undefined}>
      <div className="pn-ar-top">
        <Count hud={hud} />
        <span className="pn-grow" />
        <Score hud={hud} gained={p.gained} />
      </div>

      <div className="pn-am-stage" key={round.id}>
        <div className="pn-am-card">
          <div className="pn-am-face pn-am-front">
            <div className="pn-am-head">
              <p className="pn-am-prompt"><Inline text={round.prompt} /></p>
              {!p.verdict && (
                <span className="pn-am-timer" role="timer" aria-label={`${Math.ceil(left)} seconds to read`}>
                  <Moon t={Math.max(0, left / study)} />
                  <b>{Math.ceil(left)}</b>
                </span>
              )}
            </div>
            {round.context && <CodeLines text={round.context} className="pn-ar-code pn-am-code" />}
          </div>
          <div className="pn-am-face pn-am-back" aria-hidden={!answering}>
            <span className="pn-am-stars" aria-hidden="true" />
            <p className="pn-mono pn-am-gone">From memory</p>
            <p className="pn-am-ask"><Inline text={round.prompt} /></p>
          </div>
        </div>

        {!answering ? (
          <button type="button" className="pn-am-ready" onClick={() => { sfx.click(); setFace("down"); }}>
            I have it
          </button>
        ) : (
          <ol className="pn-am-arrows">
            {opts.map((o, i) => {
              const st = !p.verdict ? (p.chosen === o.id ? "picked" : undefined)
                : o.label === p.verdict.answer ? "right" : p.chosen === o.id ? "wrong" : "dim";
              return (
                <li key={o.id} style={{ ["--i" as string]: i }}>
                  <button type="button" className="pn-am-opt" data-state={st} disabled={!!p.chosen || expired}
                          onClick={() => { sfx.click(); void p.pick(o.id); }}>
                    <span className="pn-am-tip" aria-hidden="true" />
                    <code>{o.label}</code>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <p className="pn-ar-foot" aria-live="polite">
        {p.verdict && (p.verdict.correct ? "On target." : "Missed. Here it was.")}
      </p>
    </div>
  );
};
