import React, { useCallback, useEffect, useRef, useState } from "react";
import { readableError, submitCode } from "../api";
import CodeSandbox from "../sandbox/CodeSandbox";
import { sfx } from "../sfx";
import { Button, Icons, Prompt, shapeOfCode } from "../ui";
import { Count, GameProps, Rounds, Score, useCountdown, useRounds } from "./kit";

type Verdict = { correct: boolean; passed: number; total: number; timeout?: boolean };

const mmss = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, "0")}`;

const useFix = (r: Rounds, mission: GameProps["mission"], expired: boolean) => {
  const { round } = r;
  const [code, setCode] = useState<Record<string, string>>({});
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [gained, setGained] = useState<number | null>(null);
  const done = useRef(false);

  useEffect(() => { setVerdict(null); setProblem(null); setGained(null); done.current = false; }, [round?.id]);

  const left = useCountdown(mission.seconds_per_round ?? null, round?.id, !verdict && !expired, () => {
    if (done.current) return;
    done.current = true;
    r.log.current.push(false);
    r.hud.settle({ correct: false });
    sfx.timeup();
    setVerdict({ correct: false, passed: 0, total: 0, timeout: true });
  });

  const check = useCallback(async () => {
    if (!round || verdict || expired || done.current) return;
    if (!mission.draw_id) { setProblem("This game is out of date. Start it again."); return; }
    setChecking(true);
    setProblem(null);
    try {
      const v = await submitCode(mission.draw_id, round.id, code[round.id] ?? round.starter ?? "");
      const ok = !!v.correct;
      done.current = true;
      r.log.current.push(ok);
      setGained(r.hud.settle({ correct: ok, points: 200 }) || null);
      setVerdict({ correct: ok, passed: v.passed, total: v.total });
      if (ok) sfx.pass(); else sfx.fail();
    } catch (cause) {
      setProblem(readableError(cause));
    } finally { setChecking(false); }
  }, [round, verdict, expired, mission.draw_id, code, r]);

  useEffect(() => {
    if (!verdict) return;
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA)$/.test(t.tagName) || t.closest(".monaco-editor, .cm-editor"))) return;
      if (e.key === "Enter") { e.preventDefault(); r.advance(); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [verdict, r]);

  return { code, setCode, verdict, checking, problem, gained, left, check };
};

const Editor: React.FC<{ r: Rounds; f: ReturnType<typeof useFix>; expired: boolean; spec?: boolean; height: number }> = ({ r, f, expired, spec, height }) => {
  const round = r.round!;
  return (
    <CodeSandbox
      starter={round.starter ?? ""}
      exampleTest={round.exampleTest}
      spec={spec ? round.spec ?? undefined : undefined}
      runtime={round.runtime ?? {}}
      value={f.code[round.id] ?? ""}
      onChange={(c) => f.setCode((m) => ({ ...m, [round.id]: c }))}
      disabled={!!f.verdict || expired}
      height={height}
    />
  );
};

const Heat: React.FC<{ v: Verdict | null; checking: boolean }> = ({ v, checking }) => {
  const total = v && v.total > 0 ? v.total : 8;
  return (
    <div className="pn-hp-heat" data-checking={checking || undefined} data-ok={v?.correct || undefined} aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <i key={i} data-on={v ? i < v.passed : undefined} style={{ ["--i" as string]: i, ["--n" as string]: total }} />
      ))}
    </div>
  );
};

export const Hephaestus: React.FC<GameProps> = ({ mission, finish, expired }) => {
  const r = useRounds(mission, finish, expired);
  const f = useFix(r, mission, expired);
  const { round, hud } = r;
  if (!round) return null;
  const low = f.left > 0 && f.left <= 30;

  return (
    <div className="pn-arena pn-hp" data-done={f.verdict ? true : undefined}>
      <div className="pn-ar-top">
        <Count hud={hud} />
        <span className="pn-hp-clock" data-low={low || undefined} role="timer">{mmss(f.left)}</span>
        <Score hud={hud} gained={f.gained} />
      </div>

      <div className="pn-hp-stage" key={round.id}>
        <aside className="pn-hp-print">
          <p className="pn-mono pn-hp-k">Blueprint</p>
          <h2 className="pn-hp-title">{round.title}</h2>
          <div className="pn-hp-prompt"><Prompt text={round.prompt} shape={shapeOfCode(round.kind, round.starter)} /></div>
          {round.spec && <pre className="pn-hp-spec">{round.spec}</pre>}
        </aside>
        <div className="pn-hp-anvil">
          <Editor r={r} f={f} expired={expired} height={360} />
        </div>
      </div>

      <div className="pn-hp-foot">
        <Heat v={f.verdict} checking={f.checking} />
        <p className="pn-hp-say" aria-live="polite">
          {f.verdict
            ? f.verdict.timeout ? "The metal went cold."
              : f.verdict.correct ? `Forged. All ${f.verdict.total} checks pass.`
              : `${f.verdict.passed} of ${f.verdict.total} checks pass.`
            : f.checking ? "Testing it…" : ""}
        </p>
        {!f.verdict ? (
          <Button variant="primary" size="sm" busy={f.checking} disabled={expired} onClick={() => void f.check()}>
            Strike it<Icons.Check />
          </Button>
        ) : (
          <Button variant="primary" size="sm" onClick={r.advance}>
            {r.last ? "Finish" : "Next"}<Icons.ArrowRight />
          </Button>
        )}
      </div>
      {f.problem && <p className="pn-game-problem" role="alert">{f.problem}</p>}
    </div>
  );
};

const BEAT = "M0 30 H40 L46 30 L50 12 L55 46 L60 30 H96 L100 30 L104 22 L108 38 L112 30 H150 L156 30 L160 6 L166 52 L171 30 H200";
const CALM = "M0 30 H70 L76 30 L80 14 L85 44 L90 30 H170 L176 30 L180 14 L185 44 L190 30 H200";

export const Asclepius: React.FC<GameProps> = ({ mission, finish, expired }) => {
  const r = useRounds(mission, finish, expired);
  const f = useFix(r, mission, expired);
  const { round, hud } = r;
  if (!round) return null;
  const state = f.verdict ? (f.verdict.correct ? "stable" : "lost") : f.checking ? "checking" : f.left > 0 && f.left <= 30 ? "critical" : "unstable";
  const label = { stable: "Stable", lost: "Still sick", checking: "Testing", critical: "Critical", unstable: "Unstable" }[state];

  return (
    <div className="pn-arena pn-as" data-done={f.verdict ? true : undefined}>
      <div className="pn-ar-top">
        <Count hud={hud} />
        <span className="pn-grow" />
        <Score hud={hud} gained={f.gained} />
      </div>

      <div className="pn-as-vitals" data-state={state}>
        <div className="pn-as-read">
          <p className="pn-mono">Vitals</p>
          <b>{label}</b>
          <span className="pn-mono pn-as-clock" role="timer">{mmss(f.left)}</span>
        </div>
        <svg className="pn-as-line" viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true">
          <path className="pn-as-grid" d="M0 15 H200 M0 30 H200 M0 45 H200" />
          <g className="pn-as-run">
            <path d={state === "stable" ? CALM : BEAT} />
            <path d={state === "stable" ? CALM : BEAT} transform="translate(200 0)" />
          </g>
        </svg>
      </div>

      <div className="pn-as-stage" key={round.id}>
        <div className="pn-as-chart">
          <p className="pn-mono pn-as-k">
            Symptom{round.bugType && <span className="pn-as-tag">{round.bugType}</span>}
          </p>
          <h2 className="pn-as-title">{round.title}</h2>
          <Prompt text={round.prompt} shape={shapeOfCode(round.kind, round.starter)} />
        </div>
        <Editor r={r} f={f} expired={expired} spec height={320} />
      </div>

      <div className="pn-as-foot">
        <p className="pn-as-say" aria-live="polite">
          {f.verdict
            ? f.verdict.timeout ? "Out of time."
              : f.verdict.correct ? `Healed. All ${f.verdict.total} checks pass.`
              : `${f.verdict.passed} of ${f.verdict.total} checks pass. The bug is still there.`
            : ""}
        </p>
        {!f.verdict ? (
          <Button variant="primary" size="sm" busy={f.checking} disabled={expired} onClick={() => void f.check()}>
            Heal it<Icons.Check />
          </Button>
        ) : (
          <Button variant="primary" size="sm" onClick={r.advance}>
            {r.last ? "Finish" : "Next patient"}<Icons.ArrowRight />
          </Button>
        )}
      </div>
      {f.problem && <p className="pn-game-problem" role="alert">{f.problem}</p>}
    </div>
  );
};
