const KEY = "pinnacle.sfx.muted";

export const isMuted = (): boolean => {
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
};

const NAMES = [
  "click", "select", "you", "tick", "tick-urgent", "confirm", "pass", "win", "level", "wrong", "buzz", "alarm", "fail", "open",
  "glitch-a", "glitch-b", "glitch-c", "scratch", "bell", "glass-heavy", "glass-light", "metal-heavy", "metal-light", "rock",
  "plate", "punch", "thud", "wood", "slash-a", "slash-b", "chop", "swing", "latch", "gong", "door", "creak",
] as const;
type Name = typeof NAMES[number];

let ctx: AudioContext | null = null;
let bus: GainNode | null = null;
let verb: GainNode | null = null;
const buffers: Partial<Record<Name, AudioBuffer>> = {};
let loading: Promise<void> | null = null;

const url = (n: Name) => `${process.env.PUBLIC_URL ?? ""}/sfx/${n}.mp3`;

function context(): AudioContext | null {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
    const shelf = ctx.createBiquadFilter();
    shelf.type = "highshelf"; shelf.frequency.value = 5000; shelf.gain.value = -5;
    const top = ctx.createBiquadFilter();
    top.type = "lowpass"; top.frequency.value = 11000; top.Q.value = 0.5;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 6; comp.ratio.value = 12; comp.attack.value = 0.002; comp.release.value = 0.18;
    const master = ctx.createGain();
    master.gain.value = 0.42;
    shelf.connect(top).connect(comp).connect(master).connect(ctx.destination);
    bus = ctx.createGain();
    bus.connect(shelf);
    const conv = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 1.4);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const k = 0.5 - 0.42 * (i / len);
        lp += k * ((Math.random() * 2 - 1) - lp);
        d[i] = lp * Math.pow(1 - i / len, 3.2) * 1.6;
      }
    }
    conv.buffer = ir;
    verb = ctx.createGain();
    verb.gain.value = 0.45;
    verb.connect(conv).connect(shelf);
  }
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  return ctx;
}

function load(ac: AudioContext): Promise<void> {
  if (!loading) {
    loading = Promise.all(NAMES.map(async (n) => {
      try {
        const res = await fetch(url(n));
        if (!res.ok) return;
        buffers[n] = await ac.decodeAudioData(await res.arrayBuffer());
      } catch {  }
    })).then(() => undefined);
  }
  return loading;
}

const warm = () => { if (!isMuted()) { const ac = context(); if (ac) void load(ac); } };
window.addEventListener("pointerdown", warm, { once: true, capture: true });
window.addEventListener("keydown", warm, { once: true, capture: true });

const rand = (a: number, b: number) => a + Math.random() * (b - a);

type Play = { at?: number; rate?: number; vol?: number; wet?: number; pan?: number; jitter?: number };

const MAX_VOICES = 10;
let voices = 0;
const lastAt: Partial<Record<Name, number>> = {};

function play(n: Name, o: Play = {}) {
  if (isMuted()) return;
  const ac = context();
  if (!ac) return;
  const asked = ac.currentTime;
  const go = () => {
    const buf = buffers[n];
    if (!buf || !bus || !verb) return;
    if (ac.currentTime - asked > 0.25) return;
    const t = Math.max(ac.currentTime, asked + (o.at ?? 0));
    if (voices >= MAX_VOICES) return;
    if (Math.abs((lastAt[n] ?? -1) - t) < 0.028) return;
    lastAt[n] = t;
    const src = ac.createBufferSource();
    src.buffer = buf;
    const j = o.jitter ?? 0.04;
    src.playbackRate.value = Math.max(0.25, (o.rate ?? 1) * (1 + rand(-j, j)));
    const g = ac.createGain();
    g.gain.value = (o.vol ?? 0.8) * (1 + rand(-0.06, 0.06));
    let head: AudioNode = g;
    if (o.pan && typeof ac.createStereoPanner === "function") {
      const p = ac.createStereoPanner(); p.pan.value = o.pan; g.connect(p); head = p;
    }
    src.connect(g);
    head.connect(bus);
    const wet = o.wet ?? 0.12;
    if (wet > 0) { const s = ac.createGain(); s.gain.value = wet; head.connect(s).connect(verb); }
    voices++;
    src.onended = () => { voices = Math.max(0, voices - 1); };
    src.start(t);
  };
  if (buffers[n]) go();
  else void load(ac).then(go);
}

export type Element = "fire" | "ice" | "storm" | "stone" | "void" | "code";
export type AttackShape = "beam" | "rain" | "ring" | "shards" | "vortex" | "bolt" | "glitch";

const GLITCH: Name[] = ["glitch-a", "glitch-b", "glitch-c"];
const glitch = (at: number, vol = 0.35) => play(GLITCH[Math.floor(rand(0, 3))], { at, vol, rate: rand(0.7, 1.1), wet: 0.05, jitter: 0 });

