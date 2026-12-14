import React, { useCallback, useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { haptic } from "../product/haptics";
import { tokens } from "./wall";
import { stillMotion } from "./parts";
import { run } from "./runner";
import type { Task } from "./runner";

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);

const TASKS: Task[] = [
  { name: "name", value: '"pinnacle"', left: "name", right: "", goal: "PINNACLE!", answer: '.upper() + "!"', time: 15 },
  { name: "n", value: "17", left: "n", right: "", goal: "2", answer: " % 5", time: 15 },
  { name: "gods", value: '["Zeus", "Hera", "Hades"]', left: "gods", right: "", goal: "Hades rules", answer: '[-1] + " rules"', time: 15 },
  { name: "word", value: '"supmylO"', left: "word", right: "", goal: "Olympus!", answer: '[::-1] + "!"', time: 15 },
];
const RING = 2 * Math.PI * 20;
const GLYPHS = "{}()[];:<>=+*/#%".split("");
const SPARKS = Array.from({ length: 14 }, (_, i) => GLYPHS[(i * 7) % GLYPHS.length]);
const WINS: [string, string][] = [
  ["Nice.", "Now sharpen it on Pinnacle."],
  ["Fast hands.", "Pinnacle has harder ones."],
  ["Clean.", "Keep climbing on Pinnacle."],
  ["Too easy?", "Pinnacle gets tougher."],
];
const SLOW: [string, string][] = [
  ["Out of time.", "Pinnacle builds your speed."],
  ["Lacking speed?", "Try Pinnacle."],
  ["Too slow.", "Pinnacle fixes that."],
  ["Time's up.", "Get quicker on Pinnacle."],
];
const WRONG: [string, string][] = [
  ["Not quite.", "Pinnacle sharpens that."],
  ["So close.", "Train it on Pinnacle."],
  ["Not yet.", "Pinnacle gets you there."],
  ["Wrong one.", "Learn it properly on Pinnacle."],
];
const NOISE = "abcdefghijklmnopqrstuvwxyz0123456789{}[]()<>=+*/#%_:;";

type Phase = "idle" | "live" | "won" | "lost";
type Mark = "ok" | "fail" | null;
type Miss = "slow" | "wrong";
interface Res { out: string; err: string | null; note: boolean; tone: "live" | "ok" }

export const Decode: React.FC<{ text: string; className: string; tone?: string; note?: boolean }> = ({ text, className, tone, note }) => {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = el.textContent ?? "";
    if (stillMotion()) { el.textContent = text; return; }
    let keep = 0;
    while (keep < from.length && keep < text.length && from[keep] === text[keep]) keep++;
    const n = text.length - keep;
    const dur = Math.min(560, Math.max(240, n * 16));
    const t0 = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const p = Math.min(1, (now - t0) / dur);
      let out = text.slice(0, keep);
      for (let i = keep; i < text.length; i++) {
        const c = text[i];
        out += p >= 0.22 + ((i - keep) / Math.max(1, n)) * 0.78 || c === " " ? c : NOISE[Math.floor(Math.random() * NOISE.length)];
      }
      el.textContent = out;
      if (p < 1) raf = requestAnimationFrame(frame);
    };
    frame(t0);
    return () => cancelAnimationFrame(raf);
  }, [text]);
  return (
    <p className={className} data-tone={tone} data-note={note || undefined}>
      <span ref={ref} aria-hidden="true" />
      <span className="as-sr">{text}</span>
    </p>
  );
};

const paint = (line: string) => tokens(line).map(([tone, t], k) => (tone ? <span key={k} className={tone}>{t}</span> : t));
const dot = () => (window.innerWidth < 640 ? 92 : 112);
const round = (card: HTMLElement) => parseFloat(getComputedStyle(card).borderTopLeftRadius) || 22;
const shape = (card: HTMLElement, k: number, r0: number) => {
  const D = dot();
  const v = ((card.offsetHeight - D) / 2) * k, h = ((card.offsetWidth - D) / 2) * k;
  card.style.clipPath = `inset(${v}px ${h}px ${v}px ${h}px round ${r0 + (D / 2 - r0) * k}px)`;
};

