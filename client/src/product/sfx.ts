import { haptic } from "./haptics";

const KEY = "pinnacle.sfx.muted";

export const isMuted = (): boolean => {
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
};

const NAMES = [
  "tap", "tick", "tock", "reveal", "correct", "wrong", "win", "pass", "fail", "levelup", "timeup", "offer", "alarm", "chime",
  "wheel", "omen", "charge", "line", "slash", "hit", "hurt", "fire", "ice", "storm", "stone", "void", "glitch", "freeze",
  "shatter", "lock", "snap", "pull", "erase", "victory", "defeat", "gather", "reform",
] as const;
type Name = typeof NAMES[number];
const LANDING: Name[] = ["slash", "gather", "reform"];

let ctx: AudioContext | null = null;
let bus: GainNode | null = null;
let armed = false;
const buffers: Partial<Record<Name, AudioBuffer>> = {};
const pending: Partial<Record<Name, Promise<void>>> = {};

const url = (n: Name) => `${process.env.PUBLIC_URL ?? ""}/sfx/${n}.mp3`;
const inApp = () => /^\/(app|auth)(\/|$)/.test(window.location.pathname);

function context(): AudioContext | null {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -8; limit.knee.value = 2; limit.ratio.value = 20; limit.attack.value = 0.002; limit.release.value = 0.12;
    bus = ctx.createGain();
    bus.gain.value = 0.9;
    bus.connect(limit).connect(ctx.destination);
  }
  return ctx;
}

function fetchOne(ac: AudioContext, n: Name): Promise<void> {
  let p = pending[n];
  if (!p) {
    p = fetch(url(n))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => ac.decodeAudioData(b))
      .then((b) => { buffers[n] = b; })
      .catch(() => { delete pending[n]; });
    pending[n] = p;
  }
  return p;
}

function prime(list: readonly Name[] = NAMES) {
  const ac = context();
  if (ac) list.forEach((n) => { void fetchOne(ac, n); });
}

const warm = () => {
  armed = true;
  if (isMuted()) return;
  const ac = context();
  if (ac && ac.state === "suspended") void ac.resume().catch(() => {});
  prime(inApp() ? NAMES : LANDING);
};
window.addEventListener("pointerdown", warm, { capture: true });
window.addEventListener("keydown", warm, { capture: true });

const rand = (a: number, b: number) => a + Math.random() * (b - a);

type Play = { at?: number; rate?: number; vol?: number; pan?: number; jitter?: number };

const MAX_VOICES = 24;
let voices = 0;
const lastAt: Partial<Record<Name, number>> = {};

function play(n: Name, o: Play = {}) {
  if (!armed || isMuted() || document.hidden) return;
  const ac = context();
  if (!ac) return;
  const asked = performance.now();
  const go = () => {
    const buf = buffers[n];
    if (!buf || !bus || performance.now() - asked > 250) return;
    if (ac.state !== "running") {
      void ac.resume().then(() => { if (ac.state === "running") go(); }).catch(() => {});
      return;
    }
    const t = ac.currentTime + (o.at ?? 0) - (performance.now() - asked) / 1000;
    const when = Math.max(ac.currentTime, t);
    if (voices >= MAX_VOICES) return;
    if (Math.abs((lastAt[n] ?? -1) - when) < 0.03) return;
    lastAt[n] = when;
    const s = ac.createBufferSource();
    s.buffer = buf;
    const j = o.jitter ?? 0;
    s.playbackRate.value = Math.max(0.25, (o.rate ?? 1) * (1 + rand(-j, j)));
    const g = ac.createGain();
    g.gain.value = o.vol ?? 1;
    s.connect(g);
    let head: AudioNode = g;
    if (o.pan && typeof ac.createStereoPanner === "function") {
      const p = ac.createStereoPanner(); p.pan.value = o.pan; g.connect(p); head = p;
    }
    head.connect(bus);
    voices++;
    s.onended = () => { voices = Math.max(0, voices - 1); g.disconnect(); };
    s.start(when);
  };
  if (buffers[n]) go();
  else {
    if (inApp()) prime();
    void fetchOne(ac, n).then(go);
  }
}

