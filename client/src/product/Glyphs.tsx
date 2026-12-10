import React, { useEffect, useRef, useState } from "react";
import { motion, TargetAndTransition, useAnimationControls, useReducedMotion } from "framer-motion";

export type GlyphName = "record" | "ascent" | "expedition" | "boss" | "profile";

type Spec = TargetAndTransition;

const OUT = [0.16, 1, 0.3, 1] as const;

const DRAW: Spec = { pathLength: [0, 1], opacity: [0.3, 1], transition: { duration: 0.75, ease: OUT } };
const DRAWN: Spec = { pathLength: 1, opacity: 1 };

const FLAG_IN: Spec = { y: [4, 0], opacity: [0, 1],
  transition: { type: "spring", stiffness: 300, damping: 15, delay: 0.3 } };
const FLAG_LOOP: Spec = { scaleX: [1, 0.7, 1.08, 1],
  transition: { duration: 2.2, repeat: Infinity, repeatDelay: 1.4, ease: "easeInOut" } };
const FLAG_REST: Spec = { y: 0, opacity: 1, scaleX: 1 };

const CLIMB_IN: Spec = { x: [3.5, 8, 11.2, 15.3], y: [20, 15.4, 17.7, 11.4],
  transition: { duration: 0.9, ease: "easeInOut" } };
const CLIMB_LOOP: Spec = {
  x: [15.3, 20.5, 20.5, 3.5, 8, 11.2, 15.3],
  y: [11.4, 5, 5, 20, 15.4, 17.7, 11.4],
  opacity: [1, 1, 0, 0, 1, 1, 1],
  transition: { duration: 3.8, times: [0, 0.2, 0.26, 0.3, 0.52, 0.7, 1],
                repeat: Infinity, repeatDelay: 0.8, ease: "easeInOut" },
};
const CLIMB_REST: Spec = { x: 15.3, y: 11.4, opacity: 1 };

const NEEDLE_IN: Spec = { rotate: [-80, 0], transition: { type: "spring", stiffness: 160, damping: 6.5 } };
const NEEDLE_LOOP: Spec = { rotate: [0, 18, -11, 5, 0],
  transition: { duration: 3.4, repeat: Infinity, repeatDelay: 1.6, ease: "easeInOut" } };
const NEEDLE_REST: Spec = { rotate: 0 };

const HEX_LOOP: Spec = { rotate: [0, 0, 60],
  transition: { duration: 4.2, times: [0, 0.8, 1], repeat: Infinity, ease: "easeInOut" } };
const HEX_REST: Spec = { rotate: 0 };
const CORE_IN: Spec = { scale: [0, 1], transition: { type: "spring", stiffness: 520, damping: 13, delay: 0.25 } };
const CORE_LOOP: Spec = { scale: [1, 1.32, 1],
  transition: { duration: 1.5, repeat: Infinity, repeatDelay: 0.5, ease: "easeInOut" } };
const CORE_REST: Spec = { scale: 1 };

const HEAD_IN: Spec = { y: [-4, 0], opacity: [0, 1],
  transition: { type: "spring", stiffness: 420, damping: 13, delay: 0.2 } };
const HEAD_LOOP: Spec = { y: [0, -1, 0],
  transition: { duration: 2.2, repeat: Infinity, repeatDelay: 2.2, ease: "easeInOut" } };
const HEAD_REST: Spec = { y: 0, opacity: 1 };

const useSequence = (take: number, idle: boolean, arrive: Spec | null, loop: Spec | null, rest: Spec) => {
  const reduced = useReducedMotion();
  const controls = useAnimationControls();
  useEffect(() => {
    let alive = true;
    if (reduced) { controls.set(rest); return; }
    const run = async () => {
      if (take > 0 && arrive) await controls.start(arrive);
      if (alive) void controls.start(idle && loop ? loop : rest);
    };
    void run();
    return () => { alive = false; controls.stop(); };
  }, [take, idle, reduced, arrive, loop, rest, controls]);
  return controls;
};

