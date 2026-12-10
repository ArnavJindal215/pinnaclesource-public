import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Button } from "../ui";
import { Cairn } from "../Tutorial";
import { Mission } from "../missions";
import { CodeVerdict } from "../types";
import { sfx } from "../sfx";

export interface Breach {
  id: string | null;
  qId: string;
  line: number;
  original: string;
  phase: "alert" | "contained" | "abandoned";
  fails: number;
  xp?: number;
  verdict?: CodeVerdict | null;
}

export const Overlay: React.FC<{ children: React.ReactNode }> = ({ children }) =>
  createPortal(<div className="pn pn-layer">{children}</div>, document.body);

export const BreachFlash: React.FC<{ on: boolean }> = ({ on }) => {
  useEffect(() => {
    if (!on) return;
    const id = window.setTimeout(() => {
      document.querySelector(".pn-ide")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 250);
    sfx.alarm();
    try { navigator.vibrate?.([120, 80, 120, 80, 220]); } catch {  }
    return () => window.clearTimeout(id);
  }, [on]);

  return (
    <Overlay><AnimatePresence>
      {on && (
        <motion.div key="flash" className="pn-breach-flash" aria-hidden="true"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.5 } }}>
          <div className="pn-breach-ticker">
            <span>RED ALERT · YOUR CODE WAS BROKEN · RED ALERT · YOUR CODE WAS BROKEN · </span>
            <span>RED ALERT · YOUR CODE WAS BROKEN · RED ALERT · YOUR CODE WAS BROKEN · </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence></Overlay>
  );
};

export const BreachCard: React.FC<{ breach: Breach; onGiveUp: () => void }> = ({ breach, onGiveUp }) => {
  const reduced = useReducedMotion();
  const alert = breach.phase === "alert";
  return (
    <motion.div className="pn-breach" data-phase={breach.phase} role={alert ? "alert" : "status"}
      initial={reduced ? false : { opacity: 0, y: -8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
      <div className="pn-breach-mark">
        <Cairn mood={alert ? "alarm" : breach.phase === "contained" ? "cheer" : "idle"} size={68} />
      </div>
      <div className="pn-breach-body">
        <p className="pn-mono pn-breach-k">
          {alert ? "Red alert · your code was sabotaged"
            : breach.phase === "contained" ? "Breach contained" : "Sabotage undone"}
        </p>
        <p className="pn-breach-t">
          {alert
            ? breach.id
              ? `Someone broke your working code. Something on line ${breach.line} (marked in red) changed. Fix it and submit for +25 XP.`
              : `Someone broke your working code. Something on line ${breach.line} (marked in red) changed. Fix it and run the tests.`
            : breach.phase === "contained"
            ? breach.xp ? `Nice catch. Your code works again. +${breach.xp} XP.` : "Nice catch. Your code works again, so carry on."
            : "Your code is back the way you wrote it. Carry on."}
        </p>
        {alert && (
          <button type="button" className="pn-breach-quit" onClick={onGiveUp}>
            Give up and restore my code
          </button>
        )}
      </div>
    </motion.div>
  );
};

const clock = (s: number) => (s >= 120 ? `${s / 60} min` : `${s}s`);

const useLeft = (m: Mission | null, onExpire: () => void) => {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!m || m.state !== "active" || m.kind === "streak") return;
    const tick = () => {
      const s = Math.max(0, Math.ceil(m.seconds - (Date.now() - m.startedAt) / 1000));
      setLeft(s);
      if (s <= 0) onExpire();
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m?.state, m?.startedAt, m?.kind]);
  return left;
};

export const MissionLayer: React.FC<{
  mission: Mission | null;
  onAccept: () => void; onDecline: () => void; onExpire: () => void; onDone: () => void;
}> = ({ mission: m, onAccept, onDecline, onExpire, onDone }) => {
  const reduced = useReducedMotion();
  const left = useLeft(m, onExpire);

  useEffect(() => { if (m?.state === "offer") sfx.buzzer(); }, [m?.state]);

  useEffect(() => {
    if (!m || (m.state !== "won" && m.state !== "lost") || m.xp === undefined) return;
    const id = window.setTimeout(onDone, 4200);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m?.state, m?.xp]);

  return (
    <Overlay><AnimatePresence>
      {m?.state === "offer" && (
        <motion.div key="offer" className="pn-hpm-scrim"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="pn-hpm" data-priority={m.priority} role="dialog" aria-modal="true" aria-labelledby="pn-hpm-code"
            initial={reduced ? false : { opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? undefined : { opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}>
            <div className="pn-hpm-bar" aria-hidden="true" />
            <div className="pn-hpm-head">
              <Cairn mood="point" size={72} />
              <div>
                <p className="pn-mono pn-hpm-k">
                  {m.priority === "high" ? "High priority · can't be skipped"
                    : m.priority === "medium" ? "Medium priority" : "Low priority"}
                </p>
                <h2 className="pn-hpm-code" id="pn-hpm-code">{m.code}</h2>
              </div>
            </div>
            <p className="pn-hpm-brief">{m.brief}</p>
            <p className="pn-mono pn-hpm-terms">
              {m.kind === "streak" ? `${m.need} in a row · first try`
                : m.kind === "clock" ? `next question · ${clock(m.seconds)}`
                : `next coding question · ${clock(m.seconds)}`}
            </p>
            <div className="pn-hpm-stakes">
              <span className="pn-hpm-win"><b>+{m.reward} XP</b> if you win</span>
              {m.penalty > 0
                ? <span className="pn-hpm-lose"><b>&minus;{m.penalty} XP</b> if you fail</span>
                : <span className="pn-hpm-safe">No XP lost if you fail</span>}
            </div>
            <div className="pn-hpm-acts">
              <Button variant="primary" onClick={onAccept}>Start mission</Button>
              {m.priority !== "high" && (
                <button type="button" className="pn-hpm-skip" onClick={onDecline}>Skip</button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}

      {m && m.state !== "offer" && (
        <motion.div key="hud" className="pn-hpm-hud" data-state={m.state} role="status"
          initial={reduced ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? undefined : { opacity: 0, y: 16 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
          <Cairn mood={m.state === "won" ? "cheer" : m.state === "lost" ? "idle" : m.state === "claiming" ? "cheer" : "point"} size={44} />
          <div className="pn-hpm-hud-in">
            <p className="pn-mono pn-hpm-hud-k">
              {m.state === "won" ? "Mission complete" : m.state === "lost" ? "Mission failed"
                : "Mission"} · {m.code}
            </p>
            <p className="pn-hpm-hud-t">
              {m.state === "won" ? (m.xp ? `+${m.xp} XP` : "Done")
                : m.state === "lost" ? (m.xp ? `\u2212${Math.abs(m.xp)} XP` : "No XP lost")
                : m.state === "claiming" ? "Checking\u2026"
                : m.kind === "streak" ? `${m.progress} of ${m.need} in a row`
                : m.kind === "code" ? "Pass the next coding question"
                : "Get the next one right"}
            </p>
          </div>
          {m.state === "active" && m.kind === "streak" && (
            <span className="pn-hpm-pips" aria-hidden="true">
              {Array.from({ length: m.need }, (_, i) => <i key={i} data-on={i < m.progress || undefined} />)}
            </span>
          )}
          {m.state === "active" && m.kind !== "streak" && (
            <span className="pn-hpm-clock" data-low={left <= 10 || undefined}>
              {left >= 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : left}
            </span>
          )}
        </motion.div>
      )}
    </AnimatePresence></Overlay>
  );
};
