import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { FIGURE_OF } from "./arenas/orbitPaint";
import { FIGURES, FigureId } from "./arenas/figures";
import { OlympusGL, OlympusHandle } from "./arenas/OlympusGL";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { createPortal } from "react-dom";
import { Cairn, CairnMood } from "./Tutorial";
import { Figure } from "./Figure";
import { sfx } from "./sfx";

export type Element = "fire" | "ice" | "storm" | "stone" | "void" | "code";

export interface BossTheme {
  element: Element;
  name: string;
  epithet: string;
  tagline: string;
  colour: string; glow: string; bg: string;
  attack: string;
  line: string;
}

export const PLANET = "Olympus";

export const THEMES: Record<string, BossTheme> = {
  "py-foundations-boss": {
    element: "fire", name: "Chimera", epithet: "The Three-Headed Flame",
    tagline: "The fire-breathing beast. Its flames will scorch Olympus to glass.",
    colour: "#FF6B2C", glow: "#FFB15C", bg: "#1A0A05", attack: "Fire breath",
    line: "Everything burns. I only decide when.",
  },
  "py-collections-boss": {
    element: "ice", name: "Medusa", epithet: "The Gaze of Stone",
    tagline: "One look from her and you never move again. Olympus is next.",
    colour: "#5CC8FF", glow: "#B8ECFF", bg: "#04111A", attack: "Frozen gaze",
    line: "Look at me. Everyone does, in the end.",
  },
  "py-abstraction-boss": {
    element: "storm", name: "Cyclops", epithet: "Forger of Thunder",
    tagline: "The giant who forged the thunderbolt, now hurling it at Olympus.",
    colour: "#FFD23F", glow: "#FFF3B8", bg: "#141003", attack: "Thunderbolt",
    line: "I forged the thunder. One eye is all I need to aim it.",
  },
  "py-objects-boss": {
    element: "stone", name: "Typhon", epithet: "Father of All Monsters",
    tagline: "The father of monsters, hurling mountains at Olympus.",
    colour: "#FF3D5A", glow: "#FFAAB6", bg: "#170408", attack: "Falling mountain",
    line: "The gods ran from me once. They are running still.",
  },
  "py-systems-boss": {
    element: "void", name: "Kronos", epithet: "Devourer of Ages",
    tagline: "The Titan who devoured his own children, back to take Olympus.",
    colour: "#9A5CFF", glow: "#D9C2FF", bg: "#0B0614", attack: "Devour",
    line: "Time devours all things. I am its mouth.",
  },
  "py-craft-boss": {
    element: "code", name: "Hades", epithet: "Lord of the Dead",
    tagline: "Lord of the underworld, rising to drag Olympus down.",
    colour: "#3DFF8C", glow: "#B6FFD1", bg: "#03110A", attack: "Soul harvest",
    line: "Every soul comes to me. I have never once had to hurry.",
  },
};

const FALLBACK: Element[] = ["fire", "ice", "storm", "stone", "void", "code"];

export const themeFor = (slug: string, name?: string): BossTheme => {
  const t = THEMES[slug];
  if (t) return t;
  const el = FALLBACK[Math.abs([...slug].reduce((n, c) => n + c.charCodeAt(0), 0)) % FALLBACK.length];
  const base = Object.values(THEMES).find((x) => x.element === el)!;
  return { ...base, name: name ?? base.name };
};

export type Pose = "idle" | "attack" | "hit" | "down" | "shadow";

const FACES_RIGHT: FigureId[] = ["chimera", "cyclops"];
export const facesRight = (el: Element) => FACES_RIGHT.includes(FIGURE_OF[el]);

export const BossModel: React.FC<{ theme: BossTheme; pose?: Pose; size?: number }> = ({ theme, pose = "idle", size = 220 }) => {
  const id = FIGURE_OF[theme.element];
  const aspect = FIGURES[id].aspect;
  const h = Math.round(aspect > 1 ? size / aspect : size);
  return (
    <div className="pn-bport" data-pose={pose} aria-hidden="true"
         style={{ width: size, height: size, ["--ac" as string]: theme.colour, ["--ag" as string]: theme.glow } as React.CSSProperties}>
      <Figure id={id} look={{ tone: "accent", colour: theme.colour, glow: theme.glow }} pose={pose} height={h} />
    </div>
  );
};


export type Rule = "flare" | "freeze" | "chain" | "fall" | "pull" | "race";

export const RULE_OF: Record<Element, Rule> = {
  fire: "flare", ice: "freeze", storm: "chain", stone: "fall", void: "pull", code: "race",
};

export const RULES: Record<Rule, { name: string; short: string; plain: string }> = {
  flare: {
    name: "Fire breath",
    short: "Every question has its own short timer.",
    plain: "Every question has its own short timer: 20 seconds for a multiple-choice question, 30 seconds to put steps in order, and 90 seconds for a code fix. The timer starts when the question appears. If it runs out before you answer, the question counts as wrong and you lose 34 health.",
  },
  freeze: {
    name: "Frozen gaze",
    short: "A wrong first try freezes your next question.",
    plain: "Get a question wrong on your first try and the next one is frozen. You can't answer it for 15 seconds, and the fight clock keeps running.",
  },
  chain: {
    name: "Chain lightning",
    short: "First-try right answers in a row deal more and more damage.",
    plain: "Questions you get right on the first try in a row deal extra damage. The 2nd in a row deals 1.25×, the 3rd 1.5×, the 4th 1.75× and every one after that 2×. A wrong answer resets it to 1×.",
  },
  fall: {
    name: "Falling rocks",
    short: "Questions fall three at a time. Clear one to shatter all three.",
    plain: "Questions fall in waves of three. You see what kind each one is and how much damage it deals, then choose one to answer. Answer it right before the wave lands and all three shatter, dealing all their damage. Answer it wrong, or run out of time, and the whole wave lands: you lose 34 health. The wave lands 30 seconds after it appears if you haven't chosen; once you choose, you have 30 seconds for a multiple-choice question, 40 to put steps in order, or 100 for a code fix, counted from when the wave appeared.",
  },
  pull: {
    name: "Devoured time",
    short: "Every wrong first try takes 30 seconds off the clock.",
    plain: "Every question you get wrong on your first try removes 30 seconds from the fight's clock. It can remove at most half of the total time.",
  },
  race: {
    name: "The race",
    short: "Race it: get one coding problem passing before it does.",
    plain: "You and Hades solve the same coding problem at the same time. If your code passes before Hades finishes, you win.",
  },
};

export const FIGHT_RULES = (who: string) => [
  "Questions come one at a time, in order. You can't skip ahead or go back.",
  "You have 100 health. A wrong answer costs 34; a failed code submission costs 15. At 0 you lose.",
  `Every right answer damages ${who}. Take it to 0 and you win.`,
  "When the clock runs out, the fight ends.",
];

