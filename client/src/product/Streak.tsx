import React, { useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Button } from "./ui";
import { Cairn } from "./Tutorial";
import { CheckIn } from "./api";

const COPY: Record<CheckIn["event"], { title: (c: CheckIn) => string; body: (c: CheckIn) => string }> = {
  started: {
    title: () => "Your streak starts today",
    body: () => "Come back tomorrow to make it 2 days. Miss one day and a streak freeze covers it. Miss two and it starts over.",
  },
  continued: {
    title: (c) => `${c.current} days in a row`,
    body: () => "Nice. Come back tomorrow to keep it going.",
  },
  frozen: {
    title: () => "Streak freeze used",
    body: (c) => `You missed yesterday, so a freeze saved your streak. It's now ${c.current} days. Miss two days in a row and it resets.`,
  },
  reset: {
    title: () => "Your streak reset",
    body: (c) => `You were away for more than a day, so your ${c.previous ?? 0}-day streak ended. Day 1 starts now.`,
  },
  same_day: { title: () => "", body: () => "" },
};

export const StreakPopup: React.FC<{ check: CheckIn; onClose: () => void }> = ({ check, onClose }) => {
  const reduced = useReducedMotion();
  const copy = COPY[check.event];
  const dots = Math.min(7, Math.max(1, check.current));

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
        initial={reduced ? false : { opacity: 0, y: 24, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduced ? undefined : { opacity: 0, y: 12, scale: 0.97 }}
        transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}>
        <Cairn mood={check.event === "reset" ? "idle" : "cheer"} size={84} />
        <p className="pn-streak-n">{check.current}</p>
        <p className="pn-streak-k">day streak</p>
        <div className="pn-streak-days" aria-hidden="true">
          {Array.from({ length: 7 }, (_, i) => (
            <i key={i} data-on={i < dots || undefined}
               data-ice={(check.event === "frozen" && i === dots - 2) || undefined} />
          ))}
        </div>
        <p className="pn-streak-t" id="pn-streak-t">{copy.title(check)}</p>
        <p className="pn-streak-b">{copy.body(check)}</p>
        <Button variant="primary" onClick={onClose}>Keep going</Button>
      </motion.div>
    </motion.div>
  );
};
