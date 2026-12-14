import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { gsap } from "gsap";
import { run } from "../../ascent/runner";
import { Decode } from "../../ascent/why";
import { checkBlank, revealBlank } from "../api";
import { haptic } from "../haptics";
import { sfx } from "../sfx";
import { Count, GameProps, Score, paint, still, useCountdown, useRounds } from "./kit";

const RING = 2 * Math.PI * 20;
const SAME = "That prints it too, but it isn't one of the answers we take.";

type Phase = "live" | "checking" | "won" | "lost";
interface Res { out: string; err: string | null; note: boolean; tone: "live" | "ok" }
interface Sent { goal: string; ok: boolean; secs: number; answer: string }

const pot = (left: number, base: number) => Math.round(80 + 70 * Math.max(0, Math.min(1, left / base)));

const nudge = (out: string, goal: string): string | null => {
  if (!out || out === goal) return null;
  if (out.toLowerCase() === goal.toLowerCase()) return "Close. Check the capitals.";
  if (out.replace(/\s/g, "") === goal.replace(/\s/g, "")) return "Close. Check the spaces.";
  if (out.replace(/['"]/g, "") === goal.replace(/['"]/g, "")) return "Close. Check the quotes.";
  if (out.length > goal.length && out.includes(goal)) return "Close. It prints a bit too much.";
  if (out.length < goal.length && goal.includes(out)) return "Close. Something is still missing.";
  const n = Number(out), g = Number(goal);
  if (out.trim() && goal.trim() && !Number.isNaN(n) && !Number.isNaN(g)) return n > g ? "A number, but too big." : "A number, but too small.";
  return null;
};

export const Hermes: React.FC<GameProps> = ({ mission, finish, expired }) => {
  const r = useRounds(mission, finish, expired);
  const { round, hud } = r;
  const base = mission.seconds_per_round ?? 20;
  const ed = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const slot = useRef<HTMLSpanElement>(null);
  const bag = useRef<HTMLOListElement>(null);
  const flow = useRef<gsap.core.Timeline | null>(null);
  const busy = useRef(false);
  const first = useRef(true);
  const [phase, setPhase] = useState<Phase>("live");
  const [value, setValue] = useState("");
  const [res, setRes] = useState<Res | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [gained, setGained] = useState<number | null>(null);
  const [sent, setSent] = useState<Sent[]>([]);

  const task = useMemo(() => (round ? { name: round.name ?? "", value: round.value ?? "", left: round.left ?? "", right: round.right ?? "", goal: round.goal ?? "", answer: "", time: base } : null), [round, base]);

  const stage = useCallback((build: (tl: gsap.core.Timeline) => void) => {
    flow.current?.kill();
    const tl = gsap.timeline();
    flow.current = tl;
    build(tl);
  }, []);

  useEffect(() => () => { flow.current?.kill(); }, []);

  const shake = (amp = 10) => {
    if (!still() && ed.current) gsap.to(ed.current, { keyframes: { x: [0, -amp, amp * 0.9, -amp * 0.6, amp * 0.4, -2, 0] }, duration: 0.45, ease: "none", overwrite: "auto" });
  };

  const send = useCallback((ok: boolean) => stage((tl) => {
    const card = ed.current;
    if (!card) return;
    const d = (x: number) => (still() ? 0 : x);
    const chip = bag.current?.lastElementChild;
    if (ok) {
      tl.to(card, { scale: 0.97, duration: d(0.12), ease: "power2.in" }, d(0.5))
        .to(card, { x: () => window.innerWidth * 0.7, y: -46, rotation: 5, skewX: -10, opacity: 0, filter: "blur(6px)", duration: d(0.55), ease: "power3.in" }, d(0.64));
    } else {
      tl.to(card, { y: 34, rotation: -1.5, scale: 0.96, opacity: 0, filter: "blur(3px)", duration: d(0.5), ease: "power2.in" }, d(1.05));
    }
    if (chip && !still()) tl.fromTo(chip, { y: -26, scale: 0.6, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.7, ease: "back.out(2.2)" }, ok ? 0.9 : 1.35);
    tl.call(() => { if (r.last) r.end(false); else r.advance(); }, [], d(ok ? 1.25 : 1.65));
  }), [stage, r]);

  const settle = useCallback((ok: boolean, answer: string) => {
    if (!task) return;
    r.log.current.push(ok);
    const secs = Math.round(r.hud.elapsed() / 100) / 10;
    const g = r.hud.settle({ correct: ok, points: pot(base - secs, base) });
    setGained(g || null);
    setPhase(ok ? "won" : "lost");
    setSent((s) => [...s, { goal: task.goal, ok, secs, answer }]);
    if (ok) { sfx.correct(); haptic("success"); } else { sfx.wrong(); }
    send(ok);
  }, [r, base, task, send]);

  const submit = useCallback(async (text: string, quiet: boolean) => {
    if (!round || busy.current || phase !== "live") return;
    busy.current = true;
    setPhase("checking");
    try {
      const out = await checkBlank(round.id, text);
      if (out.correct) { busy.current = false; settle(true, text); return; }
      setPhase("live");
      if (quiet) setNote(SAME);
      else { haptic("error"); shake(); }
    } catch {
      setPhase("live");
    }
    busy.current = false;
  }, [round, phase, settle]);

  const timeUp = useCallback(async () => {
    if (!round || !task || phase === "won" || phase === "lost") return;
    busy.current = true;
    setPhase("lost");
    setNote(null);
    let answer = "";
    try { answer = (await revealBlank(round.id)).answer ?? ""; } catch { answer = ""; }
    if (answer && !still()) {
      for (let i = 1; i <= answer.length; i++) {
        await new Promise((ok) => window.setTimeout(ok, 55));
        setValue(answer.slice(0, i));
      }
    } else setValue(answer);
    if (answer) setRes({ ...run(task, answer), tone: "ok" });
    busy.current = false;
    settle(false, answer);
  }, [round, phase, settle, task]);

  const left = useCountdown(base, round?.id, phase === "live" || phase === "checking", () => { void timeUp(); });

  useEffect(() => {
    setValue(""); setRes(null); setNote(null); setGained(null); setPhase("live");
    busy.current = false;
    const card = ed.current;
    if (card) {
      if (first.current || still()) gsap.set(card, { clearProps: "all" });
      else gsap.fromTo(card, { x: -90, y: 0, rotation: -2, skewX: 6, opacity: 0, scale: 1, filter: "blur(4px)" },
        { x: 0, rotation: 0, skewX: 0, opacity: 1, filter: "blur(0px)", duration: 0.7, ease: "expo.out", clearProps: "all" });
    }
    first.current = false;
    const t = window.setTimeout(() => field.current?.focus({ preventScroll: true }), 40);
    return () => window.clearTimeout(t);
  }, [round?.id]);

  const edit = (raw: string) => {
    if (phase !== "live" || !task) return;
    const v = raw.slice(0, 32);
    setValue(v);
    if (!still() && slot.current) gsap.fromTo(slot.current, { scaleX: 1.09, scaleY: 0.88 }, { scaleX: 1, scaleY: 1, duration: 0.6, ease: "elastic.out(1, 0.32)", overwrite: true });
    if (!v.trim()) { setRes(null); setNote(null); return; }
    const out = run(task, v);
    const ok = out.err === null && out.out === task.goal;
    setRes({ ...out, tone: ok ? "ok" : "live" });
    setNote(out.err === null ? nudge(out.out, task.goal) : null);
    if (ok) void submit(v, true);
  };

  const enter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (!value.trim()) { haptic("error"); shake(); return; }
    void submit(value, false);
  };

  if (!round || !task) return null;
  const sec = Math.ceil(left);
  const hot = phase === "live" && left <= 5;
  const locked = phase === "won" || phase === "lost";
  const bonus = pot(left, base) * hud.multiplier;

  return (
    <div className="pn-arena pn-hm">
      <div className="pn-hm-top">
        <Count hud={hud} />
        <span className="pn-hm-track" aria-hidden="true">
          {Array.from({ length: hud.rounds }, (_, i) => (
            <i key={i} data-state={i < sent.length ? (sent[i].ok ? "ok" : "no") : i === hud.round ? "now" : undefined} />
          ))}
        </span>
        <Score hud={hud} gained={gained} />
      </div>

      <div className="pn-hm-wrap">
        <div ref={ed} className="pn-hm-ed" data-phase={phase} data-hot={hot || undefined} role="group"
             aria-label={`Make it print ${task.goal}`}>
          <div className="pn-hm-bar">
            <p className="pn-hm-goal">Make it print <b key={round.id}>{task.goal}</b></p>
            <span className="pn-hm-pot" data-off={locked || undefined} aria-label={`Worth ${bonus} points now`}>
              <i>+</i>{bonus}
            </span>
            <span className="pn-hm-ring" data-hot={hot || undefined} role="timer" aria-label={`${sec} seconds left`}>
              <svg viewBox="0 0 48 48" aria-hidden="true">
                <circle className="pn-hm-ring-track" cx="24" cy="24" r="20" />
                <circle className="pn-hm-ring-bar" cx="24" cy="24" r="20" strokeDasharray={`${RING} ${RING}`}
                        style={{ strokeDashoffset: RING * (1 - left / base) }} />
              </svg>
              <b key={hot ? sec : "calm"}>{sec}</b>
            </span>
          </div>
          <ol className="pn-hm-code" onClick={(e) => { if (!locked && e.target !== field.current) field.current?.focus({ preventScroll: true }); }}>
            <li className="pn-hm-ln"><span>{paint(`${task.name} = ${task.value}`)}</span></li>
            <li className="pn-hm-ln">
              <span className="pn-hm-q">
                {paint("print(")}
                <span ref={slot} className="pn-hm-slot" data-empty={value ? undefined : ""} data-state={phase}>
                  {task.left && <span className="pn-hm-lock">{paint(task.left)}</span>}
                  <i className="pn-hm-caret" aria-hidden="true" />
                  <input ref={field} className="pn-hm-blank" value={value} data-state={phase}
                         style={{ width: `${Math.max(3, value.length + 1)}ch` }}
                         onChange={(e) => edit(e.target.value)} onKeyDown={enter} readOnly={locked}
                         aria-label="The missing piece" autoComplete="off" autoCapitalize="off" autoCorrect="off"
                         spellCheck={false} enterKeyHint="send" maxLength={32} />
                </span>
                {paint(`${task.right})`)}
              </span>
            </li>
          </ol>
          <div className="pn-hm-out">
            <span className="pn-mono pn-hm-k">Output</span>
            <div className="pn-hm-res" aria-live="polite">
              {res && res.out !== "" && <Decode key={`${round.id}|${res.tone}`} className="pn-hm-val" tone={res.tone} text={res.out} />}
              {res && res.err && <Decode key={`${round.id}|err`} className="pn-hm-err" note={res.note} text={res.err} />}
              {note && <p className="pn-hm-note" key={note}>{note}</p>}
            </div>
            {phase === "won" && <span className="pn-hm-stamp" aria-hidden="true">Delivered</span>}
            {phase === "lost" && <span className="pn-hm-stamp" data-no="" aria-hidden="true">Returned</span>}
          </div>
          <p className="as-sr" aria-live="polite">{phase === "won" ? "Delivered." : phase === "lost" ? "Out of time. The answer is shown." : ""}</p>
        </div>
      </div>

      <div className="pn-hm-bagwrap">
        <p className="pn-mono pn-hm-bagk">Satchel</p>
        <ol ref={bag} className="pn-hm-bag" aria-label="Lines delivered">
          {sent.map((s, i) => (
            <li key={i} data-ok={s.ok || undefined} title={s.ok ? `Delivered in ${s.secs}s` : `It was ${s.answer}`}>
              <code>{s.goal}</code>
              <span className="pn-mono">{s.ok ? `${s.secs}s` : s.answer || "time"}</span>
            </li>
          ))}
          {Array.from({ length: Math.max(0, hud.rounds - sent.length) }, (_, i) => <li key={`e${i}`} className="pn-hm-bag-empty" aria-hidden="true" />)}
        </ol>
      </div>
    </div>
  );
};
