import React, { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Button } from "./ui";
import { Cairn } from "./Tutorial";
import { sfx } from "./sfx";

const EVENT = "pinnacle:levelup";

export const levelUp = (level: number) =>
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { level } }));

const RAYS = Array.from({ length: 16 }, (_, i) => i);
const SPARKS = Array.from({ length: 22 }, (_, i) => i);

export const LevelUpLayer: React.FC = () => {
  const reduced = useReducedMotion();
  const [level, setLevel] = useState<number | null>(null);

  useEffect(() => {
    const on = (e: Event) => {
      const lv = (e as CustomEvent<{ level: number }>).detail?.level;
      if (!lv) return;
      setLevel(lv);
      sfx.levelUp();
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);

  useEffect(() => {
    if (level === null) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" || e.key === "Enter") setLevel(null); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [level]);

  return (
    <AnimatePresence>
      {level !== null && (
        <motion.div className="pn-lvup-scrim" onClick={() => setLevel(null)}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          {!reduced && (
            <motion.div className="pn-lvup-rays" aria-hidden="true"
              initial={{ scale: 0.4, rotate: 0, opacity: 0 }}
              animate={{ scale: 1, rotate: 40, opacity: 1 }}
              transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}>
              {RAYS.map((i) => <i key={i} style={{ transform: `rotate(${i * 22.5}deg)` }} />)}
            </motion.div>
          )}
          {!reduced && SPARKS.map((i) => {
            const a = (i / SPARKS.length) * Math.PI * 2;
            const r = 140 + (i % 4) * 40;
            return (
              <motion.span key={i} className="pn-lvup-spark" aria-hidden="true"
                initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                animate={{ x: Math.cos(a) * r, y: Math.sin(a) * r, opacity: 0, scale: 0.3 }}
                transition={{ duration: 1.1, delay: 0.15 + (i % 5) * 0.03, ease: "easeOut" }} />
            );
          })}
          <motion.div className="pn-lvup" role="dialog" aria-modal="true" aria-label={`Level ${level}`}
            onClick={(e) => e.stopPropagation()}
            initial={reduced ? false : { scale: 0.6, opacity: 0, y: 30 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={reduced ? undefined : { scale: 0.9, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 18 }}>
            <Cairn mood="cheer" size={96} />
            <p className="pn-lvup-k">Level up</p>
            <motion.p className="pn-lvup-n"
              initial={reduced ? false : { scale: 2.2, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.25, type: "spring", stiffness: 300, damping: 14 }}>
              {level}
            </motion.p>
            <p className="pn-lvup-t">You reached level {level}. Keep going.</p>
            <Button variant="primary" onClick={() => setLevel(null)}>Nice</Button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