export const RuleName: React.FC<{ rule: Rule; up?: boolean }> = ({ rule, up }) => {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <span className="pn-rule" onMouseLeave={() => setOpen(false)}>
      <b>{RULES[rule].name}</b>
      <button type="button" className="pn-rule-q" aria-expanded={open} aria-describedby={open ? id : undefined}
        aria-label={`What ${RULES[rule].name} does`}
        onMouseEnter={() => setOpen(true)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
        onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}>?</button>
      <AnimatePresence>
        {open && (
          <motion.span key="pop" id={id} role="tooltip" className="pn-rule-pop" data-up={up || undefined}
            initial={{ opacity: 0, y: up ? 6 : -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
            {RULES[rule].plain}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
};

export type AttackFx = "beam" | "rain" | "ring" | "shards" | "vortex" | "bolt" | "glitch";
export interface Attack { name: string; fx: AttackFx }

export const ATTACKS: Record<Element, Attack[]> = {
  fire: [
    { name: "Fire Breath", fx: "beam" }, { name: "Ash Rain", fx: "rain" }, { name: "Inferno", fx: "ring" },
    { name: "Ember Spit", fx: "shards" }, { name: "Fire Whirl", fx: "vortex" }, { name: "Serpent Strike", fx: "bolt" },
  ],
  ice: [
    { name: "Stone Gaze", fx: "beam" }, { name: "Serpent Hail", fx: "rain" }, { name: "Petrify", fx: "ring" },
    { name: "Venom Shards", fx: "shards" }, { name: "Snake Coil", fx: "vortex" }, { name: "Death Stare", fx: "glitch" },
  ],
  storm: [
    { name: "Thunderbolt", fx: "bolt" }, { name: "Evil Eye", fx: "beam" }, { name: "Thunderclap", fx: "ring" },
    { name: "Lightning Rain", fx: "rain" }, { name: "Forge Sparks", fx: "shards" }, { name: "Storm Fist", fx: "vortex" },
  ],
  stone: [
    { name: "Mountain Fall", fx: "rain" }, { name: "Earthquake", fx: "ring" }, { name: "Boulder Barrage", fx: "shards" },
    { name: "Volcano Blast", fx: "beam" }, { name: "Fault Line", fx: "bolt" }, { name: "Dust Storm", fx: "vortex" },
  ],
  void: [
    { name: "Devour", fx: "vortex" }, { name: "Scythe Sweep", fx: "beam" }, { name: "Time Stop", fx: "ring" },
    { name: "Falling Ages", fx: "rain" }, { name: "Rift in Time", fx: "glitch" }, { name: "Titan's Wrath", fx: "shards" },
  ],
  code: [
    { name: "Death's Grip", fx: "glitch" }, { name: "River Styx", fx: "vortex" }, { name: "Rain of Souls", fx: "rain" },
    { name: "Bident Strike", fx: "beam" }, { name: "Cerberus Bite", fx: "shards" }, { name: "Black Lightning", fx: "bolt" },
  ],
};

export const SWORD: Attack[] = [
  { name: "Clean Cut", fx: "shards" }, { name: "Rising Slash", fx: "beam" }, { name: "Shield Bash", fx: "ring" },
];

const hex = (c: string) => {
  const h = c.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((x) => x + x).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].join(",");
};

export const ATTACK_MS = 1400;
export const IMPACT = 0.42;
const STOP = 0.055;

const sprites = new Map<string, HTMLCanvasElement>();
const blobSprite = (c: string) => {
  let s = sprites.get(c);
  if (!s) {
    s = document.createElement("canvas");
    s.width = s.height = 64;
    const x = s.getContext("2d")!;
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, `rgba(${c},1)`); g.addColorStop(0.22, `rgba(${c},0.55)`); g.addColorStop(0.55, `rgba(${c},0.14)`); g.addColorStop(1, `rgba(${c},0)`);
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    sprites.set(c, s);
  }
  return s;
};

const IMPACT_EVENT = "pn-impact";
const landedAt = (x: number, y: number) => window.dispatchEvent(new CustomEvent(IMPACT_EVENT, { detail: { x, y } }));

type Pt = { x: number; y: number };
type Mat = Element | "sword";
const c01 = (x: number) => Math.max(0, Math.min(1, x));
const outE = (x: number) => 1 - Math.pow(1 - c01(x), 3);
const inE = (x: number) => c01(x) * c01(x);
const rnd = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const WHITE = "255,255,255";
const HEAT = Array.from({ length: 12 }, (_, i) => {
  const F = [[255, 250, 232], [255, 214, 120], [255, 150, 52], [232, 72, 22], [110, 24, 10]];
  const x = (i / 11) * (F.length - 1), j = Math.min(F.length - 2, Math.floor(x)), f = x - j;
  return F[j].map((v, k) => Math.round(v + (F[j + 1][k] - v) * f)).join(",");
});

const drawAttack = (ctx: CanvasRenderingContext2D, W: number, H: number, fx: AttackFx, mat: Mat,
                    col: string, hot: string, O: Pt, T: Pt, p: number) => {
  ctx.clearRect(0, 0, W, H);
  const sword = mat === "sword";
  const S = Math.min(W, H);
  const fr = Math.floor(p * 60);
  const put = (x: number, y: number, a: number, size: number, c = col) => {
    if (a <= 0.02) return;
    glow(x, y, 3 + size * 0.32, c, Math.min(1, a) * 0.8);
  };
  const stroke = (pts: Pt[], w: number, c: string, a: number, blur: number) => {
    if (a <= 0.02 || w <= 0.1 || pts.length < 2) return;
    ctx.save();
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.lineWidth = w; ctx.strokeStyle = `rgba(${c},${Math.min(1, a).toFixed(3)})`;
    if (blur) { ctx.shadowBlur = blur; ctx.shadowColor = `rgba(${c},1)`; }
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke(); ctx.restore();
  };
  const lit = (pts: Pt[], w: number, a: number, blur = true) => {
    stroke(pts, w * 2.8, col, a * (blur ? 0.3 : 0.16), blur ? 30 : 0);
    stroke(pts, w, hot, a * 0.8, blur ? 10 : 0);
    stroke(pts, Math.max(1.2, w * 0.3), WHITE, a, 0);
  };
  const glow = (x: number, y: number, r: number, c: string, a: number) => {
    if (a <= 0.01 || r <= 0.5) return;
    ctx.globalAlpha = Math.min(1, a);
    ctx.drawImage(blobSprite(c), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  };
  const ellipse = (x: number, y: number, rx: number, ry: number, w: number, c: string, a: number, blur: number) => {
    if (a <= 0.02 || rx <= 1) return;
    ctx.save(); ctx.lineWidth = w; ctx.strokeStyle = `rgba(${c},${Math.min(1, a).toFixed(3)})`;
    if (blur) { ctx.shadowBlur = blur; ctx.shadowColor = `rgba(${c},1)`; }
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  };
  const over = (f: () => void) => { ctx.save(); ctx.globalCompositeOperation = "source-over"; f(); ctx.restore(); };

  const dx = T.x - O.x, dy = T.y - O.y, dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist, ny = dx / dist;
  const u = c01((p - 0.14) / (IMPACT - 0.14));
  const fade = p < 0.8 ? 1 : 1 - (p - 0.8) / 0.2;
  const v = c01((p - IMPACT) / (1 - IMPACT));

  const hush = Math.sin(Math.PI * c01(p / (IMPACT + 0.34))) * (sword ? 0.24 : 0.42);
  if (hush > 0.01) {
    const g = ctx.createRadialGradient(T.x, T.y, S * 0.1, T.x, T.y, Math.hypot(W, H) * 0.7);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, `rgba(0,0,0,${hush.toFixed(3)})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  ctx.globalCompositeOperation = "lighter";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";

  const flame = (x: number, y: number, r: number, k: number, a: number) => glow(x, y, r, HEAT[Math.round(c01(k) * 11)], a);
  const fireball = (x: number, y: number, ax: number, ay: number, r: number, a: number, i: number) => {
    for (let j = 7; j >= 1; j--) {
      const f = j / 8, wob = Math.sin(p * 46 + i * 1.7 + j) * r * 0.4 * f;
      flame(x - ax * r * j * 0.62 + ay * wob, y - ay * r * j * 0.62 - ax * wob, r * (1.8 - f), 0.2 + f * 0.75, a * (1 - f) * 0.9);
    }
    flame(x, y, r * 2.6, 0.45, a * 0.55); flame(x, y, r * 1.3, 0.1, a); glow(x, y, r * 0.6, WHITE, a);
  };
  const crystal = (x: number, y: number, ang: number, L: number, a: number) => {
    if (a <= 0.02 || L <= 1) return;
    const w = L * 0.2;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(L, 0); ctx.lineTo(0, -w); ctx.lineTo(-L * 0.42, 0); ctx.lineTo(0, w); ctx.closePath();
    const g = ctx.createLinearGradient(-L * 0.42, 0, L, 0);
    g.addColorStop(0, `rgba(${col},${(a * 0.12).toFixed(3)})`); g.addColorStop(0.55, `rgba(${hot},${(a * 0.5).toFixed(3)})`); g.addColorStop(1, `rgba(255,255,255,${Math.min(1, a).toFixed(3)})`);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = `rgba(255,255,255,${(a * 0.75).toFixed(3)})`; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(L, 0); ctx.lineTo(-L * 0.42, 0); ctx.strokeStyle = `rgba(255,255,255,${(a * 0.4).toFixed(3)})`; ctx.stroke();
    ctx.restore();
  };
  const zap = (A: Pt, B: Pt, jag: number, a: number, w: number, seed: number, blur = false) => {
    const L = Math.hypot(B.x - A.x, B.y - A.y) || 1, n = Math.max(3, Math.round(L / 16));
    const ux = (B.x - A.x) / L, uy = (B.y - A.y) / L, pts: Pt[] = [A];
    for (let k = 1; k < n; k++) {
      const q = k / n, j = (rnd(seed * 13 + k, fr) - 0.5) * jag * Math.sin(Math.PI * q) * 2;
      pts.push({ x: A.x + (B.x - A.x) * q - uy * j, y: A.y + (B.y - A.y) * q + ux * j });
    }
    pts.push(B);
    lit(pts, w, a, blur);
    return pts;
  };
  const rock = (x: number, y: number, r: number, rot: number, a: number, i: number) => {
    if (a <= 0.02 || r <= 1) return;
    over(() => {
      ctx.translate(x, y); ctx.rotate(rot);
      ctx.beginPath();
      for (let k = 0; k < 7; k++) {
        const q = (k / 7) * Math.PI * 2, rr = r * (0.7 + 0.4 * rnd(i, k + 20));
        if (k) ctx.lineTo(Math.cos(q) * rr, Math.sin(q) * rr); else ctx.moveTo(Math.cos(q) * rr, Math.sin(q) * rr);
      }
      ctx.closePath();
      ctx.fillStyle = `rgba(34,24,16,${Math.min(1, a).toFixed(3)})`; ctx.fill();
      ctx.lineWidth = Math.max(1, r * 0.1); ctx.strokeStyle = `rgba(${hot},${(a * 0.85).toFixed(3)})`; ctx.stroke();
      ctx.clip();
      const g = ctx.createLinearGradient(-r, -r, r, r);
      g.addColorStop(0, `rgba(${hot},${(a * 0.6).toFixed(3)})`); g.addColorStop(0.55, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.fillRect(-r, -r, r * 2, r * 2);
    });
  };
  const dust = (x: number, y: number, r: number, a: number) => over(() => glow(x, y, r, "112,90,68", a * 0.42));
  const orb = (x: number, y: number, r: number, a: number, blur = true) => {
    if (a <= 0.02 || r <= 0.5) return;
    glow(x, y, r * 3.2, col, a * 0.55);
    over(() => {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(4,0,10,${Math.min(1, a).toFixed(3)})`; ctx.fill();
      ctx.lineWidth = Math.max(1.5, r * 0.14); ctx.strokeStyle = `rgba(${hot},${Math.min(1, a).toFixed(3)})`;
      if (blur) { ctx.shadowBlur = r * 0.9; ctx.shadowColor = `rgba(${col},1)`; }
      ctx.stroke();
    });
  };
  const wisp = (x: number, y: number, ax: number, ay: number, r: number, a: number, i: number) => {
    for (let j = 8; j >= 1; j--) {
      const f = j / 9, wob = Math.sin(p * 30 + i * 2 + j * 0.8) * r * 0.7 * f;
      glow(x - ax * r * j * 0.75 + ay * wob, y - ay * r * j * 0.75 - ax * wob, r * (1.3 - f * 0.8), col, a * (1 - f) * 0.55);
    }
    glow(x, y, r * 2.2, col, a * 0.5); glow(x, y, r, hot, a); glow(x, y, r * 0.45, WHITE, a);
  };

  const piece = (x: number, y: number, ax: number, ay: number, s: number, a: number, i: number) => {
    if (a <= 0.02) return;
    if (mat === "fire") fireball(x, y, ax, ay, s * 0.55, a, i);
    else if (mat === "ice") { crystal(x, y, Math.atan2(ay, ax), s * 1.5, a); glow(x, y, s * 1.1, hot, a * 0.4); }
    else if (mat === "storm") {
      glow(x, y, s * 1.7, col, a * 0.5); glow(x, y, s * 0.7, hot, a); glow(x, y, s * 0.3, WHITE, a);
      for (let k = 0; k < 3; k++) {
        const q = rnd(i * 7 + k, fr) * Math.PI * 2;
        zap({ x, y }, { x: x + Math.cos(q) * s * 1.9, y: y + Math.sin(q) * s * 1.9 }, s * 0.5, a * 0.85, 1.4, i * 31 + k);
      }
    } else if (mat === "stone") { dust(x - ax * s, y - ay * s, s * 1.9, a * 0.8); rock(x, y, s * 0.72, p * 18 * (rnd(i, 8) - 0.5) + i, a, i); }
    else if (mat === "void") orb(x, y, s * 0.42, a, false);
    else if (mat === "code") wisp(x, y, ax, ay, s * 0.42, a, i);
    else { glow(x, y, s, hot, a * 0.6); glow(x, y, s * 0.35, WHITE, a); }
  };

  const stream = (at: (q: number) => Pt, len: number, a: number) => {
    const N = 40, P = Array.from({ length: N + 1 }, (_, k) => at((k / N) * len)), E = P[N];
    if (mat === "fire") {
      for (let k = 0; k <= N; k++) {
        const q = k / N, r = 16 + 62 * Math.sin(Math.PI * Math.min(1, q * 0.85 + 0.1)) * (0.5 + 0.5 * len);
        const w = Math.sin(p * 44 + k * 0.8) * r * 0.32, w2 = Math.sin(p * 61 + k * 1.3) * r * 0.5;
        flame(P[k].x + nx * w2, P[k].y + ny * w2, r * 1.5, 0.55 + 0.4 * q, a * 0.32);
        flame(P[k].x + nx * w, P[k].y + ny * w, r, 0.12 + 0.55 * q + 0.15 * rnd(k, fr), a * 0.55);
        flame(P[k].x, P[k].y, r * 0.42, 0.02 + 0.2 * q, a * 0.7);
      }
      for (let k = 0; k < 26; k++) {
        const q = rnd(k, 21) * len, at2 = at(q), off = (rnd(k, fr) - 0.5) * 140 * q;
        put(at2.x + nx * off, at2.y + ny * off - 30 * rnd(k, fr + 3), a * 0.9, 9 + 9 * rnd(k, 22), HEAT[1 + (k % 4)]);
      }
      lit(P, 7, a * 0.85, true);
    } else if (mat === "ice") {
      stroke(P, 52, col, a * 0.14, 0);
      stroke(P, 20, hot, a * 0.28, 0);
      lit(P, 6, a);
      for (let k = 0; k < 26; k++) {
        const q = rnd(k, 3) * len, at2 = at(q), age = c01((len - q) * 3);
        crystal(at2.x, at2.y, Math.atan2(ny, nx) + (k % 2 ? 0 : Math.PI) + (rnd(k, 4) - 0.5) * 1.1, (12 + 34 * rnd(k, 5)) * age, a * age);
      }
    } else if (mat === "storm") {
      for (let s2 = 0; s2 < 2; s2++) {
        const pts = P.map((q, k) => { const j = k === 0 || k === N ? 0 : (rnd(k + s2 * 50, fr) - 0.5) * 36; return { x: q.x + nx * j, y: q.y + ny * j }; });
        if (!s2) stroke(pts, 44, col, a * 0.16, 0);
        lit(pts, s2 ? 3 : 8, a * (s2 ? 0.7 : 1), !s2);
      }
    } else if (mat === "stone") {
      for (let k = 0; k <= N; k += 2) { const q = k / N; flame(P[k].x, P[k].y, 8 + 24 * q, 0.35 + 0.5 * q, a * 0.45); }
      for (let k = 0; k < 8; k++) {
        const q = (rnd(k, 6) + p * 1.8) % 1;
        if (q > len) continue;
        const at2 = at(q);
        rock(at2.x + nx * (rnd(k, 7) - 0.5) * 30, at2.y + ny * (rnd(k, 7) - 0.5) * 30, 6 + 9 * rnd(k, 7), p * 14 + k, a, k);
      }
    } else if (mat === "void") {
      stroke(P, 26, col, a * 0.3, 0);
      stroke(P, 10, hot, a * 0.85, 16);
      over(() => stroke(P, 6, "5,0,12", a, 0));
      for (let k = 0; k < 18; k++) { const q = rnd(k, 1) * len, at2 = at(q); put(at2.x + nx * (rnd(k, 2) - 0.5) * 60 * (1 - u), at2.y + ny * (rnd(k, 2) - 0.5) * 60 * (1 - u), a * 0.8, 14, hot); }
    } else if (mat === "code") {
      stroke(P, 48, col, a * 0.14, 0);
      for (const side of [-1, 1]) lit(P.map((q, k) => { const o = side * 16 * (1 - (k / N) * 0.8); return { x: q.x + nx * o, y: q.y + ny * o }; }), 5, a, side < 0);
      for (let k = 0; k < 28; k++) {
        const q = (rnd(k, 1) + p * 2.2) % 1;
        if (q > len) continue;
        const at2 = at(q), o = (rnd(k, 2) - 0.5) * 34;
        put(at2.x + nx * o, at2.y + ny * o, a * 0.85, 12 + 6 * rnd(k, 3));
      }
    }
    glow(E.x, E.y, 64 * a, hot, 0.75 * a);
  };

  const splash = (x: number, y: number, s: number, i: number) => {
    if (s >= 1) return;
    const a = (1 - s) * fade, r = 6 + 34 * outE(s);
    ellipse(x, y, r, r * 0.32, 1.5, col, a * 0.8, 0);
    if (mat === "fire") flame(x, y - r * 0.3, 10 + r * 0.8, 0.2 + s * 0.6, a * 0.7);
    else if (mat === "ice") for (let k = 0; k < 3; k++) crystal(x + (k - 1) * r * 0.35, y - 2, -Math.PI / 2 + (k - 1) * 0.55, (6 + 16 * outE(s * 2)) * (k === 1 ? 1.3 : 1), a);
    else if (mat === "stone") { dust(x, y - r * 0.2, 14 + r, a); rock(x + (rnd(i, 3) - 0.5) * r, y - 30 * Math.sin(Math.PI * s), 4, s * 9, a, i + 50); }
    else if (mat === "storm") zap({ x, y: y - 40 }, { x, y }, 10, a, 1.5, i);
    else glow(x, y, r, hot, a * 0.5);
  };

  if (p < 0.24) {
    const g = c01(p / 0.2);
    if (sword) {
      const a = Math.sin(Math.PI * c01(p / 0.18));
      stroke([{ x: O.x - 34 * a, y: O.y }, { x: O.x + 34 * a, y: O.y }], 2, hot, a, 10);
      stroke([{ x: O.x, y: O.y - 34 * a }, { x: O.x, y: O.y + 34 * a }], 2, hot, a, 10);
      glow(O.x, O.y, 56 * a, hot, 0.7 * a);
    } else {
      for (let i = 0; i < 40; i++) {
        const ang = rnd(i, 1) * Math.PI * 2 + p * 6;
        const r = (1 - outE(g)) * (90 + 90 * rnd(i, 2)) + 6, a = Math.sin(Math.PI * g) * 0.9;
        const x = O.x + Math.cos(ang) * r, y = O.y + Math.sin(ang) * r;
        if (mat === "fire") flame(x, y, 6 + 6 * rnd(i, 3), 0.3 + 0.5 * (1 - g), a * 0.6);
        else if (mat === "void") put(x, y, a, 14, hot);
        else if (mat === "stone" && i % 4 === 0) rock(x, y, 3 + 3 * rnd(i, 3), p * 10, a, i);
        put(x, y, a * 0.8, 12 + 8 * rnd(i, 3));
      }
      if (mat === "void") orb(O.x, O.y, 6 + 26 * g, 0.9 * (1 - c01((p - 0.2) / 0.04)));
      else glow(O.x, O.y, 30 + 70 * g, hot, 0.6 * g * (1 - c01((p - 0.2) / 0.04)));
    }
  }

  if (sword) {
    const cut = (t0: number, theta: number, L: number, bend: number, w: number) => {
      const q = c01((p - t0) / 0.1);
      const after = 1 - c01((p - t0 - 0.1) / 0.24);
      if (q <= 0 || after <= 0) return;
      const R = L * bend, span = L / R;
      const cx = T.x - Math.sin(theta) * R, cy = T.y + Math.cos(theta) * R;
      const phi = Math.atan2(T.y - cy, T.x - cx);
      const end = (s: number) => ({ x: cx + Math.cos(phi + s) * R, y: cy + Math.sin(phi + s) * R });
      const back = (end(-span).x - T.x) * Math.cos(theta) + (end(-span).y - T.y) * Math.sin(theta) < 0;
      const a0 = back ? -span : span, a1 = -a0;
      const n = 22, head = outE(q), pts: Pt[] = [];
      for (let k = 0; k <= n; k++) pts.push(end(a0 + (a1 - a0) * (k / n) * head));
      for (let k = 1; k < pts.length; k++) {
        const t = k / (pts.length - 1);
        lit([pts[k - 1], pts[k]], w * (0.15 + 0.85 * t) * (0.55 + 0.45 * after), after * (0.35 + 0.65 * t));
      }
      for (let k = 0; k < 12; k++) {
        const s = a0 + (a1 - a0) * rnd(k, t0 * 100) * head, off = (p - t0) * 220 * rnd(k, 3);
        put(cx + Math.cos(phi + s) * (R + off), cy + Math.sin(phi + s) * (R + off), after * 0.9, 11 + 7 * rnd(k, 4), hot);
      }
    };
    const L = Math.min(160, S * 0.18);
    if (fx === "shards") {
      cut(0.2, 0.62, L, 2.4, 10);
      cut(0.3, Math.PI - 0.62, L, 2.4, 10);
    } else if (fx === "beam") {
      cut(0.24, -0.95, L * 1.4, 1.6, 13);
    } else {
      const q = c01((p - 0.26) / 0.16), a = 1 - c01((p - IMPACT) / 0.3);
      if (q > 0 && a > 0) {
        for (let k = 0; k < 12; k++) {
          const ang = (k / 12) * Math.PI * 2 + 0.13, r0 = 18 + 40 * outE(q), r1 = r0 + S * 0.09 * outE(q) * (0.6 + 0.4 * rnd(k, 5));
          lit([{ x: T.x + Math.cos(ang) * r0, y: T.y + Math.sin(ang) * r0 }, { x: T.x + Math.cos(ang) * r1, y: T.y + Math.sin(ang) * r1 }], 3, a, false);
        }
        const r = 26 + S * 0.11 * outE(q), hexPts: Pt[] = [];
        for (let k = 0; k <= 6; k++) hexPts.push({ x: T.x + Math.cos((k / 6) * Math.PI * 2 + Math.PI / 6) * r, y: T.y + Math.sin((k / 6) * Math.PI * 2 + Math.PI / 6) * r });
        lit(hexPts, 4, a);
      }
    }
  } else if (fx === "beam") {
    const len = outE(u), hold = 1 - c01((p - 0.62) / 0.14);
    if (u > 0 && hold > 0) {
      const C = { x: (O.x + T.x) / 2, y: Math.min(O.y, T.y) - Math.min(dist * 0.24, H * 0.24) };
      const bez = (q: number) => ({ x: (1 - q) * (1 - q) * O.x + 2 * q * (1 - q) * C.x + q * q * T.x, y: (1 - q) * (1 - q) * O.y + 2 * q * (1 - q) * C.y + q * q * T.y });
      stream(bez, len, hold);
    }
  } else if (fx === "rain") {
    const slant = (O.x > T.x ? 1 : -1) * H * 0.26;
    const N = mat === "stone" ? 12 : mat === "fire" ? 18 : mat === "storm" ? 9 : 26;
    for (let i = 0; i < N; i++) {
      const land = 0.24 + rnd(i, 1) * (IMPACT - 0.2);
      const q = (p - (land - 0.16)) / 0.16;
      if (q < 0) continue;
      const tx = T.x + (rnd(i, 2) - 0.5) * Math.min(W * 0.5, 520), ty = T.y + (rnd(i, 3) - 0.3) * 50;
      const sx = tx + slant, sy = -40, L = Math.hypot(tx - sx, ty - sy) || 1;
      if (q <= 1) {
        const k = inE(q), x = sx + (tx - sx) * k, y = sy + (ty - sy) * k;
        if (mat === "storm") { if (q > 0.7) zap({ x: sx + (tx - sx) * 0.2, y: -10 }, { x: tx, y: ty }, 40, fade, 3, i); }
        else piece(x, y, (tx - sx) / L, (ty - sy) / L, (mat === "stone" ? 22 : 15) + 12 * rnd(i, 4), fade, i);
      } else splash(tx, ty, c01((q - 1) * 2.5), i);
    }
  } else if (fx === "ring") {
    for (let k = 0; k < 3; k++) {
      const q = c01((p - 0.12 - k * 0.07) / 0.5);
      if (q <= 0 || q >= 1) continue;
      const r = outE(q) * dist * 1.35, a = (1 - q) * fade, cy = O.y + 30;
      ellipse(O.x, cy, r, r * 0.32, 8 * (1 - q) + 1, col, a * 0.6, 0);
      ellipse(O.x, cy, r, r * 0.32, 1.5, WHITE, a * 0.8, 0);
      const n = Math.min(mat === "stone" || mat === "ice" ? 30 : 56, Math.max(12, Math.floor(r / 16)));
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + k, x = O.x + Math.cos(ang) * r, y = cy + Math.sin(ang) * r * 0.32, j = i + k * 97;
        if (mat === "fire") { flame(x, y - 8, 12 + 12 * rnd(j, 5), 0.2 + 0.6 * q, a * 0.6); flame(x, y - 26 * (1 - q) * rnd(j, 6), 7, 0.4, a * 0.4); }
        else if (mat === "ice") crystal(x, y, -Math.PI / 2 + (rnd(j, 5) - 0.5) * 0.7, (10 + 26 * rnd(j, 6)) * (1 - q * 0.6), a);
        else if (mat === "storm") { if (i % 3 === 0) zap({ x, y }, { x: x + (rnd(j, 7) - 0.5) * 30, y: y - 18 - 26 * rnd(j, 8) }, 8, a, 1.2, j); else glow(x, y, 8, hot, a * 0.5); }
        else if (mat === "stone") { if (i % 2) rock(x, y - 24 * Math.sin(Math.PI * q) * rnd(j, 5), 4 + 6 * rnd(j, 6), q * 8 + i, a, j); else dust(x, y, 18, a); }
        else if (mat === "void") {
          const ix = Math.cos(ang), iy = Math.sin(ang) * 0.32;
          stroke([{ x: x - ix * 8, y: y - iy * 8 }, { x: x + ix * 8, y: y + iy * 8 }], i % 5 ? 1.2 : 2.6, hot, a, 0);
          if (i % 5 === 0) put(x + ix * 22, y + iy * 22, a * 0.9, 12, hot);
        } else { put(x, y - 10 * q, a, 13); glow(x, y, 9, hot, a * 0.4); }
      }
    }
    if (p < 0.3) glow(O.x, O.y, 150 * outE(p / 0.3), hot, 0.5 * (1 - p / 0.3));
  } else if (fx === "shards") {
    const N = mat === "code" ? 3 : mat === "stone" ? 9 : 13;
    for (let i = 0; i < N; i++) {
      const t0 = 0.12 + rnd(i, 1) * 0.12, t1 = IMPACT - 0.02 + rnd(i, 6) * 0.06;
      const q = (p - t0) / (t1 - t0);
      if (q <= 0 || q > 1) continue;
      const bend = (mat === "code" ? (i - 1) * 0.5 : rnd(i, 2) - 0.5) * dist * 0.7;
      const C = { x: (O.x + T.x) / 2 + nx * bend, y: (O.y + T.y) / 2 + ny * bend - dist * (0.15 + 0.2 * rnd(i, 3)) };
      const end = { x: T.x + (rnd(i, 4) - 0.5) * 60, y: T.y + (rnd(i, 5) - 0.5) * 50 };
      const at = (s: number) => { const w = c01(s), a = (1 - w) * (1 - w), b = 2 * w * (1 - w), c = w * w; return { x: a * O.x + b * C.x + c * end.x, y: a * O.y + b * C.y + c * end.y }; };
      const s = inE(q) * 0.6 + q * 0.4, h = at(s), b = at(s - 0.03);
      const L = Math.hypot(h.x - b.x, h.y - b.y) || 1;
      if (mat === "ice" || mat === "void" || mat === "storm") stroke(Array.from({ length: 6 }, (_, j) => at(s - j * 0.04)), 2.5, col, 0.4, 0);
      piece(h.x, h.y, (h.x - b.x) / L, (h.y - b.y) / L, mat === "code" ? 40 : mat === "stone" ? 26 : 22, 1, i);
    }
  } else if (fx === "vortex") {
    const R0 = S * 0.36, k = inE(c01((p - 0.06) / (IMPACT - 0.06)));
    if (p < IMPACT + 0.02) {
      const a0 = c01(p / 0.12);
      if (mat === "fire" || mat === "stone") {
        const n = mat === "fire" ? 64 : 44;
        for (let i = 0; i < n; i++) {
          const f = i / n, ang = f * 19 + p * 22 * (1 + k), rad = (0.16 + 0.84 * f) * R0 * 0.42 * (1 - k * 0.5);
          const x = T.x + Math.cos(ang) * rad, y = T.y + 24 - f * S * 0.46 * (1 - k * 0.25) + Math.sin(ang) * rad * 0.22;
          if (mat === "fire") flame(x, y, 10 + 22 * (1 - f * 0.5), 0.1 + 0.8 * f, a0 * 0.55);
          else { dust(x, y, 22 + 18 * f, a0); if (i % 4 === 0) rock(x, y, 4 + 5 * rnd(i, 3), p * 12 + i, a0, i); }
        }
      } else {
        const n = mat === "void" ? 110 : 84;
        for (let i = 0; i < n; i++) {
          const f = i / n, arm = i % 3;
          const r = R0 * (1 - k * 0.94) * (0.18 + 0.82 * f);
          const ang = arm * ((Math.PI * 2) / 3) + f * 5.5 + p * 16 * (1 + k);
          const x = T.x + Math.cos(ang) * r, y = T.y + Math.sin(ang) * r * 0.62, a = (0.25 + 0.75 * (1 - f)) * a0;
          if (mat === "ice") { if (i % 2 === 0) crystal(x, y, ang + Math.PI / 2, 8 + 14 * (1 - f), a); }
          else if (mat === "storm") { glow(x, y, 7, hot, a * 0.6); if (i % 9 === 0) zap({ x, y }, T, 18, a * 0.6, 1.2, i); }
          else if (mat === "code") { glow(x, y, 10, col, a * 0.35); put(x, y, a, 11 + 9 * (1 - f)); }
          else put(x, y, a, 11 + 10 * (1 - f), i % 3 ? hot : col);
        }
        if (mat === "void") {
          ellipse(T.x, T.y, R0 * 0.5 * (1 - k * 0.6), R0 * 0.16 * (1 - k * 0.6), 3, hot, 0.7 * a0, 0);
          orb(T.x, T.y, 10 + 46 * k, a0);
        } else glow(T.x, T.y, R0 * 0.5 * (1 - k * 0.6), col, 0.25 + 0.4 * k);
      }
    }
  } else if (fx === "bolt") {
    if (mat === "stone") {
      const gy = Math.max(O.y, T.y) + 36, n = 26, head = outE(u);
      const pts: Pt[] = [];
      for (let s = 0; s <= n; s++) {
        const q = (s / n) * head;
        pts.push({ x: O.x + (T.x - O.x) * q, y: gy + (rnd(s, 3) - 0.5) * 16 * (s ? 1 : 0) });
      }
      if (pts.length > 1) { lit(pts, 4, fade, true); for (let s = 0; s < pts.length; s += 3) { const q = c01((head - s / n) * 4); rock(pts[s].x, pts[s].y - 18 * q, 4 + 8 * q * rnd(s, 5), s, fade * q, s); dust(pts[s].x, pts[s].y, 20, fade * q); } }
    } else {
      [0.2, 0.31, IMPACT].forEach((f, si, all) => {
        const last = si === all.length - 1, q = (p - f) / (last ? 0.16 : 0.06);
        if (q < 0 || q > 1) return;
        const a = (1 - q) * (last ? 1 : 0.75), sk = si * 13 + 1, n = 18;
        const top = { x: T.x + (rnd(sk, 1) - 0.5) * 260, y: -20 };
        if (mat === "fire") {
          for (let k = 0; k <= 26; k++) {
            const w = k / 26, x = top.x + (T.x - top.x) * w + Math.sin(p * 50 + k) * 9, y = top.y + (T.y - top.y) * w;
            flame(x, y, 14 + 26 * w, 0.08 + 0.5 * w * rnd(k, fr), a * 0.55);
          }
        } else {
          const pts: Pt[] = [];
          for (let s = 0; s <= n; s++) {
            const w = s / n, j = s === 0 || s === n ? 0 : (rnd(sk, s + 2) - 0.5) * 70 * (1 - w * 0.4);
            pts.push({ x: top.x + (T.x - top.x) * w + j, y: top.y + (T.y - top.y) * w });
          }
          if (mat === "code") {
            stroke(pts, 16, col, a * 0.5, 26); stroke(pts, 7, hot, a * 0.8, 0);
            over(() => stroke(pts, 4, "0,0,0", a, 0));
          } else lit(pts, 5, a);
          for (let b = 0; b < 3; b++) {
            const from = pts[3 + Math.floor(rnd(sk, 40 + b) * (n - 6))], dir = rnd(sk, 50 + b) > 0.5 ? 1 : -1;
            const br: Pt[] = [from];
            for (let s = 1; s <= 5; s++) br.push({ x: from.x + dir * s * (14 + 10 * rnd(sk, 60 + b * 7 + s)), y: from.y + s * 22 });
            lit(br, 2, a * 0.7, false);
          }
        }
        ctx.fillStyle = `rgba(${hot},${(0.12 * a).toFixed(3)})`; ctx.fillRect(0, 0, W, H);
      });
    }
  } else if (fx === "glitch") {
    for (let r = 0; r < 3; r++) {
      const q = c01((p - r * 0.08) / IMPACT), rad = (1 - outE(q)) * S * 0.45 + 18;
      if (mat === "void") orb(T.x, T.y, 8 + 20 * q, q * 0.6, false);
      ellipse(T.x, T.y, rad, rad * 0.62, 2, mat === "ice" ? WHITE : col, (1 - q) * 0.8, 0);
    }
  }

  if (p >= IMPACT) {
    const fl = c01(v / 0.22);
    glow(T.x, T.y, 70 + S * 0.32 * outE(fl), hot, (1 - fl) * 0.95);
    glow(T.x, T.y, 40 + 70 * outE(fl), WHITE, (1 - fl));
    const rw = 24 + S * 0.34 * outE(v);
    ellipse(T.x, T.y + 10, rw, rw * 0.42, 7 * (1 - v) + 1, col, (1 - v) * 0.8, 20);

    const a = (1 - v) * fade;
    if (mat === "fire") {
      for (let i = 0; i < 6; i++) dust(T.x + (rnd(i, 30) - 0.5) * 90 * v, T.y - 40 - 120 * v * (0.5 + rnd(i, 31)), 30 + 70 * v, c01(v * 3) * (1 - v) * 0.9);
      for (let i = 0; i < 16; i++) {
        const ang = rnd(i, 32) * Math.PI * 2, d = S * 0.17 * outE(v) * (0.35 + 0.65 * rnd(i, 33));
        flame(T.x + Math.cos(ang) * d, T.y + Math.sin(ang) * d * 0.7 - 50 * v, 20 + 56 * outE(v) * rnd(i, 34), 0.05 + 0.9 * v, a * 0.75);
      }
      for (let i = 0; i < 22; i++) { const x = T.x + (rnd(i, 35) - 0.5) * S * 0.5 * v, y = T.y - S * 0.35 * v * rnd(i, 36) + 60 * v * v; put(x, y, a, 9 + 8 * rnd(i, 37), HEAT[2]); }
    } else if (mat === "ice") {
      const grow = outE(c01(v * 4)), keep = 1 - c01((v - 0.5) / 0.4);
      for (let i = 0; i < 11; i++) {
        const ang = -Math.PI + ((i + 0.5) / 11) * Math.PI + (rnd(i, 40) - 0.5) * 0.25;
        crystal(T.x + Math.cos(ang) * 14, T.y + 30, ang, (34 + S * 0.17 * rnd(i, 41)) * grow, keep * fade);
      }
      if (v > 0.5) for (let i = 0; i < 18; i++) {
        const w = c01((v - 0.5) / 0.5), ang = rnd(i, 42) * Math.PI * 2;
        crystal(T.x + Math.cos(ang) * S * 0.25 * w, T.y + Math.sin(ang) * S * 0.2 * w + 120 * w * w, ang + w * 6, 8 + 8 * rnd(i, 43), (1 - w) * fade);
      }
      ellipse(T.x, T.y + 30, 40 + S * 0.16 * grow, (40 + S * 0.16 * grow) * 0.3, 2, WHITE, keep * 0.7 * fade, 0);
    } else if (mat === "storm") {
      const reach = S * 0.24 * outE(c01(v * 3));
      for (let i = 0; i < 7; i++) {
        const ang = (i / 7) * Math.PI * 2 + rnd(i, 50);
        zap(T, { x: T.x + Math.cos(ang) * reach * (0.6 + 0.4 * rnd(i, 51)), y: T.y + Math.sin(ang) * reach * 0.7 }, 26, a, 2.2, i + 90, i < 2);
      }
    } else if (mat === "stone") {
      for (let i = 0; i < 7; i++) dust(T.x + (rnd(i, 60) - 0.5) * S * 0.4 * outE(v), T.y + 30 - 30 * v * rnd(i, 61), 40 + 80 * outE(v), (1 - v) * 0.95);
      for (let i = 0; i < 14; i++) {
        const ang = -Math.PI * rnd(i, 62), sp = S * (0.25 + 0.35 * rnd(i, 63));
        const x = T.x + Math.cos(ang) * sp * v, y = Math.min(T.y + 60, T.y + Math.sin(ang) * sp * v + S * 0.9 * v * v);
        rock(x, y, 4 + 9 * rnd(i, 64), v * 12 * (rnd(i, 65) - 0.5) + i, a, i + 70);
      }
    } else if (mat === "void") {
      if (v < 0.22) { const q = v / 0.22; ellipse(T.x, T.y, S * 0.3 * (1 - q), S * 0.3 * (1 - q) * 0.62, 3, hot, 0.9, 12); }
      const pop = Math.sin(Math.PI * c01((v - 0.1) / 0.4));
      orb(T.x, T.y, 10 + 54 * pop, pop * fade);
      if (v > 0.22) { const q = c01((v - 0.22) / 0.6); ellipse(T.x, T.y, S * 0.5 * outE(q), S * 0.5 * outE(q) * 0.62, 10 * (1 - q) + 1, col, (1 - q) * 0.9, 24); }
      for (let i = 0; i < 26; i++) { const ang = rnd(i, 80) * Math.PI * 2 + v * 4, d = S * 0.3 * (1 - outE(c01(v * 2))) * rnd(i, 81); put(T.x + Math.cos(ang) * d, T.y + Math.sin(ang) * d * 0.62, a, 16, hot); }
    } else if (mat === "code") {
      for (let i = 0; i < 7; i++) {
        const q = c01((v - i * 0.04) / 0.75), w = inE(q);
        if (q <= 0 || q >= 1) continue;
        const C = { x: (T.x + O.x) / 2 + (rnd(i, 90) - 0.5) * 240, y: Math.min(T.y, O.y) - S * (0.2 + 0.2 * rnd(i, 91)) };
        const at = (s: number) => ({ x: (1 - s) * (1 - s) * T.x + 2 * s * (1 - s) * C.x + s * s * O.x, y: (1 - s) * (1 - s) * T.y + 2 * s * (1 - s) * C.y + s * s * O.y });
        const h = at(w), b = at(Math.max(0, w - 0.03)), L = Math.hypot(h.x - b.x, h.y - b.y) || 1;
        wisp(h.x, h.y, (h.x - b.x) / L, (h.y - b.y) / L, 9, (1 - q) * fade, i);
      }
    } else {
      const st = Math.sin(Math.PI * c01(v / 0.5));
      if (st > 0.02) {
        const L1 = S * 0.36 * st, L2 = S * 0.2 * st, d = S * 0.08 * st;
        lit([{ x: T.x - L1, y: T.y }, { x: T.x + L1, y: T.y }], 3, st);
        lit([{ x: T.x, y: T.y - L2 }, { x: T.x, y: T.y + L2 }], 3, st, false);
        lit([{ x: T.x - d, y: T.y - d }, { x: T.x + d, y: T.y + d }], 2, st * 0.7, false);
        lit([{ x: T.x - d, y: T.y + d }, { x: T.x + d, y: T.y - d }], 2, st * 0.7, false);
      }
    }
    for (let i = 0; i < 24; i++) {
      const ang = rnd(i, 11) * Math.PI * 2, d = (0.5 + rnd(i, 12)) * S * 0.28 * outE(v), g = 140 * v * v;
      const hx = T.x + Math.cos(ang) * d, hy = T.y + Math.sin(ang) * d * 0.8 + g;
      stroke([{ x: T.x + Math.cos(ang) * d * 0.78, y: T.y + Math.sin(ang) * d * 0.62 + g * 0.8 }, { x: hx, y: hy }], 2, col, a * 0.7, 0);
      put(hx, hy, a, 11 + 9 * rnd(i, 13), hot);
    }
  }
  ctx.globalCompositeOperation = "source-over";
};

