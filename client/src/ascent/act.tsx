import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { Cairn } from "../product/Pinn";
import type { CairnMood } from "../product/Pinn";
import { haptic } from "../product/haptics";
import { stillMotion } from "./parts";

export type Move = "read" | "run" | "send" | "climb";

const CODE = 'print("hi")';
const OUT = "hi";
const NOISE = "#%&*+=<>/?";
const STEPS = [{ x: -30, w: 44, h: 14 }, { x: 14, w: 44, h: 28 }, { x: 60, w: 52, h: 42 }];
const CASES = 5;
const GAP = 16;
const DUST = [{ x: -21, y: -7, g: "*" }, { x: -11, y: -13, g: "·" }, { x: 11, y: -13, g: "·" }, { x: 21, y: -7, g: "*" }];
const HIDE = 92;

type Live = { tl: gsap.core.Timeline; ctx: gsap.Context; p: HTMLElement; card: HTMLElement | null; el: HTMLElement };

export const Act: React.FC<{ move: Move; tint: string; pace?: number; leaving?: boolean; onDone: () => void }> = ({
  move, tint, pace = 1, leaving = false, onDone,
}) => {
  const root = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  const live = useRef<Live | null>(null);
  const [speed] = useState(pace);
  const [still] = useState(stillMotion);
  const [mood, setMood] = useState<CairnMood>(still ? "cheer" : "idle");

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    if (still) {
      const t = window.setTimeout(() => done.current(), 1600);
      return () => window.clearTimeout(t);
    }
    const q = (k: string) => el.querySelector<HTMLElement>(`[data-k="${k}"]`);
    const qa = (k: string) => Array.from(el.querySelectorAll<HTMLElement>(`[data-k="${k}"]`));
    const p = q("pinn");
    if (!p) return;
    const card = el.closest<HTMLElement>(".as-fan__card");
    const motes: HTMLElement[] = [];
    let tl = gsap.timeline({ paused: true });
    const ctx = gsap.context(() => {
      tl = gsap.timeline({ onComplete: () => done.current() });
      let px = move === "climb" ? -96 : 0;
      let py = 0;
      gsap.set(p, { x: px, y: HIDE, transformOrigin: "50% 92%" });
      if (card) gsap.set(card, { "--dip": "0px" });

      const dip = (t: number, d: number) => {
        if (!card) return;
        tl.to(card, { "--dip": `${d}px`, duration: 0.07, ease: "power2.out" }, t)
          .to(card, { "--dip": "0px", duration: 0.6, ease: "elastic.out(1, 0.38)" }, t + 0.07);
      };
      const dust = (t: number) => {
        DUST.forEach((d) => {
          const m = document.createElement("i");
          m.className = "as-act__mote";
          m.textContent = d.g;
          m.style.left = `calc(50% + ${px}px)`;
          m.style.bottom = `${-py}px`;
          el.appendChild(m);
          motes.push(m);
          tl.fromTo(m, { opacity: 0.95, x: 0, y: 0, scale: 0.7 },
            { x: d.x, y: d.y, scale: 1.15, opacity: 0, duration: 0.5, ease: "power2.out" }, t);
        });
      };
      const land = (t: number, hard = 1) => {
        tl.to(p, { scaleX: 1 + 0.16 * hard, scaleY: 1 - 0.17 * hard, duration: 0.07, ease: "power2.in" }, t)
          .to(p, { scaleX: 1, scaleY: 1, duration: 0.6, ease: "elastic.out(1, 0.42)" }, t + 0.07)
          .call(() => haptic("tap"), [], t);
        dust(t);
        dip(t, 3 * hard);
      };
      const hop = (t: number, x: number, y: number, d = 0.4, h = 26, hard = 1) => {
        const peak = Math.min(py, y) - h;
        const lean = Math.sign(x - px) * 9;
        tl.to(p, { scaleX: 1.12, scaleY: 0.86, duration: 0.09, ease: "power2.out" }, t)
          .to(p, { x, duration: d, ease: "power1.inOut" }, t + 0.09)
          .to(p, { scaleX: 0.92, scaleY: 1.1, rotation: lean, duration: 0.14, ease: "power2.out" }, t + 0.09)
          .to(p, { scaleX: 1, scaleY: 1, duration: 0.2, ease: "power1.out" }, t + 0.23)
          .to(p, { rotation: 0, duration: d * 0.5, ease: "power1.inOut" }, t + 0.09 + d * 0.5)
          .to(p, { keyframes: [{ y: peak, duration: d / 2, ease: "power2.out" }, { y, duration: d / 2, ease: "power2.in" }] }, t + 0.09);
        px = x;
        py = y;
        land(t + 0.09 + d, hard);
      };
      const leave = (t: number) => {
        tl.to(p, { scaleX: 1.1, scaleY: 0.88, duration: 0.08, ease: "power2.out" }, t)
          .to(p, { y: py - 12, scaleX: 0.94, scaleY: 1.06, duration: 0.14, ease: "power2.out" }, t + 0.08)
          .to(p, { y: HIDE, scaleX: 1, scaleY: 1, duration: 0.3, ease: "power2.in" }, t + 0.22);
        dip(t + 0.08, 2);
      };

      tl.to(p, { y: -18, scaleX: 0.9, scaleY: 1.12, duration: 0.3, ease: "power3.out" }, 0)
        .to(p, { scaleX: 1, scaleY: 1, duration: 0.2, ease: "power1.out" }, 0.22)
        .to(p, { y: 0, duration: 0.18, ease: "power2.in" }, 0.3);
      land(0.48);

      if (move === "read") {
        const scroll = q("scroll");
        const paper = q("paper");
        const rod = q("rod");
        const lines = qa("line");
        tl.fromTo(scroll, { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: 0.36, ease: "back.out(2.2)" }, 0.55)
          .fromTo(paper, { scaleY: 0 }, { scaleY: 1, duration: 0.5, ease: "power3.out" }, 0.78)
          .fromTo(rod, { y: -32 }, { y: 0, duration: 0.5, ease: "power3.out" }, 0.78)
          .to(p, { rotation: 6, duration: 0.5, ease: "power2.inOut" }, 0.76);
        lines.forEach((ln, i) => {
          const at = 1.24 + i * 0.36;
          tl.fromTo(ln, { scaleX: 0 }, { scaleX: 1, duration: 0.32, ease: "power1.inOut" }, at)
            .to(p, { y: 2, duration: 0.12, ease: "power1.out", yoyo: true, repeat: 1 }, at + 0.1);
        });
        tl.to(paper, { scaleY: 0, duration: 0.3, ease: "power2.in" }, 2.4)
          .to(rod, { y: -32, duration: 0.3, ease: "power2.in" }, 2.4)
          .to(scroll, { opacity: 0, scale: 0.4, duration: 0.22, ease: "power2.in" }, 2.64)
          .to(p, { rotation: 0, duration: 0.3, ease: "power2.out" }, 2.5)
          .call(() => { setMood("cheer"); haptic("success"); }, [], 2.66);
        hop(2.66, 0, 0, 0.34, 22, 1.1);
        leave(3.45);
      }

      if (move === "run") {
        const chip = q("chip");
        const code = q("code");
        const out = q("out");
        const btn = q("btn");
        const n = { v: 0 };
        const s = { v: 0 };
        tl.fromTo(chip, { opacity: 0, x: 14, scale: 0.6 }, { opacity: 1, x: 0, scale: 1, duration: 0.4, ease: "back.out(2)" }, 0.5)
          .to(n, {
            v: CODE.length, duration: 0.7, ease: "none",
            onUpdate: () => { if (code) code.textContent = CODE.slice(0, Math.round(n.v)); },
          }, 0.66)
          .fromTo(btn, { scaleY: 0, opacity: 0 }, { scaleY: 1, opacity: 1, duration: 0.4, ease: "back.out(2.4)" }, 0.98);
        hop(1.45, 58, -16, 0.44, 30);
        tl.to(btn, { scaleY: 0.5, scaleX: 1.12, duration: 0.09, ease: "power2.out" }, 1.98)
          .to(p, { y: -8, duration: 0.09, ease: "power2.out" }, 1.98)
          .fromTo(out, { opacity: 0, x: -6 }, { opacity: 1, x: 0, duration: 0.3, ease: "power3.out" }, 2.04)
          .to(s, {
            v: 1, duration: 0.36, ease: "none",
            onUpdate: () => {
              if (!out) return;
              const k = Math.floor(s.v * (OUT.length + 1));
              out.textContent = OUT.split("").map((c, i) => (i < k ? c : NOISE[Math.floor(Math.random() * NOISE.length)])).join("");
            },
          }, 2.04)
          .call(() => { setMood("cheer"); haptic("success"); }, [], 2.04)
          .to(btn, { scaleY: 1, scaleX: 1, duration: 0.55, ease: "elastic.out(1, 0.45)" }, 2.36)
          .to(p, { y: -16, duration: 0.55, ease: "elastic.out(1, 0.45)" }, 2.36);
        hop(2.66, 0, 0, 0.42, 22);
        tl.to(chip, { opacity: 0, x: 10, scale: 0.8, duration: 0.28, ease: "power2.in" }, 3.2)
          .to(btn, { opacity: 0, scaleY: 0, duration: 0.24, ease: "power2.in" }, 3.2);
        leave(3.5);
      }

      if (move === "send") {
        const sheet = q("sheet");
        const rows = qa("row");
        const cases = qa("case");
        const ok = q("ok");
        const mark = el.querySelector<SVGPathElement>("[data-k='mark']");
        const home = (i: number) => -(i - (CASES - 1) / 2) * GAP;
        tl.fromTo(sheet, { opacity: 0, scale: 0.2, rotation: -16 }, { opacity: 1, scale: 1, rotation: 0, duration: 0.42, ease: "back.out(2.2)" }, 0.56)
          .fromTo(rows, { scaleX: 0 }, { scaleX: 1, duration: 0.24, ease: "power2.out", stagger: 0.08 }, 0.72)
          .to(p, { scaleX: 1.14, scaleY: 0.82, duration: 0.2, ease: "power2.out" }, 1.12)
          .to(sheet, { y: 5, duration: 0.2, ease: "power2.out" }, 1.12)
          .to(p, { y: -10, scaleX: 0.9, scaleY: 1.14, duration: 0.14, ease: "power2.out" }, 1.32)
          .to(p, { y: 0, duration: 0.16, ease: "power2.in" }, 1.46)
          .to(sheet, { x: -35, duration: 0.38, ease: "power1.in" }, 1.32)
          .to(sheet, { y: -77, duration: 0.38, ease: "power2.out" }, 1.32)
          .to(sheet, { rotation: -24, scale: 0.42, duration: 0.38, ease: "power1.in" }, 1.32)
          .to(sheet, { opacity: 0, scale: 0, duration: 0.1, ease: "power2.in" }, 1.68)
          .call(() => haptic("tap"), [], 1.7)
          .fromTo(cases, { x: (i: number) => home(i), scale: 0, opacity: 0 },
            { x: 0, scale: 1, opacity: 1, duration: 0.4, ease: "back.out(2)", stagger: { each: 0.03, from: "center" } }, 1.68)
          .to(p, { rotation: -7, duration: 0.2, ease: "power2.out" }, 1.84);
        land(1.62, 0.6);
        cases.forEach((c, i) => {
          const at = 1.98 + i * 0.13;
          tl.to(c, { backgroundColor: "#5CAA78", borderColor: "#5CAA78", scale: 1.45, duration: 0.09, ease: "power2.out" }, at)
            .to(c, { scale: 1, duration: 0.4, ease: "elastic.out(1, 0.5)" }, at + 0.09)
            .to(p, { rotation: -7 + i * 3.5, duration: 0.12, ease: "power1.out" }, at)
            .to(p, { y: 2, duration: 0.06, ease: "power1.out", yoyo: true, repeat: 1 }, at);
        });
        tl.to(cases, { x: (i: number) => home(i), scale: 0.4, opacity: 0, duration: 0.22, ease: "power2.in" }, 2.66)
          .to(p, { rotation: 0, duration: 0.18, ease: "power2.out" }, 2.66)
          .fromTo(ok, { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: 0.55, ease: "back.out(2.6)" }, 2.8)
          .fromTo(mark, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.3, ease: "power2.out" }, 2.9)
          .call(() => { setMood("cheer"); haptic("success"); }, [], 2.82);
        hop(2.84, 0, 0, 0.36, 28, 1.2);
        tl.to(ok, { y: -14, opacity: 0, duration: 0.4, ease: "power2.in" }, 3.55);
        leave(3.7);
      }

      if (move === "climb") {
        const steps = qa("step");
        const pole = q("pole");
        const flag = q("flag");
        tl.fromTo(steps, { scaleY: 0 }, { scaleY: 1, duration: 0.4, ease: "back.out(1.8)", stagger: 0.1 }, 0.42);
        STEPS.forEach((s, i) => hop(0.95 + i * 0.5, s.x - 2, -s.h, 0.38, 22, 0.8));
        tl.fromTo(pole, { scaleY: 0 }, { scaleY: 1, duration: 0.45, ease: "power3.out" }, 2.5)
          .fromTo(flag, { scaleX: 0 }, { scaleX: 1, duration: 0.4, ease: "back.out(2.2)" }, 2.75)
          .to(flag, { skewY: -8, duration: 0.3, ease: "sine.inOut", yoyo: true, repeat: 3 }, 3.1)
          .call(() => { setMood("cheer"); haptic("success"); }, [], 2.6)
          .to([pole, flag], { opacity: 0, duration: 0.25, ease: "power1.in" }, 3.7)
          .to(steps, { scaleY: 0, duration: 0.36, ease: "power2.in", stagger: -0.06 }, 3.75)
          .to(p, { y: 0, duration: 0.36, ease: "power2.in" }, 3.75);
        py = 0;
        leave(4.12);
      }
    }, el);
    tl.timeScale(speed);
    live.current = { tl, ctx, p, card, el };
    return () => {
      live.current = null;
      ctx.revert();
      motes.forEach((m) => m.remove());
    };
  }, [move, still, speed]);

  useEffect(() => {
    if (!leaving) return;
    const l = live.current;
    if (!l) { done.current(); return; }
    l.ctx.add(() => {
      l.tl.pause();
      const props = Array.from(l.el.querySelectorAll<HTMLElement>("[data-k]:not([data-k='pinn'])"));
      gsap.to(props, { opacity: 0, scale: 0.8, duration: 0.18, ease: "power2.in", overwrite: true });
      if (l.card) gsap.to(l.card, { "--dip": "0px", duration: 0.3, ease: "power2.out", overwrite: true });
      const y = Number(gsap.getProperty(l.p, "y")) || 0;
      const out = gsap.timeline({ onComplete: () => done.current() });
      if (y < 30) {
        out.to(l.p, { y: y - 10, scaleX: 0.94, scaleY: 1.06, rotation: 0, duration: 0.12, ease: "power2.out", overwrite: true });
      }
      out.to(l.p, { y: HIDE, scaleX: 1, scaleY: 1, rotation: 0, duration: 0.28, ease: "power2.in", overwrite: y >= 30 });
    });
  }, [leaving]);

  return (
    <div ref={root} className="as-act" data-move={move} aria-hidden="true">
      {move === "read" && (
        <div className="as-act__scroll" data-k="scroll">
          <i className="as-act__rod" />
          <div className="as-act__paper" data-k="paper">
            {[0, 1, 2].map((i) => <i key={i} className="as-act__ln"><b data-k="line" /></i>)}
          </div>
          <i className="as-act__rod as-act__rod--b" data-k="rod" />
        </div>
      )}
      {move === "run" && (
        <>
          <div className="as-act__chip" data-k="chip">
            <code data-k="code" />
            <code className="as-act__out" data-k="out">{OUT}</code>
          </div>
          <i className="as-act__btn" data-k="btn" />
        </>
      )}
      {move === "send" && (
        <>
          <div className="as-act__sheet" data-k="sheet">
            {[0, 1, 2].map((i) => <b key={i} data-k="row" />)}
          </div>
          <div className="as-act__cases">
            {Array.from({ length: CASES }, (_, i) => <i key={i} data-k="case" />)}
          </div>
          <svg className="as-act__ok" data-k="ok" viewBox="0 0 30 30">
            <circle cx="15" cy="15" r="15" />
            <path data-k="mark" d="M9 15.5 13.2 19.6 21.4 10.8" pathLength={1} />
          </svg>
        </>
      )}
      {move === "climb" && (
        <>
          {STEPS.map((s, i) => (
            <i key={i} className="as-act__step" data-k="step"
               style={{ left: `calc(50% + ${s.x - s.w / 2}px)`, width: s.w, height: s.h }} />
          ))}
          <i className="as-act__pole" data-k="pole" />
          <i className="as-act__flag" data-k="flag" />
        </>
      )}
      <div className="as-act__pinn" data-k="pinn">
        <Cairn size={72} mood={mood} colour={`rgb(${tint})`} />
      </div>
    </div>
  );
};

