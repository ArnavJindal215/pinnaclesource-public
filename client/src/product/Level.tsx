import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { LevelState } from "./types";

export const LevelChip: React.FC<{ level: LevelState | null | undefined }> = ({ level }) => {
  if (!level) return null;
  const pct = Math.round((level.into_level / level.level_span) * 100);
  const left = Math.max(0, level.level_span - level.into_level);
  return (
    <span className="pn-lvl-chip"
          title={`Level ${level.level} · ${level.total_xp.toLocaleString()} XP · ${left.toLocaleString()} to level ${level.level + 1}`}>
      <span className="pn-lvl-chip-key">LV</span>
      <span className="pn-lvl-chip-ring" style={{ ["--pct" as string]: `${pct}%` }}>
        <span className="pn-lvl-chip-n">{level.level}</span>
      </span>
    </span>
  );
};

export const LevelBar: React.FC<{
  level: LevelState | null | undefined;
  bare?: boolean;
}> = ({ level, bare }) => {
  const reduced = useReducedMotion();
  if (!level) return null;

  const pct = Math.min(100, Math.round((level.into_level / level.level_span) * 100));
  const left = Math.max(0, level.level_span - level.into_level);

  return (
    <div className="pn-lvl">
      {!bare && <p className="pn-mono pn-lvl-key">Level</p>}
      <div className="pn-lvl-head">
        <span className="pn-lvl-num">{level.level}</span>
        <div className="pn-grow">
          <div className="pn-lvl-track" role="progressbar"
               aria-valuenow={level.into_level} aria-valuemin={0} aria-valuemax={level.level_span}>
            <motion.span
              initial={reduced ? false : { scaleX: 0 }}
              animate={{ scaleX: pct / 100 }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} />
          </div>
          <p className="pn-lvl-note pn-mono">
            {level.total_xp.toLocaleString()} XP · {left.toLocaleString()} to level {level.level + 1}
          </p>
        </div>
      </div>
    </div>
  );
};