export interface Strike { id: number; by: "boss" | "you"; attack: Attack; damage: number; ko?: "you" | "boss" }

const fighterAt = (who: "you" | "boss"): Pt => {
  const W = window.innerWidth, H = window.innerHeight;
  const r = document.querySelector<HTMLElement>(`[data-fighter="${who}"]`)?.getBoundingClientRect();
  if (r && r.width) return { x: r.left + r.width / 2, y: r.top + r.height * 0.42 };
  return who === "you" ? { x: W * 0.12, y: H * 0.84 } : { x: W * 0.88, y: H * 0.82 };
};

const remap = (r: number) => r < IMPACT ? r
  : r < IMPACT + STOP ? IMPACT + (r - IMPACT) * 0.1
  : IMPACT + STOP * 0.1 + (r - IMPACT - STOP) * ((1 - IMPACT - STOP * 0.1) / (1 - IMPACT - STOP));

export const AttackOverlay: React.FC<{ strike: Strike | null; theme: BossTheme; who: string }> = ({ strike, theme, who }) => {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLCanvasElement>(null);
  const [spot, setSpot] = useState<Pt | null>(null);
  useLayoutEffect(() => { if (strike) setSpot(fighterAt(strike.by === "boss" ? "you" : "boss")); }, [strike]);

  useEffect(() => {
    const cv = ref.current;
    if (!cv || !strike || reduced) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth, H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const boss = strike.by === "boss";
    const O = fighterAt(boss ? "boss" : "you"), T = fighterAt(boss ? "you" : "boss");
    const col = boss ? hex(theme.colour) : "232,182,92", hot = boss ? hex(theme.glow) : "255,242,214";
    const mat: Mat = boss ? theme.element : "sword";
    const t0 = performance.now();
    let raf = 0, landed = false;
    const frame = (now: number) => {
      const r = Math.min(1, (now - t0) / ATTACK_MS);
      if (!landed && r >= IMPACT) { landed = true; landedAt(T.x, T.y); }
      drawAttack(ctx, W, H, strike.attack.fx, mat, col, hot, O, T, remap(r));
      if (r < 1) raf = requestAnimationFrame(frame); else ctx.clearRect(0, 0, W, H);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ctx.clearRect(0, 0, W, H); };
  }, [strike, theme, reduced]);

  const boss = strike?.by === "boss";
  const land = reduced ? 0 : (IMPACT * ATTACK_MS) / 1000;
  const ease = [0.22, 1, 0.36, 1] as const;
  const title = !strike ? "" : strike.ko === "you" ? `${PLANET} falls` : strike.ko === "boss" ? `${who} falls` : strike.attack.name;
  return createPortal(
    <div className="pn-atk" aria-live="assertive" data-el={theme.element}
         style={{ ["--ac" as string]: theme.colour, ["--ag" as string]: theme.glow } as React.CSSProperties}>
      <canvas ref={ref} className="pn-atk-fx" aria-hidden="true" />
      <AnimatePresence>
        {strike && (
          <motion.div key={strike.id} className="pn-atk-show" data-by={strike.by} data-ko={strike.ko || undefined}
            initial={{ opacity: 1 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.3 } }}>
            {boss && !reduced && (theme.element === "ice" || theme.element === "void") && (
              <motion.i className="pn-atk-tint" aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0] }}
                transition={{ duration: 0.9, times: [0, 0.08, 0.6, 1], delay: land }} />
            )}
            <motion.i className="pn-atk-flash" aria-hidden="true"
              style={spot ? ({ ["--fx" as string]: `${spot.x}px`, ["--fy" as string]: `${spot.y}px` } as React.CSSProperties) : undefined}
              initial={{ opacity: 0 }} animate={{ opacity: [0, boss ? 0.6 : 0.45, 0] }}
              transition={{ duration: 0.55, times: [0, 0.12, 1], delay: land }} />
            <motion.div className="pn-atk-band"
              initial={reduced ? { opacity: 0 } : { opacity: 0, clipPath: "inset(0 50% 0 50%)" }}
              animate={{ opacity: [0, 1, 1, 0], clipPath: ["inset(0 50% 0 50%)", "inset(0 0% 0 0%)", "inset(0 0% 0 0%)", "inset(0 0% 0 0%)"] }}
              transition={{ duration: strike.ko ? 2.4 : 1.35, times: [0, 0.14, 0.8, 1], ease }}>
              <motion.b className="pn-atk-name"
                initial={reduced ? false : { x: boss ? 70 : -70, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ duration: 0.5, ease, delay: 0.05 }}>
                {title}
              </motion.b>
            </motion.div>
            {strike.damage > 0 && spot && (
              <b className="pn-atk-dmg" data-on={boss ? "you" : "boss"} style={{ left: spot.x, top: spot.y }}>
                <motion.span initial={{ opacity: 0, y: 0, scale: 0.4 }}
                  animate={{ opacity: [0, 1, 1, 0], y: [-10, -74, -86, -104], scale: [0.4, 1.45, 1, 1] }}
                  transition={{ duration: 1.1, times: [0, 0.18, 0.7, 1], delay: land }}>
                  −{strike.damage}
                </motion.span>
              </b>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
};

const Health: React.FC<{ value: number; max: number; colour: string; side: "you" | "boss"; label: string }> = ({ value, max, colour, side, label }) => {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div className="pn-hp2" data-side={side} data-low={pct <= 30 || undefined} role="meter" aria-label={label}
         aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.max(0, Math.round(value))}
         style={{ ["--hc" as string]: colour } as React.CSSProperties}>
      <i className="pn-hp2-chip" style={{ width: `${pct}%` }} />
      <i className="pn-hp2-fill" style={{ width: `${pct}%` }} />
    </div>
  );
};

