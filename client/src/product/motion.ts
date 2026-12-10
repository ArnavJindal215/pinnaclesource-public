import type { Transition, Variants } from "framer-motion";

export const spring = {
  glide: { type: "spring", stiffness: 260, damping: 30, mass: 0.9 } as Transition,
  snap:  { type: "spring", stiffness: 480, damping: 38 } as Transition,
  pop:   { type: "spring", stiffness: 620, damping: 18, mass: 0.6 } as Transition,
  soft:  { type: "spring", stiffness: 150, damping: 24 } as Transition,
};

export const stagger = (gap = 0.055, delay = 0): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: gap, delayChildren: delay } },
});

export const rise: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: spring.glide },
};

export const popIn: Variants = {
  hidden: { opacity: 0, scale: 0.6 },
  show: { opacity: 1, scale: 1, transition: spring.pop },
};

export const page: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { ...spring.glide, staggerChildren: 0.06 } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.16, ease: [0.4, 0, 1, 1] } },
};

export const lift = {
  whileHover: { y: -2, transition: spring.snap },
  whileTap: { scale: 0.985, transition: spring.snap },
};