export const ACT_CSS = `
.as-act {
  position: absolute; left: 0; right: 0; bottom: 100%; height: 0; z-index: 3; pointer-events: none;
  clip-path: inset(-600px -600px -4px -600px);
}
.as-act > * { position: absolute; }
.as-act__pinn { left: 50%; bottom: -6px; width: 72px; height: 72px; margin-left: -36px; z-index: 2; will-change: transform; }
.as-act__mote {
  z-index: 1; width: 10px; margin-left: -5px; text-align: center; opacity: 0;
  font-family: var(--mono); font-size: 11px; font-style: normal; line-height: 1; color: rgb(var(--c));
}
.as-act__scroll { left: calc(50% + 24px); bottom: 26px; z-index: 3; width: 42px; height: 44px; opacity: 0; transform-origin: 0 100%; }
.as-act__rod {
  position: absolute; left: 0; top: 0; z-index: 1; width: 42px; height: 6px; border-radius: 3px;
  background: linear-gradient(180deg, #F6F0E4, #C9BFAE);
}
.as-act__rod--b { top: 32px; }
.as-act__paper {
  position: absolute; left: 3px; top: 3px; width: 36px; height: 32px; padding: 7px 5px 0;
  display: grid; align-content: start; gap: 5px; transform-origin: 50% 0;
  background: #EFE8DA; border-radius: 1px;
}
.as-act__ln { display: block; height: 2.5px; border-radius: 2px; background: rgba(20, 18, 16, 0.18); overflow: hidden; }
.as-act__ln:nth-child(2) { width: 80%; }
.as-act__ln:nth-child(3) { width: 58%; }
.as-act__ln b { display: block; height: 100%; background: rgb(var(--c)); transform-origin: 0 50%; transform: scaleX(0); }
.as-act__chip {
  right: calc(50% + 42px); bottom: 30px; display: grid; gap: 3px; padding: 7px 10px; border-radius: 9px; opacity: 0;
  background: #0F0F11; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.12), 0 12px 24px -10px rgba(0, 0, 0, 0.9);
  font-family: var(--mono); font-size: 11.5px; line-height: 1.3; color: #F2F1EE; white-space: pre; text-align: left;
  transform-origin: 100% 100%;
}
.as-act__chip code { font: inherit; min-height: 1.3em; }
.as-act__out { color: rgb(var(--c)); opacity: 0; }
.as-act__out::before { content: "> "; color: rgba(242, 241, 238, 0.4); }
.as-act__btn {
  left: calc(50% + 40px); bottom: 0; width: 36px; height: 16px; border-radius: 6px 6px 2px 2px; opacity: 0;
  background: linear-gradient(180deg, rgb(var(--c)), rgba(var(--c), 0.75)); transform-origin: 50% 100%;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.35);
}
.as-act__btn::after {
  content: ""; position: absolute; left: 50%; top: 50%; margin: -4px 0 0 -2px;
  border-left: 6.5px solid #0B0B0C; border-top: 4px solid transparent; border-bottom: 4px solid transparent;
}
.as-act__sheet {
  left: calc(50% + 28px); bottom: 34px; z-index: 3; width: 34px; height: 26px; padding: 6px 5px 0; opacity: 0;
  display: grid; align-content: start; gap: 4px; border-radius: 6px; transform-origin: 0 100%;
  background: #0F0F11; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.14), 0 10px 18px -8px rgba(0, 0, 0, 0.9);
}
.as-act__sheet b { display: block; height: 2.5px; border-radius: 2px; background: rgb(var(--c)); transform-origin: 0 50%; transform: scaleX(0); }
.as-act__sheet b:nth-child(2) { width: 70%; background: rgba(242, 241, 238, 0.55); }
.as-act__sheet b:nth-child(3) { width: 50%; }
.as-act__cases { left: 50%; bottom: 112px; z-index: 3; display: flex; gap: ${GAP - 9}px; margin-left: -${(CASES * 9 + (CASES - 1) * (GAP - 9)) / 2}px; }
.as-act__cases i {
  display: block; width: 9px; height: 9px; border-radius: 50%; opacity: 0; box-sizing: border-box;
  border: 1.5px solid rgba(var(--c), 0.85); background-color: rgba(var(--c), 0);
}
.as-act__ok { left: calc(50% - 15px); bottom: 102px; z-index: 3; width: 30px; height: 30px; opacity: 0; overflow: visible; }
.as-act__ok circle { fill: #5CAA78; }
.as-act__ok path {
  fill: none; stroke: #0B1A12; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round;
  stroke-dasharray: 1; stroke-dashoffset: 1;
}
.as-act__step {
  bottom: 0; z-index: 1; border-radius: 5px 5px 0 0; transform-origin: 50% 100%; transform: scaleY(0);
  background: linear-gradient(180deg, rgba(var(--c), 0.34), rgba(var(--c), 0.1));
  box-shadow: inset 0 0 0 1px rgba(var(--c), 0.75);
}
.as-act__pole {
  left: calc(50% + 76px); bottom: 42px; z-index: 1; width: 2px; height: 56px; border-radius: 1px;
  background: #F2F1EE; transform-origin: 50% 100%; transform: scaleY(0);
}
.as-act__flag {
  left: calc(50% + 78px); bottom: 84px; z-index: 1; width: 20px; height: 14px; transform-origin: 0 50%; transform: scaleX(0);
  background: rgb(var(--c)); clip-path: polygon(0 0, 100% 50%, 0 100%);
}
`;