const useNarrow = (q = "(max-width: 760px)") => {
  const [on, setOn] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const f = () => setOn(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, [q]);
  return on;
};

export const FightHud: React.FC<{
  theme: BossTheme;
  you: number; boss: number; bossMax: number;
  youPose: CairnMood; bossPose: Pose;
}> = ({ theme, you, boss, bossMax, youPose, bossPose }) => {
  const who = theme.name.replace(/^The /, "");
  const narrow = useNarrow();
  useEffect(() => {
    document.body.setAttribute("data-fight", "");
    return () => document.body.removeAttribute("data-fight");
  }, []);
  const id = FIGURE_OF[theme.element];
  const figH = Math.round(Math.min(narrow ? 64 : 150, (narrow ? 76 : 230) / FIGURES[id].aspect));
  return (
    <div className="pn-fhud" data-el={theme.element} style={{ ["--ac" as string]: theme.colour, ["--ag" as string]: theme.glow } as React.CSSProperties}>
      <div className="pn-fhud-side" data-side="you" data-pose={youPose} data-hurt={youPose === "alarm" || undefined}>
        <div className="pn-fhud-fig" data-fighter="you"><Cairn mood={youPose} size={narrow ? 58 : 118} armed /></div>
        <div className="pn-fhud-plate">
          <div className="pn-fhud-row">
            <p className="pn-fhud-name">Pinn</p>
            <p className="pn-fhud-n"><b>{Math.max(0, Math.round(you))}</b><span>/100</span></p>
          </div>
          <Health value={you} max={100} colour="#3DDC84" side="you" label="Your health" />
        </div>
      </div>
      <div className="pn-fhud-side" data-side="boss" data-pose={bossPose} data-hurt={bossPose === "hit" || undefined}>
        <div className="pn-fhud-plate">
          <div className="pn-fhud-row">
            <p className="pn-fhud-n"><b>{Math.max(0, Math.round(boss))}</b><span>/{bossMax}</span></p>
            <p className="pn-fhud-name">{who}</p>
          </div>
          <Health value={boss} max={bossMax} colour={theme.colour} side="boss" label={`${who}'s health`} />
        </div>
        <div className="pn-fhud-fig" data-fighter="boss">
          <Figure id={id} look={{ tone: "accent", colour: theme.colour, glow: theme.glow }} pose={bossPose} height={figH} fps={24}
            className={facesRight(theme.element) ? "pn-flip" : undefined} />
        </div>
      </div>
    </div>
  );
};