export type Element = "fire" | "ice" | "storm" | "stone" | "void" | "code";
export type AttackShape = "beam" | "rain" | "ring" | "shards" | "vortex" | "bolt" | "glitch";

const ELEMENT: Record<Element, Name> = { fire: "fire", ice: "ice", storm: "storm", stone: "stone", void: "void", code: "glitch" };
const LANDS = 0.59;
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];

export const sfx = {
  click: () => { haptic("tap"); play("tap", { jitter: 0.03 }); },
  reveal: () => play("reveal", { jitter: 0.03 }),
  tick: (urgent = false) => play(urgent ? "tock" : "tick", { jitter: 0.01 }),
  correct: () => { haptic("success"); play("correct"); },
  wrong: () => { haptic("error"); play("wrong"); },
  win: () => { haptic("win"); play("win"); },
  pass: () => { haptic("success"); play("pass"); },
  fail: () => { haptic("error"); play("fail"); },
  levelUp: () => { haptic("win"); play("levelup"); },
  timeup: () => { haptic("alarm"); play("timeup"); },
  offer: () => { haptic("tap"); play("offer"); },
  alarm: () => { haptic("alarm"); play("alarm"); },

  select: (el: Element) => { haptic("tap"); play(ELEMENT[el], { vol: 0.4 }); },
  charge: () => play("charge"),
  omen: () => play("omen"),
  line: (who: "boss" | "you") => (who === "boss" ? play("line") : play("reveal", { vol: 0.8 })),
  attack: (el: Element = "fire", shape?: AttackShape) => {
    play(ELEMENT[el], { rate: shape === "rain" || shape === "shards" ? 1.06 : 1 });
    play("hurt", { at: LANDS });
  },
  strike: (shape: AttackShape = "shards") => {
    haptic("heavy");
    play("slash", { rate: shape === "beam" ? 0.9 : 1, jitter: 0.03 });
    if (shape === "shards") play("slash", { at: 0.17, rate: 1.1, vol: 0.55, jitter: 0.03 });
  },
  hit: () => { haptic("heavy"); play("hit", { jitter: 0.03 }); },
  lock: () => { haptic("heavy"); play("lock"); },
  freeze: () => { haptic("heavy"); play("freeze"); },
  shatter: () => { haptic("heavy"); play("shatter", { jitter: 0.03 }); },
  chain: (n: number) => {
    haptic("tap");
    const k = SCALE[Math.min(SCALE.length - 1, Math.max(0, n - 1))];
    play("chime", { rate: Math.pow(2, k / 12), vol: 1 - k / 40 });
  },
  chainBreak: () => { haptic("error"); play("snap"); },
  pull: () => { haptic("heavy"); play("pull"); },
  victory: () => { haptic("win"); play("victory"); },
  defeat: () => { haptic("lose"); play("defeat"); },

  spin: (dur = 1.8) => {
    let at = 0;
    let gap = 0.055;
    while (at < dur) { play("wheel", { at, jitter: 0.04, vol: 0.9 }); at += gap; gap *= 1.1; }
  },
  erase: () => { haptic("heavy"); play("erase"); },

  ruleMet: () => { haptic("tap"); play("chime", { rate: Math.pow(2, 7 / 12), vol: 0.35 }); },
  sealed: () => { haptic("success"); play("correct", { vol: 0.75 }); },
  caught: () => { haptic("error"); play("wrong", { vol: 0.75 }); },
  ratchet: (step: number) => play("wheel", { rate: 0.9 + step * 0.05 }),
  summit: () => play("correct", { vol: 0.85 }),

  slice: () => play("slash", { jitter: 0.05 }),
  gather: () => play("gather"),
  reform: () => play("reform"),
};
