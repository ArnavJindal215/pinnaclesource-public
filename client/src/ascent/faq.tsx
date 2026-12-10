import React, { useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

import { Mono } from "./parts";
import { clamp01 } from "./atlas";
import { useCompanion } from "./companion";
import { useEntry } from "./story";
import { useSheet, climbSize, peakOf, fallDir, onPeak } from "./sections";

export const FAQ: Array<{ q: string; a: React.ReactNode }> = [
  { q: "How much does it cost?",
    a: "Nothing. There's no paid plan and no ads." },
  { q: "What can I learn on Pinnacle?",
    a: "Python for now, from your first print() to classes, files and web APIs. JavaScript, SQL, TypeScript, Go and Rust are on the way." },
  { q: "Do I need any coding experience?",
    a: "No. The first topic starts with your first line of Python. Each module then works up through five difficulties: Easy, Medium, Hard, Expert and Master." },
  { q: "Do I need to install anything?",
    a: "No. Everything runs in your browser. Python loads the first time you open a coding question." },
  { q: "How do I know if my code is right?",
    a: <>Press <b>Run</b> to try your code in your browser as often as you like. When you're ready, press <b>Submit</b> and you'll know in seconds. There's no single right answer: any solution that works will pass.</> },
  { q: "What are the trials and the monsters?",
    a: "Trials are timed games, one in each temple of the gods. Each one opens when its module is half done. Every module ends with a fight against a monster from Greek myth: get its health to zero before time runs out. After a fight, the monster rests for three hours." },
  { q: "How do lives work?",
    a: "You have five. A wrong first answer in a run costs one, and you get one back every 10 minutes." },
  { q: "Can kids use Pinnacle?",
    a: "Yes, Pinnacle is open to any age. If you're under 18, a parent or guardian has to agree by email before your account can be used." },
  { q: "What do you do with my data?",
    a: "Only what's needed to run your account and save your progress. We don't sell it, we don't show ads, and we don't use it to train AI." },
  { q: "Can I delete my account?",
    a: "Yes, at any time from your Profile page. Your account and progress are deleted straight away." },
];

const CONTACT = "support@climbpinnacle.org";

export const TheQuestions: React.FC = () => {
  const reduce = useReducedMotion();
  const wrap = useRef<HTMLDivElement>(null);
  const entry = useEntry(wrap);

  const sheet = useSheet(entry, !!reduce);

  useCompanion("questions", () => {
    const el = wrap.current;
    const dot = document.querySelector<SVGCircleElement>(".as-climb__dot");
    if (!el || !dot) return null;
    const e = entry.get();
    if (e <= 0 || e >= 1 || el.getBoundingClientRect().top >= window.innerHeight) return null;
    const size = climbSize();
    const pk = peakOf(dot);
    const dir = fallDir(pk.x);
    const st = onPeak(pk, size, dir * 90);
    const t = clamp01(e * 2);
    return {
      w: 1,
      pose: {
        x: st.x + dir * window.innerWidth * 0.08 * t,
        y: st.y + (window.innerHeight * 1.2 - st.y) * t * t,
        size, alpha: 1, rot: dir * (90 + 200 * t),
      },
    };
  });

  const [open, setOpen] = useState<Set<number>>(() => new Set([0]));
  const toggle = (i: number) => setOpen((was) => {
    const next = new Set(was);
    if (next.has(i)) next.delete(i); else next.add(i);
    return next;
  });

  return (
    <motion.div className="as-sheet as-faq" ref={wrap} style={sheet}>
      <section className="as-faq__in as-pad as-wide" id="faq" aria-labelledby="as-faq-h">
        <header className="as-faq__head">
          <div>
            <Mono color="var(--as-route)" size="0.66rem">FAQ · {String(FAQ.length).padStart(2, "0")} questions</Mono>
            <h2 className="as-h2 as-faq__h" id="as-faq-h">Before you start.</h2>
          </div>
          <p className="as-faq__more">
            Still wondering about something?
            <a className="as-faq__mail" href={`mailto:${CONTACT}`}>{CONTACT}</a>
          </p>
        </header>

        <ol className="as-faq__list">
          {FAQ.map(({ q, a }, i) => {
            const on = open.has(i);
            return (
              <li className="as-faq__item" key={q} data-open={on || undefined}>
                <h3 className="as-faq__qh">
                  <button type="button" className="as-faq__q" id={`as-faq-q${i}`}
                          aria-expanded={on} aria-controls={`as-faq-a${i}`} onClick={() => toggle(i)}>
                    <span className="as-faq__n" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                    <span className="as-faq__qt">{q}</span>
                    <span className="as-faq__sign" aria-hidden="true"><i /><i /></span>
                  </button>
                </h3>
                <div className="as-faq__body" id={`as-faq-a${i}`} role="region" aria-labelledby={`as-faq-q${i}`}>
                  <div className="as-faq__clip"><p className="as-faq__a">{a}</p></div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </motion.div>
  );
};

export const FAQ_CSS = `
.as-faq__in {
  padding-top: clamp(5.5rem, 15vh, 10rem);
  padding-bottom: calc(100vh + clamp(5rem, 12vh, 8rem));
}
.as-faq__head {
  display: flex; align-items: flex-end; justify-content: space-between; gap: 2rem 4rem; flex-wrap: wrap;
  padding-bottom: clamp(2.2rem, 5vh, 3.4rem);
}
.as-faq__h { color: var(--as-ink); margin-top: 1.1rem; font-size: clamp(2.6rem, 7vw, 6.4rem); line-height: 0.92; }
.as-faq__more {
  margin: 0; display: grid; gap: 0.45rem; justify-items: start;
  color: var(--as-ink-soft); font-size: 0.95rem; line-height: 1.5;
}
.as-faq__mail {
  color: var(--as-ink); text-decoration: none; font-weight: 500;
  border-bottom: 1px solid var(--as-contour); padding-bottom: 2px;
  transition: color 200ms ease, border-color 200ms ease;
}
@media (hover: hover) { .as-faq__mail:hover { color: var(--as-route); border-color: currentColor; } }

.as-faq__list { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--as-contour); }
.as-faq__item { position: relative; border-bottom: 1px solid var(--as-contour-faint); }
.as-faq__item::before {
  content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 2px;
  background: var(--as-route); transform: scaleY(0); transform-origin: 50% 0;
  transition: transform 420ms cubic-bezier(.2,.7,.2,1);
}
.as-faq__item[data-open]::before { transform: none; }
.as-faq__qh { margin: 0; font: inherit; }
.as-faq__q {
  all: unset; box-sizing: border-box; cursor: pointer; width: 100%;
  display: grid; grid-template-columns: clamp(3rem, 7vw, 6.5rem) minmax(0, 1fr) auto; align-items: center;
  gap: 1rem; padding: clamp(1.3rem, 2.6vh, 1.8rem) 0 clamp(1.3rem, 2.6vh, 1.8rem) clamp(0.9rem, 1.6vw, 1.4rem);
  color: var(--as-ink);
}
.as-faq__q:focus-visible { outline: 2px solid var(--as-route); outline-offset: -2px; }
.as-faq__n {
  font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 0.72rem; letter-spacing: 0.14em;
  color: var(--as-ink-faint); transition: color 220ms ease;
}
.as-faq__qt {
  font-variation-settings: 'wdth' 104, 'wght' 640;
  font-size: clamp(1.12rem, 1.9vw, 1.7rem); letter-spacing: -0.018em; line-height: 1.2;
  transition: color 220ms ease, transform 320ms cubic-bezier(.2,.7,.2,1);
}
.as-faq__sign {
  position: relative; width: 44px; height: 44px; border-radius: 50%;
  border: 1px solid var(--as-contour); color: var(--as-ink-mid);
  transition: background 240ms ease, border-color 240ms ease, color 240ms ease, transform 420ms cubic-bezier(.2,.7,.2,1);
}
.as-faq__sign i {
  position: absolute; left: 50%; top: 50%; width: 14px; height: 1.5px; margin: -0.75px 0 0 -7px;
  background: currentColor; transition: transform 320ms cubic-bezier(.2,.7,.2,1);
}
.as-faq__sign i + i { transform: rotate(90deg); }
.as-faq__item[data-open] .as-faq__sign { background: var(--as-route); border-color: var(--as-route); color: #0B0B0C; transform: rotate(180deg); }
.as-faq__item[data-open] .as-faq__sign i + i { transform: rotate(0deg); }
.as-faq__item[data-open] .as-faq__n { color: var(--as-route); }
@media (hover: hover) {
  .as-faq__q:hover .as-faq__qt { transform: translateX(6px); }
  .as-faq__q:hover .as-faq__n { color: var(--as-ink-mid); }
  .as-faq__q:hover .as-faq__sign { border-color: var(--as-ink-mid); color: var(--as-ink); }
  .as-faq__item[data-open] .as-faq__q:hover .as-faq__sign { color: #0B0B0C; }
}

.as-faq__body { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 420ms cubic-bezier(.2,.7,.2,1); }
.as-faq__item[data-open] .as-faq__body { grid-template-rows: 1fr; }
.as-faq__clip { overflow: hidden; min-height: 0; }
.as-faq__a {
  margin: 0; max-width: 62ch;
  padding: 0 calc(44px + 1rem) clamp(1.5rem, 3vh, 2.1rem) calc(clamp(0.9rem, 1.6vw, 1.4rem) + clamp(3rem, 7vw, 6.5rem) + 1rem);
  color: var(--as-ink-mid); font-size: clamp(0.98rem, 1.1vw, 1.12rem); line-height: 1.68;
  opacity: 0; transform: translateY(-6px);
  transition: opacity 300ms ease, transform 420ms cubic-bezier(.2,.7,.2,1);
}
.as-faq__item[data-open] .as-faq__a { opacity: 1; transform: none; transition-delay: 80ms; }
.as-faq__a b { color: var(--as-ink); font-weight: 600; }

@media (max-width: 640px) {
  .as-faq__q { grid-template-columns: 2.2rem minmax(0, 1fr) auto; gap: 0.75rem; padding-left: 0.7rem; }
  .as-faq__sign { width: 36px; height: 36px; }
  .as-faq__a { padding: 0 0.2rem 1.4rem calc(0.7rem + 2.2rem + 0.75rem); }
}
@media (prefers-reduced-motion: reduce) {
  .as-faq__body, .as-faq__a, .as-faq__sign, .as-faq__sign i, .as-faq__qt, .as-faq__item::before { transition: none; }
}
`;