const sceneShot = (w: number, h: number) =>
  ({ dist: 9.5, height: 1.3, look: 2.0, at: [0.5, w < h ? 0.5 : 0.42] as [number, number] });
export const Scene: React.FC<{ el: Element; full?: boolean }> = ({ el }) => {
  const handle = useRef<OlympusHandle | null>(null);
  const theme = Object.values(THEMES).find((t) => t.element === el);
  const n = parseInt((theme?.colour ?? "#D9A441").slice(1), 16);
  const accent: [number, number, number] = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ x: number; y: number }>).detail;
      if (d) handle.current?.pulse(d.x, d.y);
    };
    window.addEventListener(IMPACT_EVENT, on);
    return () => window.removeEventListener(IMPACT_EVENT, on);
  }, []);
  return (
    <div className="pn-lair-scene pn-lair-scene--full pn-scene" data-el={el} aria-hidden="true"
         style={{ ["--ac" as string]: theme?.colour } as React.CSSProperties}>
      <OlympusGL className="pn-world" shot={sceneShot} opts={{ dim: 0.34, accent, cloud: 1 }} handle={handle} />
      <i className="pn-scene-glow" />
    </div>
  );
};

export const BossTitle: React.FC<{ name: string }> = ({ name }) =>
  /^The /.test(name) ? <><small>The</small>{name.slice(4)}</> : <>{name}</>;