const MATERIAL: Record<Element, {
  impact: (at: number, s: number) => void;
  grain: (at: number) => void;
  rush: (at: number, d: number) => void;
}> = {
  fire: {
    impact: (at, s) => { play("punch", { at, rate: 0.8, vol: 0.55 * s + 0.1, wet: 0.25 }); play("swing", { at, rate: 0.6, vol: 0.3 * s, wet: 0.3 }); },
    grain: (at) => play("wood", { at, rate: rand(1.3, 1.7), vol: 0.12, pan: rand(-0.4, 0.4) }),
    rush: (at, d) => play("swing", { at, rate: Math.min(1.2, Math.max(0.6, 0.62 / d)), vol: 0.4, wet: 0.2 }),
  },
  ice: {
    impact: (at, s) => { play("glass-heavy", { at, vol: 0.55 * s + 0.1, wet: 0.3 }); play("bell", { at, rate: 1.6, vol: 0.1, wet: 0.4 }); },
    grain: (at) => play("glass-light", { at, rate: rand(1.1, 1.4), vol: 0.12, pan: rand(-0.5, 0.5), wet: 0.3 }),
    rush: (at, d) => { play("swing", { at, rate: Math.min(1.4, 0.9 / d), vol: 0.3, wet: 0.3 }); play("glass-light", { at: at + d * 0.7, rate: 1.3, vol: 0.12, wet: 0.4 }); },
  },
  storm: {
    impact: (at, s) => { play("plate", { at, rate: 0.85, vol: 0.55 * s + 0.05, wet: 0.25 }); play("metal-heavy", { at: at + 0.03, rate: 0.6, vol: 0.3 * s, wet: 0.45 }); },
    grain: (at) => play("plate", { at, rate: rand(1.3, 1.6), vol: 0.08, pan: rand(-0.5, 0.5) }),
    rush: (at, d) => play("swing", { at, rate: Math.min(1.1, 0.5 / d), vol: 0.4, wet: 0.25 }),
  },
  stone: {
    impact: (at, s) => { play("rock", { at, rate: 0.8, vol: 0.55 * s + 0.05, wet: 0.2 }); play("thud", { at, rate: 0.7, vol: 0.45 * s }); },
    grain: (at) => play("wood", { at, rate: rand(1, 1.3), vol: 0.14, pan: rand(-0.4, 0.4) }),
    rush: (at, d) => play("swing", { at, rate: Math.min(1, 0.45 / d), vol: 0.4, wet: 0.15 }),
  },
  void: {
    impact: (at, s) => { play("bell", { at, rate: 0.5, vol: 0.45 * s + 0.08, wet: 0.5 }); play("thud", { at, rate: 0.55, vol: 0.45 * s }); },
    grain: (at) => play("bell", { at, rate: rand(1.2, 1.5), vol: 0.05, wet: 0.5 }),
    rush: (at, d) => { play("creak", { at, rate: Math.min(1, 0.7 / d), vol: 0.25, wet: 0.4 }); play("swing", { at, rate: 0.55, vol: 0.25, wet: 0.4 }); },
  },
  code: {
    impact: (at, s) => { glitch(at, 0.3); glitch(at + 0.06, 0.22); play("thud", { at: at + 0.05, rate: 0.85, vol: 0.45 * s + 0.05 }); },
    grain: (at) => glitch(at, 0.18),
    rush: (at, d) => { for (let i = 0; i < 3; i++) glitch(at + (i / 3) * d, 0.18); play("swing", { at, rate: 0.9, vol: 0.2 }); },
  },
};

function attackShape(el: Element, shape: AttackShape) {
  const m = MATERIAL[el];
  switch (shape) {
    case "beam": m.rush(0, 0.45); m.impact(0.42, 1); break;
    case "rain": for (let i = 0; i < 6; i++) m.grain(0.08 + i * 0.14 + rand(0, 0.06)); m.impact(0.9, 0.5); break;
    case "ring": m.impact(0, 1); play("bell", { at: 0.05, rate: 0.75, vol: 0.12, wet: 0.5 }); break;
    case "shards": for (let i = 0; i < 3; i++) m.grain(i * 0.11); m.impact(0.5, 0.6); break;
    case "vortex": m.rush(0, 0.9); play("creak", { at: 0.1, rate: 0.7, vol: 0.18, wet: 0.4 }); m.impact(0.9, 0.8); break;
    case "bolt": for (const at of [0, 0.16]) play("plate", { at, rate: rand(1.05, 1.2), vol: 0.3, wet: 0.25 }); m.impact(0.3, 0.9); break;
    case "glitch": for (let i = 0; i < 4; i++) glitch(i * 0.07, 0.22); m.impact(0.5, 0.7); break;
  }
}

