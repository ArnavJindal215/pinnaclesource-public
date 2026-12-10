import React, { useCallback, useEffect, useRef, useState } from "react";

const KEY = "pinnacle.music.off";
const VOLUME = 0.05;

const CHORDS: number[][] = [
  [110.0, 164.81, 220.0, 261.63],
  [87.31, 130.81, 174.61, 220.0],
  [130.81, 196.0, 261.63, 329.63],
  [98.0, 146.83, 196.0, 246.94],
];
const BAR = 6;

type Engine = { ctx: AudioContext; out: GainNode; timer: number };

function startEngine(): Engine | null {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  const ctx = new AC();
  const out = ctx.createGain();
  out.gain.value = 0;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 900;
  lp.Q.value = 0.4;
  const delay = ctx.createDelay(2);
  delay.delayTime.value = 0.42;
  const fb = ctx.createGain();
  fb.gain.value = 0.32;
  delay.connect(fb).connect(delay);
  lp.connect(out);
  lp.connect(delay);
  delay.connect(out);
  out.connect(ctx.destination);
  out.gain.linearRampToValueAtTime(VOLUME, ctx.currentTime + 4);

  let bar = 0;
  const play = () => {
    const t = ctx.currentTime + 0.05;
    const notes = CHORDS[bar % CHORDS.length];
    notes.forEach((f, i) => {
      for (const detune of [-6, 6]) {
        const o = ctx.createOscillator();
        o.type = i === 0 ? "sine" : "triangle";
        o.frequency.value = f;
        o.detune.value = detune;
        const g = ctx.createGain();
        const peak = (i === 0 ? 0.32 : 0.16) / 2;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(peak, t + 2.2);
        g.gain.setValueAtTime(peak, t + BAR - 1.2);
        g.gain.exponentialRampToValueAtTime(0.0001, t + BAR + 1.6);
        o.connect(g).connect(lp);
        o.start(t);
        o.stop(t + BAR + 1.8);
      }
    });
    if (bar % 2 === 1) {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = notes[2] * 4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + 2);
      g.gain.exponentialRampToValueAtTime(0.03, t + 2.1);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
      o.connect(g).connect(lp);
      o.start(t + 2);
      o.stop(t + 4.6);
    }
    bar++;
  };
  play();
  const timer = window.setInterval(play, BAR * 1000);
  return { ctx, out, timer };
}

function stopEngine(e: Engine) {
  window.clearInterval(e.timer);
  const t = e.ctx.currentTime;
  e.out.gain.cancelScheduledValues(t);
  e.out.gain.setValueAtTime(e.out.gain.value, t);
  e.out.gain.linearRampToValueAtTime(0, t + 0.8);
  window.setTimeout(() => { void e.ctx.close().catch(() => {}); }, 900);
}

const readOff = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
const writeOff = (v: boolean) => { try { localStorage.setItem(KEY, v ? "1" : "0"); } catch {  } };

export const LandingMusic: React.FC = () => {
  const engine = useRef<Engine | null>(null);
  const [on, setOn] = useState(false);
  const [wanted, setWanted] = useState(() => !readOff());

  const start = useCallback(() => {
    if (engine.current) return;
    engine.current = startEngine();
    setOn(!!engine.current);
  }, []);
  const stop = useCallback(() => {
    if (engine.current) stopEngine(engine.current);
    engine.current = null;
    setOn(false);
  }, []);

  useEffect(() => {
    if (!wanted) return;
    const go = () => { start(); };
    const opts = { once: true } as const;
    window.addEventListener("pointerdown", go, opts);
    window.addEventListener("keydown", go, opts);
    return () => {
      window.removeEventListener("pointerdown", go);
      window.removeEventListener("keydown", go);
    };
  }, [wanted, start]);

  useEffect(() => () => stop(), [stop]);

  const [aside, setAside] = useState(false);
  useEffect(() => {
    const faq = document.getElementById("faq");
    if (!faq || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setAside(e.isIntersecting), { rootMargin: "0px 0px -60px 0px" });
    io.observe(faq);
    return () => io.disconnect();
  }, []);

  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (on) { stop(); setWanted(false); writeOff(true); }
    else { start(); setWanted(true); writeOff(false); }
  };

  return (
    <button type="button" className="as-music" data-on={on || undefined} data-aside={aside || undefined} onClick={toggle}
            aria-label={on ? "Pause music" : "Play music"} aria-pressed={on}>
      <span className="as-music__bars" aria-hidden="true"><i /><i /><i /><i /></span>
      <span className="as-music__label">{on ? "Music on" : "Music off"}</span>
    </button>
  );
};

export const MUSIC_CSS = `
.as-music {
  position: fixed; right: 16px; bottom: 16px; z-index: 40;
  display: inline-flex; align-items: center; gap: 0.55rem; height: 40px; padding: 0 0.9rem 0 0.75rem;
  border-radius: 999px; border: 1px solid rgba(239,236,230,0.2); background: rgba(11,11,12,0.72);
  backdrop-filter: blur(8px); color: var(--as-ink-mid, #B4B1AC); cursor: pointer;
  font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 0.62rem; letter-spacing: 0.16em; text-transform: uppercase;
  transition: color 200ms ease, border-color 200ms ease;
}
.as-music:hover { color: var(--as-ink, #EFECE6); border-color: rgba(239,236,230,0.4); }
.as-music:focus-visible { outline: 2px solid var(--as-route, #E2703F); outline-offset: 3px; }
.as-music__bars { display: inline-flex; align-items: flex-end; gap: 2px; height: 14px; }
.as-music__bars i { width: 3px; height: 4px; border-radius: 1px; background: currentColor; }
.as-music[data-on] { color: var(--as-route, #E2703F); }
.as-music[data-on] .as-music__bars i { animation: as-music-bar 1.1s ease-in-out infinite; }
.as-music[data-on] .as-music__bars i:nth-child(2) { animation-delay: -0.3s; }
.as-music[data-on] .as-music__bars i:nth-child(3) { animation-delay: -0.6s; }
.as-music[data-on] .as-music__bars i:nth-child(4) { animation-delay: -0.15s; }
@keyframes as-music-bar { 0%, 100% { height: 4px; } 50% { height: 14px; } }
@media (max-width: 620px) {
  .as-music__label { display: none; } .as-music { padding: 0 0.7rem; transition: opacity 250ms ease, transform 250ms ease; }
  .as-music[data-aside] { opacity: 0; transform: translateY(12px); pointer-events: none; }
}
@media (prefers-reduced-motion: reduce) { .as-music[data-on] .as-music__bars i { animation: none; height: 10px; } }
`;