export const Why: React.FC = () => {
  const root = useRef<HTMLElement>(null);
  const ed = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const slot = useRef<HTMLSpanElement>(null);
  const st = useRef({ phase: "idle" as Phase, at: 0, value: "", remain: TASKS[0].time, seen: false });
  const flow = useRef<gsap.core.Timeline | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [at, setAt] = useState(0);
  const [value, setValue] = useState("");
  const [res, setRes] = useState<Res | null>(null);
  const [left, setLeft] = useState(TASKS[0].time);
  const [result, setResult] = useState<Mark>(null);
  const [say, setSay] = useState<[string, string] | null>(null);
  const said = useRef({ ok: 0, slow: 0, wrong: 0 });
  const task = TASKS[at];

  const stage = useCallback((build: (tl: gsap.core.Timeline) => void) => {
    flow.current?.kill();
    const tl = gsap.timeline();
    flow.current = tl;
    build(tl);
  }, []);

  const live = useCallback(() => {
    const s = st.current;
    s.phase = "live";
    s.value = "";
    s.remain = TASKS[s.at].time;
    setPhase("live");
    setLeft(s.remain);
  }, []);

  const back = useCallback(() => stage((tl) => {
    const s = st.current;
    const card = ed.current, box = wrap.current;
    if (!card || !box) return;
    const still = stillMotion();
    const d = (x: number) => (still ? 0 : x);
    const next = (s.at + 1) % TASKS.length;
    s.at = next;
    s.value = "";
    setAt(next);
    setValue("");
    setRes(null);
    setLeft(TASKS[next].time);
    const wash = card.querySelector(".as-ed__wash");
    const mark = card.querySelector(".as-mark");
    const halo = box.querySelector(".as-ed-halo");
    const lines = card.querySelectorAll(".as-ed__ln, .as-ed__goal");
    const words = Array.from(box.querySelectorAll(".as-ed-say span"));
    const r0 = round(card);
    const grow = { k: 1 };
    const fit = () => shape(card, grow.k, r0);
    tl.to(words, { opacity: 0, y: -10, filter: "blur(6px)", duration: d(0.28), stagger: d(0.025), ease: "power2.in" }, 0)
      .to(mark, { autoAlpha: 0, scale: 0.6, duration: d(0.22), ease: "power2.in" }, 0)
      .to(halo, { opacity: 0, scale: 0.7, duration: d(0.35), ease: "power2.in" }, 0)
      .to(grow, { k: 0, duration: d(0.8), ease: "expo.inOut", onUpdate: fit, onComplete: fit }, d(0.06))
      .to(wash, { opacity: 0, duration: d(0.5), ease: "power2.out" }, d(0.5))
      .fromTo(lines, { y: 16, autoAlpha: 0 }, {
        y: 0, autoAlpha: 1, duration: d(0.75), stagger: d(0.07), ease: "expo.out", immediateRender: false,
      }, d(0.45))
      .call(live, [], d(0.55))
      .call(() => {
        setResult(null);
        setSay(null);
        gsap.set([card, wash, mark, halo, ...Array.from(lines), ...words], { clearProps: "all" });
      }, [], d(1.35));
  }), [stage, live]);

  const morph = useCallback((ok: boolean) => stage((tl) => {
    const card = ed.current, box = wrap.current;
    if (!card || !box) return;
    const still = stillMotion();
    const d = (x: number) => (still ? 0 : x);
    const W = card.offsetWidth, H = card.offsetHeight;
    const c = card.getBoundingClientRect();
    const sb = slot.current?.getBoundingClientRect();
    const X = sb ? sb.left + sb.width / 2 - c.left : W / 2;
    const Y = sb ? sb.top + sb.height / 2 - c.top : H / 2;
    const R = Math.hypot(Math.max(X, W - X), Math.max(Y, H - Y)) + 2;
    const r0 = round(card);
    const shrink = { k: 0 };
    const fit = () => shape(card, shrink.k, r0);
    const wash = card.querySelector(".as-ed__wash");
    const mark = card.querySelector(".as-mark");
    const halo = box.querySelector(".as-ed-halo");
    const paths = card.querySelectorAll(ok ? ".as-mark__ok" : ".as-mark__no");
    const words = box.querySelectorAll(".as-ed-say span");
    tl.fromTo(wash, { clipPath: `circle(0px at ${X}px ${Y}px)`, opacity: 1 },
      { clipPath: `circle(${R}px at ${X}px ${Y}px)`, duration: d(0.6), ease: "power3.in" }, 0)
      .to(shrink, { k: 1, duration: d(0.85), ease: "expo.inOut", onUpdate: fit, onComplete: fit }, d(0.38))
      .fromTo(halo, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: d(0.8), ease: "expo.out" }, d(0.95))
      .set(mark, { autoAlpha: 1 }, d(1.04))
      .fromTo(paths, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: d(0.38), stagger: d(0.1), ease: "power2.out" }, d(1.04))
      .fromTo(words, { opacity: 0, yPercent: 80, filter: "blur(8px)" },
        { opacity: 1, yPercent: 0, filter: "blur(0px)", duration: d(0.8), stagger: d(0.055), ease: "expo.out" }, d(1.3));
    if (!still) {
      tl.call(() => haptic(ok ? "win" : "error"), [], 1.12);
      if (ok) {
        tl.to(card, { scale: 0.86, duration: 0.1, ease: "power2.in" }, 1.02)
          .to(card, { scale: 1, duration: 1.1, ease: "elastic.out(1.1, 0.32)" }, 1.12);
      } else {
        tl.to(card, { keyframes: { x: [0, -14, 12, -8, 5, -2, 0] }, duration: 0.55, ease: "none" }, 1.12);
      }
      const sparks = box.querySelectorAll<HTMLElement>(".as-spark");
      sparks.forEach((el, i) => {
        const a = (i / sparks.length) * Math.PI * 2 + gsap.utils.random(-0.3, 0.3);
        const far = gsap.utils.random(ok ? 92 : 70, ok ? 175 : 125);
        tl.fromTo(el, { x: 0, y: 0, scale: 0.4, rotation: 0, opacity: 1 }, {
          x: Math.cos(a) * far, y: Math.sin(a) * far + (ok ? 0 : 46), scale: 1,
          rotation: gsap.utils.random(-140, 140), opacity: 0, duration: ok ? 1.05 : 0.9, ease: "power3.out", immediateRender: false,
        }, 1.1);
      });
    }
    tl.call(back, [], ok ? 3.15 : 3.25);
  }), [stage, back]);

  const finish = useCallback((ok: boolean, miss: Miss = "slow") => {
    const s = st.current;
    s.phase = ok ? "won" : "lost";
    setPhase(s.phase);
    setResult(ok ? "ok" : "fail");
    const kind = ok ? "ok" : miss;
    const list = ok ? WINS : miss === "slow" ? SLOW : WRONG;
    setSay(list[said.current[kind]++ % list.length]);
    haptic(ok ? "success" : "lose");
    const still = stillMotion();
    stage((tl) => {
      if (ok) { tl.call(morph, [true], still ? 1.2 : 0.6); return; }
      const card = ed.current;
      if (card && !still) tl.to(card, { keyframes: { x: [0, -12, 10, -7, 4, -2, 0] }, duration: 0.5, ease: "none" }, 0);
      tl.call(morph, [false], still ? 1.2 : 0.7);
    });
  }, [stage, morph]);

  const nudge = () => {
    if (stillMotion()) return;
    if (slot.current) {
      gsap.fromTo(slot.current, { scaleX: 1.09, scaleY: 0.88 }, { scaleX: 1, scaleY: 1, duration: 0.6, ease: "elastic.out(1, 0.32)", overwrite: true });
    }
    if (ed.current) gsap.fromTo(ed.current, { y: 2.5 }, { y: 0, duration: 0.55, ease: "elastic.out(1, 0.4)", overwrite: "auto" });
  };

  const edit = useCallback((raw: string) => {
    const s = st.current;
    if (s.phase !== "live") return;
    const v = raw.slice(0, 32);
    if (v === s.value) return;
    s.value = v;
    setValue(v);
    nudge();
    if (!v.trim()) { setRes(null); return; }
    const cur = TASKS[s.at];
    const r = run(cur, v);
    const ok = r.err === null && r.out === cur.goal;
    setRes({ ...r, tone: ok ? "ok" : "live" });
    if (ok) finish(true);
  }, [finish]);

  useEffect(() => {
    if (phase !== "live") return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const s = st.current;
      const now = performance.now();
      if (s.seen && !document.hidden) s.remain -= (now - last) / 1000;
      last = now;
      if (s.remain > 0) { setLeft(s.remain); return; }
      window.clearInterval(id);
      setLeft(0);
      finish(false);
    }, 50);
    return () => window.clearInterval(id);
  }, [phase, finish]);

  useEffect(() => () => { flow.current?.kill(); }, []);

  useEffect(() => {
    const card = ed.current;
    if (!card) return;
    const kick = () => { if (st.current.phase === "idle") live(); };
    if (typeof IntersectionObserver === "undefined") { st.current.seen = true; kick(); return; }
    const io = new IntersectionObserver(([e]) => {
      st.current.seen = e.intersectionRatio >= 0.35;
      if (e.intersectionRatio >= 0.6) kick();
    }, { threshold: [0, 0.35, 0.6, 1] });
    io.observe(card);
    const onKey = (e: KeyboardEvent) => {
      const input = field.current;
      const s = st.current;
      if (!s.seen || !input || s.phase !== "live" || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.length !== 1 || e.key === " ") return;
      const focus = document.activeElement;
      if (focus === input || (focus instanceof HTMLElement && (focus.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(focus.tagName)))) return;
      e.preventDefault();
      input.focus({ preventScroll: true });
      edit(s.value + e.key);
    };
    window.addEventListener("keydown", onKey);
    return () => { io.disconnect(); window.removeEventListener("keydown", onKey); };
  }, [live, edit]);

  const enter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const s = st.current;
    if (s.phase !== "live") return;
    if (!s.value.trim()) {
      haptic("error");
      if (!stillMotion() && ed.current) {
        gsap.to(ed.current, { keyframes: { x: [0, -10, 9, -6, 4, -2, 0] }, duration: 0.45, ease: "none", overwrite: "auto" });
      }
      return;
    }
    const cur = TASKS[s.at];
    const r = run(cur, s.value);
    const ok = r.err === null && r.out === cur.goal;
    setRes({ ...r, tone: ok ? "ok" : "live" });
    finish(ok, "wrong");
  };

  useGSAP(() => {
    const el = root.current;
    const card = ed.current;
    if (!el || !card || stillMotion()) return;
    const big = el.querySelector(".as-why__big");
    if (big) {
      const split = SplitText.create(big, { type: "words" });
      gsap.fromTo(split.words, { opacity: 0.14 }, {
        opacity: 1, ease: "none", stagger: 0.1,
        scrollTrigger: { trigger: big, start: "top 82%", end: "bottom 42%", scrub: true },
      });
    }
    gsap.from(el.querySelector(".as-why__text"), {
      y: 24, autoAlpha: 0, duration: 0.9, ease: "expo.out",
      scrollTrigger: { trigger: el.querySelector(".as-why__text"), start: "top 92%" },
    });
    gsap.from(card, {
      y: 50, autoAlpha: 0, duration: 0.7, ease: "expo.out",
      scrollTrigger: { trigger: card, start: "top 96%" },
    });
    const inner = el.querySelector<HTMLElement>(".as-why__in") ?? card;
    ScrollTrigger.create({
      trigger: inner,
      start: () => (inner.offsetHeight + 72 <= window.innerHeight ? "center center" : "bottom bottom-=32"),
      end: () => `+=${Math.round(window.innerHeight * 0.5)}`,
      pin: el, invalidateOnRefresh: true,
    });
  }, { scope: root });

  const busy = phase === "won" || phase === "lost";
  const sec = Math.ceil(left);
  const hot = phase === "live" && left <= 5;

  return (
    <section ref={root} className="as-why" id="why" aria-labelledby="as-why-big">
      <div className="as-why__in as-pad">
        <p className="as-label as-why__tag">(Why Pinnacle)</p>
        <h2 id="as-why-big" className="as-why__big">
          <span>Tutorials make it look easy.</span>{" "}
          <span>Then you open a blank file.<i className="as-why__caret" aria-hidden="true" /></span>
        </h2>
        <p className="as-why__text">No videos. Every lesson is a problem you solve yourself. Try these.</p>

        <div ref={wrap} className="as-ed-wrap" data-result={result ?? undefined}>
          <i className="as-ed-halo" aria-hidden="true" />
          <div ref={ed} className="as-ed" data-phase={phase} data-hot={hot || undefined} role="group"
               aria-label={`Coding challenge: make it print ${task.goal} in ${task.time} seconds`}>
            <div className="as-ed__bar">
              <p className="as-ed__goal">Make it print <b key={at}>{task.goal}</b></p>
              <span className="as-ring" data-on={phase === "live" || undefined} data-hot={hot || undefined}
                    role="timer" aria-label={`${sec} seconds left`}>
                <svg viewBox="0 0 48 48" aria-hidden="true">
                  <circle className="as-ring__track" cx="24" cy="24" r="20" />
                  <circle className="as-ring__bar" cx="24" cy="24" r="20" strokeDasharray={`${RING} ${RING}`}
                          style={{ strokeDashoffset: RING * (1 - left / task.time) }} />
                </svg>
                <b key={hot ? sec : "calm"}>{sec}</b>
              </span>
            </div>
            <ol className="as-ed__code" onClick={(e) => { if (!busy && e.target !== field.current) field.current?.focus({ preventScroll: true }); }}>
              <li className="as-ed__ln"><span className="as-ed__txt">{paint(`${task.name} = ${task.value}`)}</span></li>
              <li className="as-ed__ln">
                <span className="as-ed__txt as-ed__q">
                  {paint("print(")}
                  <span ref={slot} className="as-slot" data-empty={value ? undefined : ""} data-state={phase}>
                    <span className="as-slot__lock">{paint(task.left)}</span>
                    <i className="as-slot__caret" aria-hidden="true" />
                    <input ref={field} className="as-blank" value={value} data-state={phase}
                           style={{ width: `${Math.max(4, value.length + 1)}ch` }}
                           onChange={(e) => edit(e.target.value)}
                           onKeyDown={enter}
                           aria-label={`Finish the code after ${task.left}`} autoComplete="off" autoCapitalize="off" autoCorrect="off"
                           spellCheck={false} enterKeyHint="done" maxLength={32} />
                  </span>
                  {paint(`${task.right})`)}
                </span>
              </li>
            </ol>
            <div className="as-ed__out">
              <span className="as-label as-ed__k">Output</span>
              <div className="as-ed__res" aria-live="polite">
                {res && res.out !== "" && <Decode key={`${at}|${res.tone}`} className="as-ed__val" tone={res.tone} text={res.out} />}
                {res && res.err && <Decode key={`${at}|err`} className="as-ed__err" note={res.note} text={res.err} />}
              </div>
            </div>
            <i className="as-ed__wash" aria-hidden="true" />
            <svg className="as-mark" viewBox="0 0 48 48" aria-hidden="true">
              <path className="as-mark__ok" d="M13.5 25.5 21 33l14-17" pathLength={1} />
              <path className="as-mark__no" d="M16.5 16.5 31.5 31.5" pathLength={1} />
              <path className="as-mark__no" d="M31.5 16.5 16.5 31.5" pathLength={1} />
            </svg>
            <p className="as-sr" aria-live="polite">
              {phase === "won" || phase === "lost" ? (say ?? []).join(" ") : ""}
            </p>
          </div>
          <div className="as-sparks" aria-hidden="true">
            {SPARKS.map((g, i) => <i key={i} className="as-spark">{g}</i>)}
          </div>
          <p className="as-ed-say" aria-hidden="true">
            {say && [say[0], ...say[1].split(" ")].map((w, i) => (
              <React.Fragment key={i}>{i > 0 && " "}<span data-lead={i === 0 || undefined}>{w}</span></React.Fragment>
            ))}
          </p>
        </div>
      </div>
    </section>
  );
};