export const sfx = {
  click: () => play("click", { vol: 0.32, wet: 0, jitter: 0.02 }),
  correct: () => play("confirm", { vol: 0.55, wet: 0.12 }),
  wrong: () => play("wrong", { vol: 0.5, wet: 0.08 }),
  buzzer: () => { for (let i = 0; i < 2; i++) play("buzz", { at: i * 0.22, vol: 0.45, jitter: 0 }); },
  alarm: () => { play("alarm", { vol: 0.4, jitter: 0 }); play("alarm", { at: 0.36, rate: 1.12, vol: 0.36, jitter: 0 }); },
  win: () => play("win", { vol: 0.6, wet: 0.18 }),
  levelUp: () => { play("level", { vol: 0.5 }); play("win", { at: 0.24, vol: 0.55, wet: 0.2 }); play("gong", { at: 0.3, vol: 0.25, wet: 0.4, jitter: 0 }); },
  pass: () => play("pass", { vol: 0.6, wet: 0.15 }),
  fail: () => { play("fail", { vol: 0.55 }); play("thud", { at: 0.22, rate: 0.8, vol: 0.3, wet: 0.2 }); },
  freeze: () => { for (let i = 0; i < 3; i++) play("glass-light", { at: i * 0.07, rate: 1.3 - i * 0.1, vol: 0.14, wet: 0.4 }); play("glass-heavy", { at: 0.26, vol: 0.4 }); },

  select: (el: Element) => {
    if (el === "fire") play("swing", { rate: 1.15, vol: 0.25 });
    else if (el === "ice") play("glass-light", { rate: 1.1, vol: 0.2, wet: 0.4 });
    else if (el === "storm") play("plate", { rate: 1.05, vol: 0.18, wet: 0.3 });
    else if (el === "stone") play("rock", { rate: 1.1, vol: 0.22 });
    else if (el === "void") play("bell", { rate: 0.65, vol: 0.16, wet: 0.5 });
    else glitch(0, 0.22);
  },

  charge: () => { play("swing", { rate: 0.6, vol: 0.2, wet: 0.35 }); play("metal-heavy", { at: 0.08, rate: 0.75, vol: 0.08, wet: 0.4 }); },
  omen: () => { play("gong", { rate: 0.6, vol: 0.3, wet: 0.55, jitter: 0 }); play("rock", { at: 0.15, rate: 0.6, vol: 0.2, wet: 0.4 }); },
  line: (who: "boss" | "you") => who === "boss"
    ? (play("bell", { rate: 0.5, vol: 0.22, wet: 0.6 }), play("thud", { rate: 0.65, vol: 0.25, wet: 0.3 }))
    : play("you", { vol: 0.25 }),

  attack: (el: Element = "fire", shape?: AttackShape) => attackShape(el, shape ?? (["beam", "ring", "shards"] as AttackShape[])[Math.floor(rand(0, 3))]),
  strike: (shape: AttackShape = "shards") => {
    if (shape === "ring") { play("metal-heavy", { vol: 0.5, wet: 0.25 }); play("thud", { rate: 0.95, vol: 0.25 }); return; }
    const cuts = shape === "shards" ? [0, 0.17] : [0];
    cuts.forEach((at, i) => play(i ? "slash-b" : "slash-a", { at, rate: shape === "beam" ? 0.85 : 1.05, vol: 0.5, wet: 0.18 }));
  },
  hit: () => { play("punch", { vol: 0.5 }); play("chop", { at: 0.01, vol: 0.22 }); },
  reveal: () => play("open", { vol: 0.28, wet: 0.1 }),
  tick: (urgent = false) => play(urgent ? "tick-urgent" : "tick", { vol: urgent ? 0.32 : 0.16, wet: 0, jitter: 0 }),
  lock: () => { play("latch", { vol: 0.5 }); play("glass-heavy", { at: 0.02, rate: 1.2, vol: 0.2, wet: 0.3 }); },
  chain: (n: number) => {
    const scale = [0, 2, 4, 7, 9, 12, 14, 16];
    play("metal-light", { rate: Math.pow(2, scale[Math.min(scale.length - 1, Math.max(0, n - 1))] / 12), vol: 0.32, jitter: 0, wet: 0.2 });
  },
  chainBreak: () => { play("metal-heavy", { rate: 1.2, vol: 0.45 }); play("glass-heavy", { at: 0.03, vol: 0.25 }); },
  pull: () => { play("bell", { rate: 0.45, vol: 0.35, wet: 0.5 }); play("creak", { at: 0.15, rate: 0.8, vol: 0.25, wet: 0.4 }); },
  shatter: () => { play("glass-heavy", { vol: 0.55 }); for (let i = 0; i < 2; i++) play("glass-light", { at: 0.05 + i * 0.08, rate: rand(1.1, 1.4), vol: 0.12, pan: rand(-0.5, 0.5) }); },
  land: (el: Element = "stone") => MATERIAL[el].impact(0, 0.8),
  victory: () => { play("gong", { vol: 0.45, wet: 0.45, jitter: 0 }); play("win", { at: 0.35, vol: 0.55, wet: 0.2 }); },
  defeat: () => { play("bell", { rate: 0.55, vol: 0.35, wet: 0.5 }); play("fail", { at: 0.2, rate: 0.9, vol: 0.4 }); play("door", { at: 0.6, rate: 0.85, vol: 0.3, wet: 0.3 }); },

  spin: (dur = 1.8) => { let at = 0, gap = 0.06; while (at < dur) { play("tick", { at, vol: 0.13, wet: 0, jitter: 0.02 }); at += gap; gap *= 1.1; } },
  erase: () => { for (let i = 0; i < 3; i++) glitch(i * 0.08, 0.2); play("scratch", { at: 0.26, vol: 0.4 }); },
};