const HOLD_MS = 650;
export const HoldToFight: React.FC<{ onFight: () => void; busy?: boolean }> = ({ onFight, busy }) => {
  const reduced = useReducedMotion();
  const fill = useRef<HTMLElement>(null);
  const raf = useRef(0);
  const [state, setState] = useState<"idle" | "hold" | "nudge" | "go">("idle");
  const done = useRef(false);
  const stop = () => {
    cancelAnimationFrame(raf.current);
    if (done.current) return;
    if (fill.current) fill.current.style.transform = "scaleX(0)";
    setState((s) => (s === "hold" ? "nudge" : s));
  };
  useEffect(() => {
    if (state !== "nudge") return;
    const id = window.setTimeout(() => setState("idle"), 900);
    return () => window.clearTimeout(id);
  }, [state]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const start = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (busy || reduced || done.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const t0 = performance.now();
    setState("hold");
    sfx.charge();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / HOLD_MS);
      if (fill.current) fill.current.style.transform = `scaleX(${k.toFixed(3)})`;
      if (k < 1) { raf.current = requestAnimationFrame(step); return; }
      done.current = true;
      setState("go");
      onFight();
    };
    raf.current = requestAnimationFrame(step);
  };
  useEffect(() => { if (!busy && state === "go") { done.current = false; setState("idle"); if (fill.current) fill.current.style.transform = "scaleX(0)"; } }, [busy, state]);
  return (
    <button type="button" className="pn-hold" data-state={state} disabled={busy}
      onPointerDown={start} onPointerUp={stop} onPointerCancel={stop}
      onClick={(e) => { if ((e.detail === 0 || reduced) && !done.current) onFight(); }}
      onContextMenu={(e) => e.preventDefault()}>
      <i ref={fill} className="pn-hold-fill" aria-hidden="true" />
      <span className="pn-hold-label">{busy ? "Starting…" : state === "nudge" ? "Keep holding" : state === "hold" || state === "go" ? "Hold…" : "Hold to fight"}</span>
    </button>
  );
};