export const WHY_CSS = `
.as-why { position: relative; padding: clamp(100px, 12vw, 180px) 0 clamp(100px, 11vw, 170px); }
.as-why__in { display: flex; flex-direction: column; align-items: center; text-align: center; }
.as-why__tag { color: var(--faint); margin-bottom: 22px; }
.as-why__big {
  max-width: 13em; font-size: clamp(40px, 5.6vw, 92px); font-weight: 500;
  letter-spacing: -0.045em; line-height: 1.02; text-wrap: balance;
}
.as-why__caret {
  display: inline-block; width: 0.055em; height: 0.82em; margin-left: 0.06em; vertical-align: -0.06em;
  background: var(--accent); animation: as-blink 1.05s steps(1) infinite;
}
.as-why__text {
  margin-top: 26px; max-width: 34em; font-size: clamp(16px, 1.3vw, 19px); line-height: 1.55;
  color: var(--dim); text-wrap: balance;
}
@keyframes as-blink { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }

.as-ed-wrap {
  position: relative; display: flex; align-items: center; justify-content: center;
  width: 100%; max-width: 960px; margin-top: clamp(48px, 6vw, 88px);
}
.as-ed-halo {
  position: absolute; left: 50%; top: 50%; width: 380px; height: 380px; margin: -190px 0 0 -190px;
  border-radius: 50%; pointer-events: none; opacity: 0;
  background: radial-gradient(closest-side, rgba(92, 196, 138, 0.42), rgba(92, 196, 138, 0.12) 55%, transparent);
}
.as-ed-wrap[data-result="fail"] .as-ed-halo {
  background: radial-gradient(closest-side, rgba(214, 112, 92, 0.38), rgba(214, 112, 92, 0.1) 55%, transparent);
}
.as-ed {
  position: relative; z-index: 1; width: 100%; text-align: left;
  border-radius: 22px; overflow: hidden;
  background: linear-gradient(180deg, #18181B 0%, #111113 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1), inset 0 0 0 1px var(--line-2), 0 70px 120px -50px rgba(0, 0, 0, 0.95), 0 0 0 1px rgba(0, 0, 0, 0.6);
}
.as-ed::after {
  content: ""; position: absolute; inset: 0; z-index: 1; border-radius: inherit; pointer-events: none;
  box-shadow: inset 0 0 0 1px rgba(127, 199, 156, 0.45); opacity: 0; transition: opacity 400ms ease, box-shadow 400ms ease;
}
.as-ed[data-phase="won"]::after { opacity: 1; }
.as-ed[data-hot]::after { opacity: 1; box-shadow: inset 0 0 0 1px rgba(226, 112, 63, 0.6), inset 0 0 60px -20px rgba(226, 112, 63, 0.4); }
.as-ed[data-phase="lost"]::after { opacity: 1; box-shadow: inset 0 0 0 1.5px rgba(227, 154, 140, 0.6), inset 0 0 60px -20px rgba(227, 154, 140, 0.35); }
.as-ed__wash {
  position: absolute; inset: 0; z-index: 3; pointer-events: none; opacity: 0;
  background: radial-gradient(90% 90% at 50% 40%, #86DCAB 0%, #4FAE7B 55%, #3A8F62 100%);
}
.as-ed-wrap[data-result="fail"] .as-ed__wash {
  background: radial-gradient(90% 90% at 50% 40%, #E59A88 0%, #C8644F 55%, #A44B3B 100%);
}
.as-mark {
  position: absolute; left: 50%; top: 50%; z-index: 4; width: 56px; height: 56px; margin: -28px 0 0 -28px;
  pointer-events: none; opacity: 0; visibility: hidden; overflow: visible;
}
.as-mark path { fill: none; stroke-width: 4.2; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 1; stroke-dashoffset: 1; }
.as-mark__ok { stroke: #0B1A12; }
.as-mark__no { stroke: #2B0F0A; }
.as-ed-wrap:not([data-result="ok"]) .as-mark__ok, .as-ed-wrap:not([data-result="fail"]) .as-mark__no { display: none; }
.as-sparks { position: absolute; left: 50%; top: 50%; z-index: 2; width: 0; height: 0; pointer-events: none; }
.as-spark {
  position: absolute; left: -0.3em; top: -0.65em; opacity: 0;
  font-family: var(--mono); font-size: 19px; font-style: normal; font-weight: 600; color: #8FE0B2;
}
.as-ed-wrap[data-result="fail"] .as-spark { color: #E8A193; }
.as-ed-say {
  position: absolute; left: 50%; top: calc(50% + 82px); z-index: 3; width: min(92%, 26em); margin: 0;
  transform: translateX(-50%); text-align: center; pointer-events: none; text-wrap: balance;
  font-size: clamp(18px, 1.7vw, 24px); font-weight: 500; letter-spacing: -0.025em; line-height: 1.3; color: var(--text);
}
.as-ed-say span { display: inline-block; opacity: 0; white-space: nowrap; }
.as-ed-say [data-lead] { color: #9ED8B5; }
.as-ed-wrap[data-result="fail"] .as-ed-say [data-lead] { color: #EBA696; }

.as-ed__bar {
  position: relative; z-index: 2; display: flex; align-items: center; justify-content: space-between; gap: 16px;
  min-height: 68px; padding: 10px 12px 10px 26px; border-bottom: 1px solid var(--line);
}
.as-ed__goal { font-family: var(--mono); font-size: 14px; font-weight: 500; letter-spacing: 0.02em; text-transform: uppercase; color: var(--dim); }
.as-ed__goal b { display: inline-block; font-weight: 500; text-transform: none; color: var(--text); animation: as-res-in 500ms var(--ease-out) both; }
.as-ring {
  position: relative; flex: none; width: 48px; height: 48px; padding: 0; border: 0; background: none; color: var(--text);
  transition: opacity 300ms ease;
}
.as-ring:not([data-on]) { opacity: 0.5; }
.as-ring svg { width: 100%; height: 100%; transform: rotate(-90deg); overflow: visible; }
.as-ring circle { fill: none; stroke-width: 3; transition: stroke 200ms ease; }
.as-ring__track { stroke: rgba(255, 255, 255, 0.1); }
.as-ring__bar { stroke: var(--text); stroke-linecap: round; transition: stroke-dashoffset 60ms linear, stroke 200ms ease; }
.as-ring[data-hot] .as-ring__bar { stroke: var(--accent); }
.as-ring[data-hot] svg { animation: as-beat 1s ease-in-out infinite; }
.as-ed[data-phase="lost"] .as-ring__track { stroke: rgba(227, 154, 140, 0.7); }
.as-ed[data-phase="lost"] .as-ring b { color: #E39A8C; }
.as-ring b {
  position: absolute; inset: 0; display: grid; place-items: center;
  font-family: var(--mono); font-size: 16px; font-weight: 500; font-variant-numeric: tabular-nums;
}
.as-ring[data-hot] b { color: var(--accent); animation: as-tick 600ms var(--ease-out) both; }
@keyframes as-tick { from { transform: scale(1.45); } }
@keyframes as-beat {
  0%, 30%, 100% { transform: rotate(-90deg) scale(1); }
  12% { transform: rotate(-90deg) scale(1.14); }
  20% { transform: rotate(-90deg) scale(1.04); }
}

.as-ed__code {
  position: relative; z-index: 2; counter-reset: ln; padding: 34px 0 38px; cursor: text;
  font-family: var(--mono); font-size: clamp(16px, 1.8vw, 24px); line-height: 1.9; color: var(--text);
}
.as-ed__ln { display: flex; counter-increment: ln; white-space: pre; }
.as-ed__ln::before {
  content: counter(ln); flex: 0 0 auto; width: 70px; padding-right: 28px; text-align: right;
  color: rgba(242, 241, 238, 0.24);
}
.as-ed__q { display: inline-flex; align-items: baseline; }
.as-slot {
  position: relative; display: inline-flex; align-items: center; margin: 0 2px; padding-left: 0.4ch; border-radius: 7px;
  background: rgba(255, 255, 255, 0.07); box-shadow: inset 0 0 0 1px rgba(242, 241, 238, 0.22); cursor: text;
  transition: box-shadow 200ms ease, background-color 200ms ease;
}
.as-slot:hover { background: rgba(255, 255, 255, 0.1); }
.as-slot:focus-within { background: rgba(255, 255, 255, 0.1); box-shadow: inset 0 0 0 1.5px var(--accent); }
.as-slot[data-state="won"] {
  background: rgba(127, 199, 156, 0.14); box-shadow: inset 0 0 0 1.5px rgba(127, 199, 156, 0.7), 0 0 26px -4px rgba(127, 199, 156, 0.5);
  animation: as-slot-won 520ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
.as-slot[data-state="lost"] {
  background: rgba(227, 154, 140, 0.1); box-shadow: inset 0 0 0 1.5px rgba(227, 154, 140, 0.55);
  animation: as-slot-lost 480ms linear;
}
@keyframes as-slot-won { 0% { transform: scale(1); } 28% { transform: scale(1.09, 0.92); } 56% { transform: scale(0.98, 1.03); } 100% { transform: scale(1); } }
@keyframes as-slot-lost {
  0% { transform: translateX(0); } 22% { transform: translateX(-7px); } 50% { transform: translateX(3px); }
  76% { transform: translateX(-1px); } 100% { transform: translateX(0); }
}
.as-slot__lock { position: relative; padding-right: 1px; pointer-events: none; }
.as-slot__lock::after {
  content: ""; position: absolute; left: 0; right: 1px; bottom: 0.08em; height: 1px; border-radius: 1px;
  background: currentColor; opacity: 0.35;
}
.as-blank {
  box-sizing: content-box; height: 1.5em; min-width: 3ch; padding: 0 0.4ch 0 0;
  font: inherit; color: #A9B9CF; background: transparent; border: 0; border-radius: 0 7px 7px 0; outline: none;
  caret-color: var(--accent); transition: color 200ms ease;
}
.as-blank[data-state="won"] { color: #9ED8B5; }
.as-blank[data-state="lost"] { color: #E39A8C; }
.as-slot__caret {
  position: absolute; right: auto; top: 50%; width: 2px; height: 1.05em; margin: -0.52em 0 0 1px; pointer-events: none;
  background: var(--accent); animation: as-blink 1.05s steps(1) infinite;
}
.as-ed:not([data-phase="idle"]):not([data-phase="live"]) .as-slot__caret,
.as-slot:focus-within .as-slot__caret, .as-slot:not([data-empty]) .as-slot__caret { display: none; }
.as-ed__out {
  position: relative; z-index: 2; display: flex; flex-direction: column; gap: 10px;
  min-height: 116px; padding: 18px 26px 24px; border-top: 1px solid var(--line); background: rgba(0, 0, 0, 0.22);
}
.as-ed__k { color: var(--faint); }
.as-ed__res { display: flex; flex-direction: column; gap: 4px; min-height: 1.6em; }
.as-ed__val {
  font-family: var(--mono); font-size: clamp(16px, 1.5vw, 20px); line-height: 1.6; color: var(--text);
  white-space: pre-wrap; overflow-wrap: anywhere; transform-origin: 0 50%;
  animation: as-res-in 420ms var(--ease-out) both;
}
.as-ed__val[data-tone="ok"] {
  color: #9ED8B5; text-shadow: 0 0 28px rgba(126, 211, 160, 0.6);
  animation: as-pop 800ms cubic-bezier(0.2, 1.7, 0.35, 1) both;
}
.as-ed__err {
  font-family: var(--mono); font-size: clamp(13px, 1.1vw, 15px); line-height: 1.6; color: #E39A8C;
  white-space: pre-wrap; overflow-wrap: anywhere; animation: as-res-in 380ms var(--ease-out) both;
}
.as-ed__err[data-note] { color: var(--faint); }
@keyframes as-res-in { from { opacity: 0; transform: translateY(0.45em); filter: blur(4px); } }
@keyframes as-pop { from { opacity: 0; transform: scale(0.55); } }

@media (max-width: 640px) {
  .as-ed { border-radius: 18px; }
  .as-ed__bar { min-height: 60px; padding: 8px 8px 8px 16px; gap: 10px; }
  .as-ed__goal { font-size: 12px; }
  .as-ring { width: 42px; height: 42px; }
  .as-ring b { font-size: 14px; }
  .as-ed__code { padding: 22px 0 26px; font-size: 15px; overflow-x: auto; }
  .as-ed__ln::before { width: 32px; padding-right: 12px; }
  .as-ed__out { padding: 14px 16px 18px; min-height: 104px; }
  .as-ed__val { font-size: 15px; }
  .as-ed__err { font-size: 13px; }
  .as-mark { width: 46px; height: 46px; margin: -23px 0 0 -23px; }
  .as-ed-say { top: calc(50% + 68px); font-size: 17px; }
}
@media (max-width: 360px) {
  .as-ed__code { font-size: 14px; }
  .as-ed__ln::before { width: 28px; padding-right: 10px; }
}
@media (prefers-reduced-motion: reduce) {
  .as-ring b, .as-ring svg, .as-ed__goal b, .as-ed__val, .as-ed__err, .as-slot { animation: none; }
}
`;
