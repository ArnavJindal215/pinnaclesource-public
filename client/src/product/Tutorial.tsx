import React, { useCallback, useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Icons } from "./ui";
import { quietLoading } from "./Loading";

import { Cairn } from "./Pinn";
export { Cairn };
export type { CairnMood, CairnOutfit } from "./Pinn";

interface Step {
  kicker: string; title: string; body: string;
  mood?: "idle" | "point" | "cheer";
  go?: string;
}

const STEPS: Step[] = [
  { kicker: "Hey there", mood: "cheer", go: "/app",
    title: "Hi, I'm Pinn.",
    body: "I mark the road up Olympus. The gods have gone quiet, and six monsters are climbing. Stick with me." },

  { kicker: "The Ascent", mood: "point", go: "/app/ascent",
    title: "This is where you learn.",
    body: "Every right answer takes you higher up the mountain. Get one wrong on your first try and you lose a life." },

  { kicker: "Trials", mood: "point", go: "/app/expeditions",
    title: "This is where you train.",
    body: "Each god has a temple with a timed trial inside. The questions change every time, and a good score grows your skills." },

  { kicker: "Tartarus", mood: "cheer", go: "/app/bosses",
    title: "And this is where you fight.",
    body: "Chimera, Medusa, all the way up to Hades. Hit them with right answers before they hit you back. Ready?" },
];



export const Tutorial: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [i, setI] = useState(0);
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const step = STEPS[i];
  const last = i === STEPS.length - 1;

  const finish = useCallback(() => {
    onClose();
    if (window.location.pathname !== "/app/ascent") navigate("/app/ascent");
  }, [onClose, navigate]);

  useEffect(() => {
    quietLoading(true);
    return () => quietLoading(false);
  }, []);

  useEffect(() => {
    const to = STEPS[i]?.go;
    if (to && to !== window.location.pathname) navigate(to);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      if (e.key === "ArrowRight" && !last) setI((n) => n + 1);
      if (e.key === "ArrowLeft" && i > 0) setI((n) => n - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [finish, last, i]);

  const [typed, setTyped] = useState(0);
  useEffect(() => {
    if (reduced) { setTyped(step.body.length); return; }
    setTyped(0);
    let n = 0;
    const id = window.setInterval(() => {
      n += 2;
      setTyped(Math.min(n, step.body.length));
      if (n >= step.body.length) window.clearInterval(id);
    }, 22);
    return () => window.clearInterval(id);
  }, [i, reduced, step.body.length]);

  return (
    <motion.div className="pn-tut-veil" role="dialog" aria-modal="true"
      aria-label="How Pinnacle works"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: 0.26 }}>
      <div className="pn-tut2">
        <motion.div className="pn-tut2-pinn" key={`p-${i}`}
          initial={reduced ? false : { y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 320, damping: 22 }}>
          <Cairn mood={step.mood} size={150} />
        </motion.div>

        <motion.div className="pn-tut2-bubble"
          initial={reduced ? false : { opacity: 0, x: 18, scale: 0.97 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 300, damping: 26 }}
          onClick={() => setTyped(step.body.length)}>
          <button className="pn-tut2-skip" onClick={(e) => { e.stopPropagation(); finish(); }}>Skip</button>

          <motion.div key={i}
            initial={reduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}>
            <p className="pn-mono pn-tut2-kicker">{step.kicker}</p>
            <h2 className="pn-tut2-title">{step.title}</h2>
            <p className="pn-tut2-line" aria-label={step.body}>
              <span aria-hidden="true">{step.body.slice(0, typed)}</span>
              <span aria-hidden="true" className="pn-tut2-rest">{step.body.slice(typed)}</span>
            </p>
          </motion.div>

          <div className="pn-tut2-foot">
            <div className="pn-tut2-steps" aria-hidden="true">
              {STEPS.map((_, n) => <i key={n} data-on={n <= i || undefined} />)}
            </div>
            <span className="pn-grow" />
            {i > 0 && (
              <button className="pn-btn pn-btn--ghost pn-btn--sm"
                      onClick={(e) => { e.stopPropagation(); setI(i - 1); }}>
                Back
              </button>
            )}
            <button className="pn-btn pn-btn--primary pn-btn--sm"
                    onClick={(e) => { e.stopPropagation(); if (last) finish(); else setI(i + 1); }}>
              {last ? "Let's go" : "Next"}<Icons.ArrowRight width={13} height={13} />
            </button>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};