export const Cinematic: React.FC<{
  theme: BossTheme; onFight: () => void; busy?: boolean;
  onBack?: () => void; onRules?: () => void; extra?: React.ReactNode;
}> = ({ theme, onFight, busy, onBack, onRules, extra }) => {
  const reduced = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const words = theme.line.split(" ");
  const [step, setStep] = useState(reduced ? 3 : 0);
  const [fast, setFast] = useState(false);
  const done = step >= 3;
  const lineMs = 900 + theme.line.length * 34;
  const skip = () => { if (step < 3) { setStep(3); setFast(true); } };

  useEffect(() => {
    if (reduced) return;
    sfx.omen();
    const at = ([[1, 1400], [2, 2700], [3, 2700 + lineMs + 400]] as const)
      .map(([s, ms]) => window.setTimeout(() => setStep((x) => Math.max(x, s)), ms));
    return () => at.forEach((id) => window.clearTimeout(id));
  }, [reduced, lineMs]);
  useEffect(() => { if (step === 2) sfx.line("boss"); }, [step]);

  const advance = (e: React.MouseEvent) => {
    if (e.target instanceof HTMLElement && e.target.closest("button, a, [role=radio]")) return;
    skip();
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      if (e.target instanceof HTMLElement && e.target.closest("button")) return;
      e.preventDefault();
      if (done) onFight(); else { setStep(3); setFast(true); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [done, onFight]);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  const move = (e: React.PointerEvent) => {
    const el = root.current;
    if (!el || reduced || e.pointerType !== "mouse") return;
    el.style.setProperty("--mx", ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3));
    el.style.setProperty("--my", ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3));
  };

  const id = FIGURE_OF[theme.element];
  const aspect = FIGURES[id].aspect;
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  const tall = vp.w < 860;
  const figH = Math.round(tall
    ? Math.min(vp.h * (vp.h < 700 ? 0.34 : 0.4), (vp.w * 0.86) / aspect)
    : Math.min(vp.h * 0.72, (vp.w * 0.44) / aspect, 660));

  const ease = [0.22, 1, 0.36, 1] as const;
  let ci = 0;
  const film = (
    <div ref={root} className="pn pn-boss pn-cine3" data-el={theme.element} data-step={step} onClick={advance} onPointerMove={move}
         data-wait={!done || undefined}
         style={{ ["--ac" as string]: theme.colour, ["--ag" as string]: theme.glow, ["--nc" as string]: theme.colour, ["--boss" as string]: theme.colour } as React.CSSProperties}>
      <div className="pn-cine3-world"><Scene el={theme.element} full /></div>

      <div className="pn-cine3-boss" aria-hidden="true">
        <motion.i className="pn-cine3-halo" initial={reduced ? false : { opacity: 0, scale: 0.7 }}
          animate={{ opacity: step === 2 ? 1 : 0.75, scale: 1 }} transition={{ duration: 1.6, ease }} />
        <i className="pn-cine3-floor" />
        <Figure id={id} look={{ tone: "accent", colour: theme.colour, glow: theme.glow }} height={figH} fps={24}
          pose={step === 2 ? "attack" : "idle"} build={reduced ? null : 0.2} buildFor={1.3}
          className={facesRight(theme.element) ? "pn-flip" : undefined} />
      </div>

      <div className="pn-cine3-top">
        {onBack ? <button type="button" className="pn-cine2-ghost" onClick={onBack}>← Tartarus</button> : <span />}
        {!done && <button type="button" className="pn-cine2-ghost" onClick={skip}>Skip</button>}
      </div>

      <div className="pn-cine3-copy">
        <motion.p className="pn-cine3-kicker"
          initial={reduced ? false : { opacity: 0, y: 8 }} animate={step >= 1 ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{ duration: reduced ? 0 : 0.7, delay: reduced ? 0 : 0.25, ease }}>
          {theme.epithet}
        </motion.p>
        <motion.h1 className="pn-cine3-name"
          initial={reduced ? false : { opacity: 0, y: 24, filter: "blur(12px)" }}
          animate={step >= 1 ? { opacity: 1, y: 0, filter: "blur(0px)" } : { opacity: 0, y: 24, filter: "blur(12px)" }}
          transition={{ duration: reduced ? 0 : 1.1, ease }}>
          <BossTitle name={theme.name} />
        </motion.h1>
        <blockquote className="pn-cine3-line" data-on={step >= 2 || undefined} data-fast={fast || undefined}>
          <p aria-label={theme.line}>
            {words.map((w, i) => (
              <React.Fragment key={i}>
                <span className="pn-w" aria-hidden="true">
                  {Array.from(w).map((c, j) => <span key={j} className="pn-ch" style={{ ["--i" as string]: ci++ } as React.CSSProperties}>{c}</span>)}
                </span>{i < words.length - 1 ? " " : ""}
              </React.Fragment>
            ))}
          </p>
        </blockquote>
        <div className="pn-cine3-go" data-on={done || undefined} aria-hidden={!done} inert={!done}>
          {extra}
          <div className="pn-cine2-go-row">
            <HoldToFight onFight={onFight} busy={busy} />
            {onRules && <button type="button" className="pn-cine2-ghost" onClick={onRules}>How this fight works</button>}
          </div>
        </div>
      </div>
    </div>
  );
  return createPortal(film, document.body);
};
