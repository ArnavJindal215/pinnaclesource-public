import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useNavigate, useParams } from "react-router-dom";
import { useProgress } from "../AppShell";
import { completeRun, startMission } from "../api";
import { Button, ErrorState, Icons, Notice, Skeleton, duration, useAsync } from "../ui";
import { ENGINES, GameResult } from "../games";
import { useNotify } from "../Notify";
import { MissionStart, RunResult } from "../types";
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
  const [outcome, setOutcome] = useState<GameResult | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [play, setPlay] = useState<MissionStart | null>(null);
  const startedAt = useRef(0);
  const settled = useRef(false);

  const state = useAsync(() => startMission(slug), [slug]);
  const mission = state.data;
  useTitle(mission?.name);

  useEffect(() => {
    if (stage !== "playing") return;
    if (left <= 0) { setExpired(true); return; }
    const id = window.setInterval(() => setLeft((n) => n - 1), 1000);
    return () => window.clearInterval(id);
  }, [stage, left]);

  const begin = async () => {
    if (!mission) return;
    setProblem(null);
    try {
      const fresh = await startMission(slug);
      settled.current = false;
      setExpired(false); setResult(null); setOutcome(null);
      setPlay(fresh);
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
    setSaving(true); setProblem(null); setOutcome(r);
    const seconds = Math.round((Date.now() - startedAt.current) / 1000);
    try {
      const out = await completeRun(mission.id, r.score, r.maxScore, seconds, r.detail);
      setResult(out);
      setStage("done");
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

  const Engine = ENGINES[mission.engine];
  const skill = shell.record?.skills.find((s) => s.id === mission.discipline_id);

  return (
    <div className="pn-mid pn-in">
      <div className="pn-row" style={{ marginBottom: "1.4rem" }}>
        <button className="pn-back" onClick={() => navigate("/app/expeditions")}>
          <Icons.ArrowLeft width={14} height={14} />Trials
        </button>
        <span className="pn-grow" />
        {stage === "playing" && (
          <span className={`pn-timer${left <= 15 ? " low" : ""}`} role="timer" aria-live="off">
            {mmss(left)}
          </span>
        )}
      </div>

      {stage === "brief" && (
        <div>
          <p className="pn-mono"
             style={{ color: skill?.accent ?? "var(--text-soft)", marginBottom: "0.8rem" }}>
            Trial · trains {skill?.name ?? "a skill"}
          </p>
          <h1 style={{ fontSize: "clamp(1.8rem, 4vw, 2.6rem)", fontWeight: 620,
                       letterSpacing: "-0.028em", margin: "0 0 0.7rem" }}>{mission.name}</h1>
          <p className="pn-body pn-dim" style={{ maxWidth: "58ch", lineHeight: 1.68, margin: "0.4rem 0 1.8rem" }}>
            {mission.description}
          </p>

          <div className="pn-reads" style={{ marginBottom: "2rem" }}>
            <div className="pn-read">
              <div className="pn-read-val">{mmss(mission.duration_seconds)}</div>
              <p className="pn-mono pn-read-key">Total time</p>
            </div>
            <div className="pn-read">
              <div className="pn-read-val">{mission.rounds.length}</div>
              <p className="pn-mono pn-read-key">Rounds</p>
            </div>
            {skill && (
              <div className="pn-read">
                <div className="pn-read-val">{skill.mastery}<small> /100</small></div>
                <p className="pn-mono pn-read-key">{skill.name}</p>
              </div>
            )}
          </div>

          {problem && <div style={{ marginBottom: "1rem" }}><Notice tone="error">{problem}</Notice></div>}

          {!Engine ? (
            <Notice tone="error">
              This game uses a format Pinnacle can't run yet.
            </Notice>
          ) : mission.rounds.length === 0 ? (
            <Notice tone="error">
              This trial has no questions yet.
            </Notice>
          ) : (
            <Button variant="primary" size="lg" onClick={() => void begin()}>
              Start the clock<Icons.ArrowRight />
            </Button>
          )}
        </div>
      )}

      {stage === "playing" && Engine && play && (
        <>
          {expired && (
            <div style={{ marginBottom: "1rem" }}>
              <Notice tone="error">Time's up. Scoring your answers.</Notice>
            </div>
          )}
          <Engine mission={play} finish={finish} expired={expired} totalLeft={left} />
        </>
      )}

      {stage === "done" && (
        <div className="pn-in">
          {problem ? (
            <>
              <Notice tone="error">{problem}</Notice>
              <div className="pn-row" style={{ marginTop: "1.2rem" }}>
                <Button variant="secondary" onClick={() => void begin()}>Try again</Button>
                <Button variant="ghost" onClick={() => navigate("/app/expeditions")}>Back</Button>
              </div>
            </>
          ) : result ? (
            <motion.div
              initial={reduced ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
              <p className="pn-mono" style={{ color: "var(--done)", marginBottom: "0.8rem" }}>
                {result.accuracy === 100 ? "Clean run" : "Run complete"}
              </p>
              <h1 style={{ fontSize: "clamp(1.7rem, 3.6vw, 2.4rem)", fontWeight: 620,
                           letterSpacing: "-0.028em", margin: "0 0 1.6rem" }}>{mission.name}</h1>

              <div className="pn-reads" style={{ marginBottom: "1.8rem" }}>
                <div className="pn-read">
                  <div className="pn-read-val">{result.score}<small> / {result.max_score}</small></div>
                  <p className="pn-mono pn-read-key">Correct</p>
                </div>
                <div className="pn-read">
                  <div className="pn-read-val">{result.accuracy}<small> %</small></div>
                  <p className="pn-mono pn-read-key">Accuracy</p>
                </div>
                <div className="pn-read">
                  <div className="pn-read-val">{duration(result.duration_seconds)}</div>
                  <p className="pn-mono pn-read-key">Time</p>
                </div>
                <div className="pn-read">
                  <div className="pn-read-val" style={{ color: result.skill_delta > 0 ? "var(--done)" : result.skill_delta < 0 ? "#E5484D" : undefined }}>
                    {result.skill_delta > 0 ? `+${result.skill_delta}` : result.skill_delta < 0 ? `\u2212${Math.abs(result.skill_delta)}` : "0"}
                  </div>
                  <p className="pn-mono pn-read-key">Mastery</p>
                </div>
                {typeof result.xp === "number" && (
                  <div className="pn-read">
                    <div className="pn-read-val" style={{ color: result.xp > 0 ? "var(--accent)" : result.xp < 0 ? "#E5484D" : undefined }}>
                      {result.xp > 0 ? `+${result.xp}` : result.xp < 0 ? `\u2212${Math.abs(result.xp)}` : "0"}
                    </div>
                    <p className="pn-mono pn-read-key">XP</p>
                  </div>
                )}
                {outcome?.detail && typeof outcome.detail.timeout === "boolean" && (
                  <div className="pn-read">
                    <div className="pn-read-val" style={{ fontSize: "1.05rem" }}>
                      {outcome.detail.timeout ? "Ran out" : "Finished"}
                    </div>
                    <p className="pn-mono pn-read-key">Clock</p>
                  </div>
                )}
              </div>

              <div className="pn-panel pn-panel-body" style={{ marginBottom: "1.8rem" }}>
                <div className="pn-row" style={{ marginBottom: "0.6rem" }}>
                  <span className="pn-grow pn-body">{result.discipline.name}</span>
                  <span className="pn-mono">
                    {result.discipline.mastery_before} → {result.discipline.mastery_after} / 100
                  </span>
                </div>
                <div className="pn-meter" style={{ height: 4 }}>
                  <div className="pn-meter-fill"
                       style={{ width: `${result.discipline.mastery_after}%` }} />
                </div>
                {result.accuracy < 50 && (
                  <p className="pn-faint" style={{ fontSize: "0.82rem", marginTop: "0.7rem" }}>
                    Under 50% right costs mastery and XP.
                  </p>
                )}
              </div>

              <div className="pn-row pn-wrap">
                <Button variant="primary" onClick={() => void begin()}>
                  Play again<Icons.Refresh />
                </Button>
                <Button variant="secondary" onClick={() => navigate("/app")}>
                  See it on The Record<Icons.ArrowRight />
                </Button>
                <Button variant="ghost" onClick={() => navigate("/app/expeditions")}>
                  All trials
                </Button>
              </div>
            </motion.div>
          ) : (
            <Skeleton h={180} />
          )}
        </div>
      )}

      {saving && stage !== "done" && <p className="pn-mono">Saving…</p>}
    </div>
  );
};

export default ExpeditionRunPage;
