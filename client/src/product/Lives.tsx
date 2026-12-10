import React, { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Lives } from "./types";

export const LivesRow: React.FC<{ lives: Lives }> = ({ lives }) => (
  <span className="pn-lives" aria-label={`${lives.lives} of ${lives.max} lives`}>
    {Array.from({ length: lives.max }, (_, i) => (
      <span key={i} className="pn-life" data-on={i < lives.lives} />
    ))}
  </span>
);

const mmss = (s: number) =>
  `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;

export function useHeartClock(lives: Lives, onArrive?: () => void) {
  const [left, setLeft] = useState(lives.next_in ?? 0);

  useEffect(() => { setLeft(lives.next_in ?? 0); }, [lives.next_in, lives.lives]);

  useEffect(() => {
    if (!left || lives.lives >= lives.max) return;
    const id = window.setInterval(() => {
      setLeft((n) => {
        if (n <= 1) { window.clearInterval(id); onArrive?.(); return 0; }
        return n - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left > 0, lives.lives, lives.max]);

  return left;
}

export const LivesReadout: React.FC<{
  lives: Lives;
  onRefresh?: () => void;
}> = ({ lives, onRefresh }) => {
  const reduced = useReducedMotion();
  const left = useHeartClock(lives, onRefresh);
  const full = lives.lives >= lives.max;
  const empty = lives.lives <= 0;

  const note = useMemo(() => {
    if (full) return null;
    if (empty) return `Out of lives - Will recharge in ${mmss(left)}`;
    return `Next heart in ${mmss(left)}`;
  }, [full, empty, left]);

  return (
    <div className="pn-lives-card" data-low={lives.lives <= 2} data-empty={empty}>
      <div className="pn-lives-top">
        <span className="pn-lives-count">
          {lives.lives}<small>/{lives.max}</small>
        </span>
        <LivesRow lives={lives} />
      </div>

      {note && <p className="pn-lives-note">{note}</p>}

      {!full && (
        <div className="pn-lives-bar" aria-hidden="true">
          <motion.span
            initial={reduced ? false : { scaleX: 0 }}
            animate={{ scaleX: 1 - left / ((lives.regen_minutes ?? 10) * 60) }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          />
        </div>
      )}
    </div>
  );
};