const Line: React.FC<{ d: string; take: number }> = ({ d, take }) => {
  const controls = useSequence(take, false, DRAW, null, DRAWN);
  return <motion.path d={d} animate={controls} />;
};

const Moving: React.FC<{
  take: number; idle: boolean; arrive: Spec | null; loop: Spec | null; rest: Spec;
  origin?: [number, number];
  children: React.ReactNode;
}> = ({ take, idle, arrive, loop, rest, origin, children }) => {
  const controls = useSequence(take, idle, arrive, loop, rest);
  return (
    <motion.g animate={controls}
              style={origin ? { originX: origin[0], originY: origin[1] } : undefined}>
      {children}
    </motion.g>
  );
};

const Climber: React.FC<{ take: number; idle: boolean }> = ({ take, idle }) => {
  const controls = useSequence(take, idle, CLIMB_IN, CLIMB_LOOP, CLIMB_REST);
  return (
    <motion.circle r={1.9} cx={0} cy={0} fill="currentColor" stroke="none"
                   initial={{ x: 15.3, y: 11.4 }} animate={controls} />
  );
};

export const NavGlyph: React.FC<{
  name: GlyphName;
  active?: boolean;
  hot?: boolean;
  size?: number;
}> = ({ name, active = false, hot = false, size = 20 }) => {
  const [take, setTake] = useState(0);
  const was = useRef({ active: false, hot: false });
  useEffect(() => {
    const rise = (active && !was.current.active) || (hot && !was.current.hot);
    was.current = { active, hot };
    if (rise) setTake((n) => n + 1);
  }, [active, hot]);

  const idle = active;

  return (
    <svg className="pn-glyph" viewBox="0 0 24 24" width={size} height={size}
         fill="none" stroke="currentColor" strokeWidth={1.7}
         strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {name === "record" && (
        <>
          <Line d="M3 19.6l6-9.4 4 5.1 2.7-3.5 5.3 7.8z" take={take} />
          <path d="M9 10.2V4" />
          <Moving take={take} idle={idle} arrive={FLAG_IN} loop={FLAG_LOOP} rest={FLAG_REST} origin={[0, 0.5]}>
            <path d="M9 4.2h4.6l-1.4 1.8 1.4 1.8H9" />
          </Moving>
        </>
      )}

      {name === "ascent" && (
        <>
          <Line d="M3.5 20l4.5-4.6 3.2 2.3 4.1-6.3 5.2-6.4" take={take} />
          <Climber take={take} idle={idle} />
        </>
      )}

      {name === "expedition" && (
        <>
          <Line d="M12 3.3a8.7 8.7 0 1 1 0 17.4a8.7 8.7 0 1 1 0-17.4" take={take} />
          <Moving take={take} idle={idle} arrive={NEEDLE_IN} loop={NEEDLE_LOOP} rest={NEEDLE_REST}>
            <path d="M12 6.3l2.5 5.7h-5z" fill="currentColor" strokeWidth={1.1} />
            <path d="M12 17.7l2.5-5.7h-5z" strokeWidth={1.2} />
          </Moving>
        </>
      )}

      {name === "boss" && (
        <>
          <Moving take={take} idle={idle} arrive={null} loop={HEX_LOOP} rest={HEX_REST}>
            <Line d="M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4z" take={take} />
          </Moving>
          <Moving take={take} idle={idle} arrive={CORE_IN} loop={CORE_LOOP} rest={CORE_REST}>
            <circle cx="12" cy="12" r="2.7" fill={active ? "currentColor" : "none"} />
          </Moving>
        </>
      )}

      {name === "profile" && (
        <>
          <Moving take={take} idle={idle} arrive={HEAD_IN} loop={HEAD_LOOP} rest={HEAD_REST}>
            <circle cx="12" cy="8.3" r="3.4" />
          </Moving>
          <Line d="M4.8 20a7.2 7.2 0 0 1 14.4 0" take={take} />
        </>
      )}
    </svg>
  );
};
