import React from "react";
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
