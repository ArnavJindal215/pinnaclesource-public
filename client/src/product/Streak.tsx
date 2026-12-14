import React, { useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Cairn } from "./Tutorial";
import { CheckIn } from "./api";

const COPY: Record<CheckIn["event"], { title: (c: CheckIn) => string; body: (c: CheckIn) => string }> = {
  started: {
    title: () => "Day one",
    body: () => "Come back tomorrow for day two. If you miss a single day, a freeze covers it.",
  },
  continued: {
    title: (c) => `${c.current} days in a row`,
    body: () => "See you tomorrow.",
  },
  frozen: {
    title: () => "A freeze saved it",
    body: () => "You missed yesterday. Miss two days in a row and it starts over.",
  },
  reset: {
    title: () => "A fresh start",
    body: (c) => `Your ${c.previous ?? 0}-day streak ended. Day one starts now.`,
  },
  same_day: { title: () => "", body: () => "" },
};

export const StreakPopup: React.FC<{ check: CheckIn; onClose: () => void }> = ({ check, onClose }) => {
  const reduced = useReducedMotion();
  const copy = COPY[check.event];
  const week = check.current > 0 ? ((check.current - 1) % 7) + 1 : 0;

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  return (
    <motion.div className="pn-streak-scrim" onClick={onClose}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="pn-streak" data-event={check.event} role="dialog" aria-modal="true"
        aria-labelledby="pn-streak-t" onClick={(e) => e.stopPropagation()}
        initial={reduced ? false : { opacity: 0, y: 28, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduced ? undefined : { opacity: 0, y: 12, scale: 0.97 }}
        transition={{ type: "spring", stiffness: 320, damping: 26 }}>
        <div className="pn-streak-top">
          <div>
            <p className="pn-streak-n">{check.current}</p>
            <p className="pn-streak-k">day streak</p>
          </div>
          <span className="pn-streak-pinn" aria-hidden="true">
            <Cairn mood={check.event === "reset" ? "idle" : "cheer"} size={72} />
          </span>
        </div>
        <div className="pn-streak-days" aria-hidden="true">
          {Array.from({ length: 7 }, (_, i) => (
            <i key={i} data-on={i < week || undefined} style={{ ["--k" as string]: i } as React.CSSProperties}
               data-ice={(check.event === "frozen" && i === week - 2) || undefined} />
          ))}
        </div>
        <p className="pn-streak-t" id="pn-streak-t">{copy.title(check)}</p>
        <p className="pn-streak-b">{copy.body(check)}</p>
        <button type="button" className="pn-streak-go" onClick={onClose} autoFocus>Keep going</button>
      </motion.div>
    </motion.div>
  );
};
