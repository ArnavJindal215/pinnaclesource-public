import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Button, Icons } from "../ui";
import { Cairn } from "../Tutorial";
import { RunResultSet } from "../types";

const EASE = [0.16, 1, 0.3, 1] as const;

const Seal: React.FC<{ segments: number; reduced: boolean }> = ({ segments, reduced }) => {
  const S = 132, c = S / 2, R = c - 14;
  return (
    <svg width={S} height={S} viewBox={`0 0 ${S} ${S}`} aria-hidden="true">
      <circle cx={c} cy={c} r={R} fill="none" stroke="var(--line-strong)" strokeWidth="1.5" />
      <motion.circle
        cx={c} cy={c} r={R} fill="none" stroke="var(--done)" strokeWidth="1.5"
        strokeLinecap="round"
        style={{ transformOrigin: `${c}px ${c}px`, transformBox: "view-box", rotate: -90 }}
        initial={reduced ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.1, ease: EASE }}
      />
      {Array.from({ length: segments }, (_, i) => {
        const a = ((i / segments) * 360 - 90) * (Math.PI / 180);
        return (
          <motion.circle key={i}
            cx={c + Math.cos(a) * R} cy={c + Math.sin(a) * R} r="4"
            fill="var(--done)" stroke="var(--done)" strokeWidth="1.4"
            initial={reduced ? false : { scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.4 + i * 0.11, type: "spring", stiffness: 420, damping: 18 }}
            style={{ transformOrigin: `${c + Math.cos(a) * R}px ${c + Math.sin(a) * R}px`,
                     transformBox: "view-box" }} />
        );
      })}
      <motion.path
        d={`M${c - 10} ${c} l7 7.4 L${c + 11} ${c - 8}`}
        fill="none" stroke="var(--done)" strokeWidth="2.4"
        strokeLinecap="round" strokeLinejoin="round"
        initial={reduced ? false : { pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ delay: 0.75, duration: 0.5, ease: EASE }}
      />
    </svg>
  );
};

const Line: React.FC<{ delay: number; reduced: boolean; children: React.ReactNode }> = ({
  delay, reduced, children,
}) => (
  <motion.div
    initial={reduced ? false : { opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay, duration: 0.55, ease: EASE }}
  >
    {children}
  </motion.div>
);

const CompletionPage: React.FC<{
  result: RunResultSet;
  accent: string;
  onAgain: () => void;
}> = ({ result, accent, onAgain }) => {
  const navigate = useNavigate();
  const reduced = !!useReducedMotion();

  const modulePct = result.module_expeditions_total
    ? Math.round((result.module_expeditions_done / result.module_expeditions_total) * 100)
    : 0;

  return (
    <div className="pn-mid pn-done" style={{ ["--nc" as string]: accent } as React.CSSProperties}>
      <div className="pn-done-seal">
        <Seal segments={result.required} reduced={reduced} />
      </div>

      <Line delay={0.45} reduced={reduced}>
        <div style={{ display: "flex", justifyContent: "center", margin: "0.6rem 0 0.4rem" }}>
          <Cairn mood="cheer" size={80} />
        </div>
      </Line>

      <Line delay={0.5} reduced={reduced}>
        <p className="pn-mono pn-done-kicker">
          {result.module_complete ? `${result.module_name} complete` : "Topic complete"}
        </p>
      </Line>

      <Line delay={0.6} reduced={reduced}>
        <h1 className="pn-done-name">{result.expedition}</h1>
      </Line>

      <Line delay={0.68} reduced={reduced}>
        <p className="pn-done-lede">
          {result.required} passes recorded. It's on your Record for good.
        </p>
      </Line>

      <Line delay={0.78} reduced={reduced}>
        <div className="pn-done-reads">
          <div>
            <p className="pn-done-val" style={{ color: "var(--done)" }}>
              {result.accuracy}<small>%</small>
            </p>
            <p className="pn-mono pn-done-key">This run</p>
          </div>
          <div>
            <p className="pn-done-val">{result.completions}<small>/{result.required}</small></p>
            <p className="pn-mono pn-done-key">Passes</p>
          </div>
          <div>
            <p className="pn-done-val">
              {result.module_expeditions_done}
              <small>/{result.module_expeditions_total}</small>
            </p>
            <p className="pn-mono pn-done-key">{result.module_name}</p>
          </div>
          {!!result.xp?.awarded && (
            <div>
              <p className="pn-done-val" style={{ color: accent }}>
                +{result.xp.awarded}
              </p>
              <p className="pn-mono pn-done-key">
                {result.xp.levelled_up ? `Level ${result.xp.level}` : "XP"}
              </p>
            </div>
          )}
        </div>
      </Line>

      <Line delay={0.86} reduced={reduced}>
        <div className="pn-done-bar" aria-label={`${modulePct}% of ${result.module_name}`}>
          <motion.span
            initial={reduced ? false : { scaleX: 0 }}
            animate={{ scaleX: modulePct / 100 }}
            transition={{ delay: 1, duration: 0.9, ease: EASE }}
          />
        </div>
      </Line>

      {result.unlocked.length > 0 && (
        <Line delay={0.96} reduced={reduced}>
          <div className="pn-done-unlocks">
            {result.unlocked.map((u) => (
              <button key={u.slug} className="pn-done-unlock"
                      onClick={() => navigate(u.kind === "boss"
                        ? `/app/bosses/${u.slug}` : `/app/expeditions/${u.slug}`)}>
                <span className="pn-done-unlock-icon" data-kind={u.kind}>
                  {u.kind === "boss" ? <Icons.Boss width={16} height={16} />
                                     : <Icons.Play width={14} height={14} />}
                </span>
                <span>
                  <span className="pn-mono pn-done-unlock-kind">
                    {u.kind === "boss" ? "A monster is coming" : "A temple has opened"}
                  </span>
                  <span className="pn-done-unlock-name">{u.name}</span>
                </span>
                <Icons.ArrowRight width={15} height={15} />
              </button>
            ))}
          </div>
        </Line>
      )}

      <Line delay={1.04} reduced={reduced}>
        <div className="pn-row pn-wrap pn-done-act">
          {result.next ? (
            <Button variant="primary" onClick={() => navigate(`/app/run/${result.next!.slug}`)}>
              Next: {result.next.name}<Icons.ArrowRight />
            </Button>
          ) : (
            <Button variant="primary" onClick={() => navigate("/app/ascent")}>
              Back to Ascent<Icons.ArrowRight />
            </Button>
          )}
          <Button variant="ghost" onClick={onAgain}>Run it again</Button>
          <Button variant="ghost" onClick={() => navigate("/app")}>See the Record</Button>
        </div>
      </Line>
    </div>
  );
};

export default CompletionPage;
