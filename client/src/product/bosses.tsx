import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { FIGURE_OF } from "./arenas/orbitPaint";
import { FIGURES, FigureId } from "./arenas/figures";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { createPortal } from "react-dom";
import { Cairn, CairnMood } from "./Tutorial";
import { DotFigure } from "./DotFigure";
import { sfx } from "./sfx";
import { HoldButton } from "./HoldButton";
import { Underworld } from "./arenas/Underworld";
import { Box, drawStrike } from "./arenas/strike";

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

export const MonsterDots: React.FC<{
  theme: BossTheme; height: number; pose?: Pose; flip?: boolean; build?: number | null; pad?: number;
  host?: React.RefObject<HTMLElement | null>; className?: string; fade?: number; hit?: number; lit?: boolean;
}> = ({ theme, height, pose = "idle", flip = false, build = null, pad = 18, host, className, fade = 0, hit = 0, lit }) => (
  <span className={`pn-mdots${className ? ` ${className}` : ""}`} data-pose={pose}
        style={{ ["--ac" as string]: theme.colour, ["--ag" as string]: theme.glow } as React.CSSProperties}>
    <DotFigure id={FIGURE_OF[theme.element]} height={height} tone={pose === "shadow" ? "shadow" : "accent"}
               colour={theme.colour} glow={theme.glow} flip={flip} lit={lit ?? pose === "attack"} eyes={pose !== "down"}
               build={build} pad={pad} host={host} fade={fade} hit={hit} />
  </span>
);

