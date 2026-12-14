import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useNavigate, useParams } from "react-router-dom";
import { useProgress } from "../AppShell";
import { completeRun, startMission } from "../api";
import { Button, ErrorState, Icons, Notice, Skeleton, useAsync } from "../ui";
import { GameResult, arenaFor } from "../games";
import { DotFigure } from "../DotFigure";
import { MarkArt } from "../GodMark";
import { guideFor } from "../gods";
import { useNotify } from "../Notify";
import { sfx } from "../sfx";
import { MissionStart, RunResult } from "../types";
import type { FigureId } from "../arenas/figures";
import { useTitle } from "../title";

const mmss = (s: number) =>
  `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;

type Stage = "brief" | "playing" | "done";

const ExpeditionRunPage: React.FC = () => {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const shell = useProgress();
  const { toast } = useNotify();
  const reduced = useReducedMotion();

  const [stage, setStage] = useState<Stage>("brief");
  const [left, setLeft] = useState(0);
  const [expired, setExpired] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [play, setPlay] = useState<MissionStart | null>(null);
  const [runKey, setRunKey] = useState(0);
  const startedAt = useRef(0);
  const settled = useRef(false);

  const state = useAsync(() => startMission(slug), [slug]);
  const mission = state.data;
  useTitle(mission?.name);

  const paced = !!play?.seconds_per_round;

  useEffect(() => {
    if (stage !== "playing" || paced) return;
    if (left <= 0) { setExpired(true); return; }
    const id = window.setInterval(() => setLeft((n) => n - 1), 1000);
    return () => window.clearInterval(id);
  }, [stage, left, paced]);

  const begin = async () => {
    if (!mission) return;
    setProblem(null);
    try {
      const fresh = await startMission(slug);
      settled.current = false;
      setExpired(false); setResult(null);
      setPlay(fresh);
      setRunKey((k) => k + 1);
      setLeft(fresh.duration_seconds);
      startedAt.current = Date.now();
      setStage("playing");
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Couldn't start this game.");
    }
  };

  const finish = useCallback(async (r: GameResult) => {
    if (!mission || settled.current) return;
    settled.current = true;
    setSaving(true); setProblem(null);
    const seconds = Math.round((Date.now() - startedAt.current) / 1000);
    try {
      const out = await completeRun(mission.id, r.score, r.maxScore, seconds, r.detail);
      setResult(out);
      setStage("done");
      if (out.accuracy >= 50) sfx.pass(); else sfx.fail();
      void shell.refresh();
      if (out.skill_delta !== 0) {
        toast({ tone: out.skill_delta > 0 ? "good" : "bad",
                text: `${out.skill_delta > 0 ? "+" : "\u2212"}${Math.abs(out.skill_delta)} ${out.discipline.name} mastery`,
                detail: `${out.discipline.mastery_before} → ${out.discipline.mastery_after}` });
      }
    } catch (cause) {
      settled.current = false;
      setProblem(cause instanceof Error ? cause.message : "Couldn't save this game.");
      setStage("done");
    } finally { setSaving(false); }
  }, [mission, shell, toast]);

  if (state.error) {
    return (
      <div className="pn-mid">
        <ErrorState message={state.error} onRetry={state.reload} />
        <div className="pn-row" style={{ justifyContent: "center", marginTop: "1rem" }}>
          <Button variant="ghost" onClick={() => navigate("/app/expeditions")}>
            <Icons.ArrowLeft />All trials
          </Button>
        </div>
      </div>
    );
  }

  if (!mission) {
    return <div className="pn-mid"><Skeleton w="40%" h={30} style={{ marginBottom: 24 }} />
      <Skeleton h={260} /></div>;
  }

  const Engine = arenaFor(mission);
  const guide = guideFor(mission.slug, mission.name);
  const per = mission.seconds_per_round ?? 0;
  const skill = shell.record?.skills.find((s) => s.id === mission.discipline_id);

  return (
    <div className="pn-mid pn-in pn-trial-run" data-god={guide.figure} data-stage={stage}>
      <div className="pn-row" style={{ marginBottom: "1.4rem" }}>
        <button type="button" className="pn-gate-back" onClick={() => navigate("/app/expeditions")}>
          <Icons.ArrowLeft width={14} height={14} /><span>Back</span>
        </button>
        <span className="pn-grow" />
        {stage === "playing" && !paced && (
          <span className={`pn-timer${left <= 15 ? " low" : ""}`} role="timer" aria-live="off">
            {mmss(left)}
          </span>
        )}
      </div>

      {stage === "brief" && (
        <section className="pn-brief">
          <div className="pn-gate-god" aria-hidden="true">
            <DotFigure id={guide.figure} height={300} build={reduced ? null : 0} pad={34} />
          </div>
          <div className="pn-gate-say">
            <p className="pn-mono pn-gate-kick">The trials of {skill?.name ?? guide.god}</p>
            <h1 className="pn-gate-verb">{guide.verb}</h1>
            <p className="pn-gate-line">{mission.tagline}</p>
            <div className="pn-gate-art"><MarkArt mark={guide.mark} /></div>
            <p className="pn-gate-desc">{mission.description}</p>
            <dl className="pn-gate-facts">
              <div><dt>Rounds</dt><dd>{mission.rounds.length}</dd></div>
              {per > 0 && <div><dt>Each</dt><dd>{per >= 60 ? mmss(per) : `${per}s`}</dd></div>}
              {per <= 0 && <div><dt>Clock</dt><dd>{mmss(mission.duration_seconds)}</dd></div>}
              {skill && <div><dt>{skill.name}</dt><dd>{skill.mastery}<small>/100</small></dd></div>}
            </dl>
            {problem && <div style={{ marginBottom: "1rem" }}><Notice tone="error">{problem}</Notice></div>}
            {!Engine ? (
              <Notice tone="error">This game uses a format Pinnacle can't run yet.</Notice>
            ) : mission.rounds.length === 0 ? (
              <Notice tone="error">This trial has no questions yet.</Notice>
            ) : (
              <Button variant="primary" size="lg" onClick={() => void begin()}>
                Start the clock<Icons.ArrowRight />
              </Button>
            )}
          </div>
        </section>
      )}

      {stage !== "brief" && Engine && play && (
        <div className="pn-trial-stage" aria-hidden={stage === "done" || undefined}>
          {expired && stage === "playing" && (
            <div style={{ marginBottom: "1rem" }}>
              <Notice tone="error">Time's up. Scoring your answers.</Notice>
            </div>
          )}
          <Engine key={runKey} mission={play} finish={finish} expired={expired} totalLeft={left} />
        </div>
      )}

      <AnimatePresence>
        {stage === "done" && (
          <motion.div key="result" className="pn-result-veil" role="presentation"
                      initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                      transition={{ duration: 0.3 }}>
            <motion.div className="pn-result" role="dialog" aria-modal="true" aria-labelledby="pn-result-h"
                        initial={reduced ? false : { opacity: 0, y: 28, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={reduced ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.97 }}
                        transition={{ type: "spring", stiffness: 260, damping: 24 }}>
              {problem ? (
                <>
                  <h2 id="pn-result-h" className="pn-result-h">Not saved</h2>
                  <Notice tone="error">{problem}</Notice>
                  <div className="pn-result-acts">
                    <Button variant="primary" onClick={() => void begin()}>Try again</Button>
                    <Button variant="ghost" onClick={() => navigate("/app/expeditions")}>All trials</Button>
                  </div>
                </>
              ) : result ? (
                <ResultCard result={result} god={guide.god} figure={guide.figure}
                            onAgain={() => void begin()} onRecord={() => navigate("/app")} onAll={() => navigate("/app/expeditions")} />
              ) : (
                <p className="pn-result-h" id="pn-result-h">Scoring…</p>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {saving && stage !== "done" && <p className="pn-mono">Saving…</p>}
    </div>
  );
};

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `\u2212${Math.abs(n)}` : "0");

const ResultCard: React.FC<{
  result: RunResult; god: string; figure: FigureId; onAgain(): void; onRecord(): void; onAll(): void;
}> = ({ result, god, figure, onAgain, onRecord, onAll }) => {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onAll(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onAll]);
  const xp = result.xp ?? 0;
  const full = result.xp_full ?? 0;
  const pace = full > 0 ? Math.max(0, Math.min(1, xp / full)) : 0;
  return (
    <>
      <div className="pn-result-top">
        <div className="pn-result-god" aria-hidden="true">
          <DotFigure id={figure} height={124} lit={result.accuracy >= 50} pad={16} />
        </div>
        <div className="pn-result-say">
          <p className="pn-mono pn-gate-kick">{god} · {result.accuracy === 100 ? "Clean run" : result.accuracy >= 50 ? "Run complete" : "Not this time"}</p>
          <h2 id="pn-result-h" className="pn-result-h">{result.score}<small> / {result.max_score}</small></h2>
          <span className="pn-exw-ruler pn-gate-ruler" aria-hidden="true">
            {Array.from({ length: Math.max(1, result.max_score) }, (_, j) => (
              <i key={j} data-on={j < result.score || undefined} style={{ ["--j" as string]: j }} />
            ))}
          </span>
        </div>
      </div>
      <dl className="pn-result-reads">
        <div><dt>Accuracy</dt><dd>{result.accuracy}<small>%</small></dd></div>
        <div><dt>Per question</dt><dd>{typeof result.avg_seconds === "number" ? result.avg_seconds.toFixed(1) : "\u2013"}<small>s</small></dd></div>
        <div data-tone={xp > 0 ? "good" : xp < 0 ? "bad" : undefined}>
          <dt>XP</dt><dd>{signed(xp)}{full > 0 && <small> of {full}</small>}</dd>
        </div>
        <div data-tone={result.skill_delta > 0 ? "good" : result.skill_delta < 0 ? "bad" : undefined}>
          <dt>Mastery</dt><dd>{signed(result.skill_delta)}</dd>
        </div>
      </dl>
      {full > 0 && (
        <div className="pn-result-pace" style={{ ["--p" as string]: pace }}>
          <span className="pn-mono">Speed</span>
          <span className="pn-result-bar" aria-hidden="true"><i /></span>
          <span className="pn-mono">{Math.round(pace * 100)}%</span>
        </div>
      )}
      <p className="pn-result-line">
        <span>{result.discipline.name}</span>
        <span className="pn-mono">{result.discipline.mastery_before} → {result.discipline.mastery_after} / 100</span>
      </p>
      <div className="pn-result-acts">
        <Button autoFocus variant="primary" onClick={onAgain}>Play again<Icons.Refresh /></Button>
        <Button variant="secondary" onClick={onRecord}>The Record</Button>
        <Button variant="ghost" onClick={onAll}>All trials</Button>
      </div>
    </>
  );
};

export default ExpeditionRunPage;