export const BossModel: React.FC<{ theme: BossTheme; pose?: Pose; size?: number }> = ({ theme, pose = "idle", size = 220 }) => {
  const id = FIGURE_OF[theme.element];
  const aspect = FIGURES[id].aspect;
  const h = Math.round(aspect > 1 ? size / aspect : size);
  return (
    <div className="pn-bport" data-pose={pose} aria-hidden="true"
         style={{ width: size, height: size, ["--ac" as string]: theme.colour, ["--ag" as string]: theme.glow } as React.CSSProperties}>
      <MonsterDots theme={theme} pose={pose} height={h} pad={12} />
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
    plain: "There's no clock on the whole fight. Each question gets 20 seconds from the moment it appears. Run out and it counts as wrong: you lose 34 health.",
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
    plain: "There's no clock on the whole fight. Questions fall in waves of three, and each wave lands 30 seconds after it appears. Pick one and answer it right to shatter all three and deal all their damage. Get it wrong or let it land and you lose 34 health.",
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

export const ATTACK_MS = 1400;
export const IMPACT = 0.42;
const STOP = 0.055;

const IMPACT_EVENT = "pn-impact";
const landedAt = (x: number, y: number) => window.dispatchEvent(new CustomEvent(IMPACT_EVENT, { detail: { x, y } }));

export interface Strike { id: number; by: "boss" | "you"; attack: Attack; damage: number; ko?: "you" | "boss" }

const boxOf = (who: "you" | "boss"): Box => {
  const W = window.innerWidth, H = window.innerHeight;
  const r = document.querySelector<HTMLElement>(`[data-fighter="${who}"]`)?.getBoundingClientRect();
  if (r && r.width) return { x: r.left, y: r.top, w: r.width, h: r.height };
  return who === "you" ? { x: W * 0.04, y: H * 0.8, w: 60, h: 60 } : { x: W * 0.6, y: H * 0.4, w: W * 0.3, h: H * 0.5 };
};

const remap = (r: number) => r < IMPACT ? r
  : r < IMPACT + STOP ? IMPACT + (r - IMPACT) * 0.1
  : IMPACT + STOP * 0.1 + (r - IMPACT - STOP) * ((1 - IMPACT - STOP * 0.1) / (1 - IMPACT - STOP));

export const AttackOverlay: React.FC<{ strike: Strike | null; theme: BossTheme }> = ({ strike, theme }) => {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLCanvasElement>(null);
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    if (!strike) return;
    const b = boxOf(strike.by === "boss" ? "you" : "boss");
    setSpot({ x: b.x + b.w / 2, y: b.y + b.h * (strike.by === "boss" ? 0.1 : 0.3) });
  }, [strike]);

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
    const from = boxOf(boss ? "boss" : "you"), to = boxOf(boss ? "you" : "boss");
    const t0 = performance.now();
    let raf = 0, landed = false;
    const frame = (now: number) => {
      const r = Math.min(1, (now - t0) / ATTACK_MS);
      if (!landed && r >= IMPACT) { landed = true; landedAt(to.x + to.w / 2, to.y + to.h * 0.42); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawStrike(ctx, W, H, {
        mat: boss ? theme.element : "sword", fx: strike.attack.fx, from, to,
        colour: theme.colour, glow: theme.glow, p: remap(r), impact: IMPACT, ko: !!strike.ko,
      });
      if (r < 1) raf = requestAnimationFrame(frame); else ctx.clearRect(0, 0, W, H);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ctx.clearRect(0, 0, W, H); };
  }, [strike, theme, reduced]);

  const boss = strike?.by === "boss";
  const land = reduced ? 0 : (IMPACT * ATTACK_MS) / 1000;
  return createPortal(
    <div className="pn-atk" aria-live="assertive" data-el={theme.element}
         style={{ ["--ac" as string]: theme.colour, ["--ag" as string]: theme.glow } as React.CSSProperties}>
      <canvas ref={ref} className="pn-atk-fx" aria-hidden="true" />
      <AnimatePresence>
        {strike && strike.damage > 0 && spot && (
          <motion.b key={strike.id} className="pn-atk-dmg" data-on={boss ? "you" : "boss"} style={{ left: spot.x, top: spot.y }}
            initial={{ opacity: 0, y: 6, scale: 0.7 }}
            animate={{ opacity: [0, 1, 1, 0], y: [6, -18, -26, -40], scale: [0.7, 1.08, 1, 1] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.2, times: [0, 0.16, 0.7, 1], delay: land, ease: "easeOut" }}>
            −{strike.damage}
          </motion.b>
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
  const narrow = useNarrow("(max-width: 980px)");
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  const [hit, setHit] = useState(0);
  const prev = useRef(boss);
  useEffect(() => {
    document.body.setAttribute("data-fight", "");
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", on);
    return () => { document.body.removeAttribute("data-fight"); window.removeEventListener("resize", on); };
  }, []);
  useEffect(() => {
    if (boss < prev.current) setHit((h) => h + 1);
    prev.current = boss;
  }, [boss]);
  const aspect = FIGURES[FIGURE_OF[theme.element]].aspect;
  const figH = Math.round(narrow
    ? Math.min(vp.h * 0.44, (vp.w * 0.62) / aspect)
    : Math.min(vp.h * 0.64, (vp.w * 0.42) / aspect, 600));
  const lost = 1 - Math.max(0, Math.min(1, boss / Math.max(1, bossMax)));
  const fade = bossPose === "down" ? 0.92 : lost * 0.7;
  return (
    <>
      <div className="pn-arena-you" data-pose={youPose} data-hurt={youPose === "alarm" || undefined}>
        <div className="pn-arena-pinn" data-fighter="you"><Cairn mood={youPose} size={narrow ? 40 : 56} armed /></div>
        <div className="pn-arena-hp">
          <p><span>You</span></p>
          <Health value={you} max={100} colour="#3DDC84" side="you" label="Your health" />
        </div>
      </div>
      <aside className="pn-arena-boss" data-pose={bossPose} data-hurt={bossPose === "hit" || undefined}
             style={{ ["--ac" as string]: theme.colour, ["--ag" as string]: theme.glow } as React.CSSProperties}>
        <div className="pn-arena-bhead">
          <p><span>{who}</span></p>
          <Health value={boss} max={bossMax} colour={theme.colour} side="boss" label={`${who}'s health`} />
        </div>
        <div className="pn-arena-bfig" data-fighter="boss">
          <MonsterDots theme={theme} pose={bossPose} height={figH} pad={narrow ? 10 : 28} fade={fade} hit={hit}
                       flip={facesRight(theme.element)} />
          <i className="pn-arena-floor" aria-hidden="true" />
        </div>
      </aside>
    </>
  );
};

export const BossTitle: React.FC<{ name: string }> = ({ name }) =>
  /^The /.test(name) ? <><small>The</small>{name.slice(4)}</> : <>{name}</>;

export const HoldToFight: React.FC<{ onFight: () => void; busy?: boolean }> = ({ onFight, busy }) => (
  <HoldButton tone="fire" size="lg" busy={busy} busyLabel="Starting…" holdTime={700} resetAfter={2500}
              doneLabel="Into the fight" onStart={() => sfx.charge()} onHold={onFight}>
    Hold to fight
  </HoldButton>
);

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
      <div className="pn-cine3-world">
        <Underworld colour={theme.colour} glow={theme.glow} bg={theme.bg} weather={theme.element} walls={tall ? 0.12 : 0.2} />
      </div>

      <div className="pn-cine3-boss" aria-hidden="true">
        <motion.i className="pn-cine3-halo" initial={reduced ? false : { opacity: 0, scale: 0.7 }}
          animate={{ opacity: step === 2 ? 1 : 0.75, scale: 1 }} transition={{ duration: 1.6, ease }} />
        <i className="pn-cine3-floor" />
        <MonsterDots theme={theme} height={figH} pose={step === 2 ? "attack" : "idle"} build={reduced ? null : 0.2}
          pad={28} host={root} flip={facesRight(theme.element)} />
      </div>

      <div className="pn-cine3-top">
        {onBack ? <button type="button" className="pn-cine2-ghost" onClick={onBack}>Tartarus</button> : <span />}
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
