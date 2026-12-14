import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { lineReveal, stillMotion } from "./parts";

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);

const CONTACT = "support@climbpinnacle.org";
const SPLIT = "(min-width: 1024px)";

export const FAQ: Array<{ q: string; a: React.ReactNode }> = [
  { q: "How much does it cost?",
    a: "Nothing. There's no paid plan and no ads." },
  { q: "What can I learn on Pinnacle?",
    a: "Python for now, from your first print() to classes, files and web APIs. JavaScript, SQL, TypeScript, Go and Rust are on the way." },
  { q: "Do I need any coding experience?",
    a: "No. The first topic starts with your first line of code. Each module then works up through five difficulties: Easy, Medium, Hard, Expert and Master." },
  { q: "Do I need to install anything?",
    a: "No. Everything runs in your browser. The first coding question takes a moment to load." },
  { q: "How do I know if my code is right?",
    a: <>Press <b>Run</b> to try your code in your browser as often as you like. When you're ready, press <b>Submit</b> and you'll know in seconds. There's no single right answer: any solution that works will pass.</> },
  { q: "How do lives work?",
    a: "You have five. A wrong first answer in a run costs one, and you get one back every 10 minutes." },
  { q: "Can kids use Pinnacle?",
    a: "Yes, Pinnacle is open to any age. If you're under 18, a parent or guardian has to agree by email before your account can be used." },
  { q: "What do you do with my data?",
    a: "Only what's needed to run your account and save your progress. We don't sell it, we don't show ads, and we don't use it to train AI." },
  { q: "Can I delete my account?",
    a: "Yes, at any time from your Profile page. Your account and progress are deleted straight away." },
];

const pad = (n: number) => String(n).padStart(2, "0");

let refreshTimer = 0;
const refreshSoon = () => {
  window.clearTimeout(refreshTimer);
  refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 120);
};

const useWide = () => {
  const [wide, setWide] = useState(() => window.matchMedia(SPLIT).matches);
  useEffect(() => {
    const mq = window.matchMedia(SPLIT);
    const on = () => setWide(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
};

export const Faq: React.FC = () => {
  const root = useRef<HTMLElement>(null);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const wide = useWide();
  const [open, setOpen] = useState(0);
  const cur = open < 0 ? 0 : open;
  const first = useRef(true);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const instant = first.current || stillMotion();
    first.current = false;

    if (wide) {
      const hl = el.querySelector<HTMLElement>(".as-faq__hl");
      const place = (now: boolean) => {
        const item = tabs.current[cur]?.parentElement;
        if (!hl || !item) return;
        const to = { y: item.offsetTop, height: item.offsetHeight };
        if (now) gsap.set(hl, to);
        else gsap.to(hl, { ...to, duration: 0.65, ease: "expo.out", overwrite: true });
      };
      place(instant);
      const list = el.querySelector<HTMLElement>(".as-faq__list");
      let size = list ? `${list.offsetWidth}x${list.offsetHeight}` : "";
      const ro = new ResizeObserver(() => {
        const now = list ? `${list.offsetWidth}x${list.offsetHeight}` : "";
        if (now === size) return;
        size = now;
        place(true);
      });
      if (list) ro.observe(list);
      const ans = el.querySelector<HTMLElement>(".as-faq__pa");
      const panel = el.querySelector<HTMLElement>(".as-faq__panel");
      let split: SplitText | null = null;
      if (ans && !instant) {
        split = SplitText.create(ans, { type: "words" });
        const s = split;
        gsap.fromTo(s.words, { yPercent: 80, autoAlpha: 0, filter: "blur(10px)" }, {
          yPercent: 0, autoAlpha: 1, filter: "blur(0px)", duration: 0.85, ease: "expo.out", stagger: 0.016,
          onComplete: () => { s.revert(); if (split === s) split = null; },
        });
        if (panel) gsap.fromTo(panel, { scale: 0.975 }, { scale: 1, duration: 1, ease: "elastic.out(1, 0.42)", overwrite: "auto" });
      }
      refreshSoon();
      return () => { ro.disconnect(); split?.revert(); };
    }

    el.querySelectorAll<HTMLElement>(".as-faq__inline").forEach((p, i) => {
      const on = i === open;
      if (instant) { gsap.set(p, { height: on ? "auto" : 0 }); return; }
      gsap.to(p, {
        height: on ? "auto" : 0, duration: on ? 0.7 : 0.45, ease: on ? "expo.out" : "power3.inOut",
        overwrite: true, onComplete: refreshSoon,
      });
    });
  }, [open, cur, wide]);

  useGSAP(() => {
    const el = root.current;
    if (!el || stillMotion()) return;
    lineReveal(el.querySelector(".as-faq__title"));
    gsap.from(el.querySelector(".as-faq__mail"), {
      y: 20, autoAlpha: 0, duration: 1, ease: "expo.out",
      scrollTrigger: { trigger: el.querySelector(".as-faq__head"), start: "top 80%" },
    });
    const items = gsap.utils.toArray<HTMLElement>(".as-faq__item", el);
    gsap.set(items, { autoAlpha: 0, y: 26 });
    ScrollTrigger.batch(items, {
      start: "top 94%", once: true,
      onEnter: (batch) => { gsap.to(batch, { autoAlpha: 1, y: 0, duration: 1.1, ease: "expo.out", stagger: 0.05 }); },
    });
    const panel = el.querySelector(".as-faq__panel");
    if (panel) {
      gsap.from(panel, {
        y: 60, autoAlpha: 0, duration: 1.3, ease: "expo.out",
        scrollTrigger: { trigger: el.querySelector(".as-faq__grid"), start: "top 85%" },
      });
    }
  }, { scope: root, dependencies: [wide], revertOnUpdate: true });

  const onKey = (e: React.KeyboardEvent, i: number) => {
    if (!wide) return;
    const n = FAQ.length;
    const to = e.key === "ArrowDown" ? (i + 1) % n : e.key === "ArrowUp" ? (i - 1 + n) % n
      : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    setOpen(to);
    tabs.current[to]?.focus();
  };

  return (
    <section ref={root} className="as-faq" id="faq" aria-labelledby="as-faq-title" data-wide={wide || undefined}>
      <div className="as-faq__in as-pad">
        <div className="as-faq__head">
          <div>
            <p className="as-label as-faq__tag">(FAQ)</p>
            <h2 id="as-faq-title" className="as-h2 as-faq__title">Before you start</h2>
          </div>
          <p className="as-faq__mail">Something else? <a href={`mailto:${CONTACT}`} className="as-faq__link">{CONTACT}</a></p>
        </div>

        <div className="as-faq__grid">
          <div
            className="as-faq__list"
            role={wide ? "tablist" : undefined}
            aria-orientation={wide ? "vertical" : undefined}
            aria-labelledby={wide ? "as-faq-title" : undefined}
          >
            {wide && <i className="as-faq__hl" aria-hidden="true" />}
            {FAQ.map((f, i) => {
              const on = wide ? cur === i : open === i;
              return (
                <div key={f.q} className="as-faq__item" data-open={on || undefined}>
                  <button
                    ref={(b) => { tabs.current[i] = b; }}
                    type="button"
                    className="as-faq__tab"
                    id={`as-faq-t-${i}`}
                    role={wide ? "tab" : undefined}
                    aria-selected={wide ? on : undefined}
                    aria-expanded={wide ? undefined : on}
                    aria-controls={wide ? "as-faq-panel" : `as-faq-a-${i}`}
                    tabIndex={wide ? (on ? 0 : -1) : undefined}
                    onClick={() => setOpen(wide ? i : on ? -1 : i)}
                    onKeyDown={(e) => onKey(e, i)}
                  >
                    <span className="as-label as-faq__n">{pad(i + 1)}</span>
                    <span className="as-faq__qt">{f.q}</span>
                    <i className="as-faq__ic" aria-hidden="true" />
                  </button>
                  {!wide && (
                    <div className="as-faq__inline" id={`as-faq-a-${i}`} role="region" aria-labelledby={`as-faq-t-${i}`} inert={!on || undefined}>
                      <p>{f.a}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {wide && (
            <div className="as-faq__panel" role="tabpanel" id="as-faq-panel" aria-labelledby={`as-faq-t-${cur}`} tabIndex={0}>
              <p key={cur} className="as-faq__pa">{FAQ[cur].a}</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export const FAQ_CSS = `
.as-faq { position: relative; padding: clamp(100px, 11vw, 170px) 0; }
.as-faq__head {
  display: flex; align-items: flex-end; justify-content: space-between; flex-wrap: wrap; gap: 24px 40px;
  margin-bottom: clamp(40px, 5vw, 72px);
}
.as-faq__tag { color: var(--faint); margin-bottom: 18px; }
.as-faq__mail { color: var(--dim); font-size: 15.5px; }
.as-faq__link { color: var(--text); border-bottom: 1px solid var(--line-2); transition: border-color 300ms ease; }
.as-faq__link:hover { border-color: var(--text); }
.as-faq__grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); column-gap: 20px; align-items: start; }
.as-faq__list { position: relative; grid-column: 1 / span 6; }
.as-faq__hl {
  position: absolute; left: 0; right: 0; top: 0; height: 0; border-radius: 16px; pointer-events: none;
  background: rgba(255, 255, 255, 0.055); box-shadow: inset 0 0 0 1px var(--line-2);
}
.as-faq__item { position: relative; }
.as-faq__item + .as-faq__item::before {
  content: ""; position: absolute; left: 20px; right: 20px; top: 0; height: 1px; background: var(--line);
  transition: opacity 300ms ease;
}
.as-faq[data-wide] .as-faq__item[data-open]::before,
.as-faq[data-wide] .as-faq__item[data-open] + .as-faq__item::before { opacity: 0; }
.as-faq__tab {
  position: relative; z-index: 1; width: 100%;
  display: grid; grid-template-columns: 44px minmax(0, 1fr) 26px; align-items: center; gap: 10px;
  padding: 19px 20px; text-align: left; color: var(--dim);
  font-size: clamp(16px, 1.3vw, 19px); font-weight: 500; letter-spacing: -0.015em; line-height: 1.35;
  transition: color 300ms ease;
}
.as-faq__tab:hover, .as-faq__item[data-open] .as-faq__tab { color: var(--text); }
.as-faq__n { color: var(--faint); transition: color 300ms ease; }
.as-faq__item[data-open] .as-faq__n { color: var(--accent); }
.as-faq__ic { position: relative; width: 26px; height: 26px; border-radius: 50%; transition: transform 500ms var(--ease), opacity 300ms ease, background-color 300ms ease; }
.as-faq__ic::before, .as-faq__ic::after {
  content: ""; position: absolute; left: 50%; top: 50%; width: 10px; height: 1.5px; margin: -0.75px 0 0 -5px; background: currentColor;
  transition: transform 500ms var(--ease);
}
.as-faq__ic::after { transform: rotate(90deg); }
.as-faq[data-wide] .as-faq__ic { opacity: 0; transform: translateX(-8px); }
.as-faq[data-wide] .as-faq__ic::before { width: 7px; margin: -2.6px 0 0 -2px; transform: rotate(45deg); }
.as-faq[data-wide] .as-faq__ic::after { width: 7px; margin: 1.6px 0 0 -2px; transform: rotate(-45deg); }
.as-faq[data-wide] .as-faq__tab:hover .as-faq__ic { opacity: 0.5; transform: none; }
.as-faq[data-wide] .as-faq__item[data-open] .as-faq__ic { opacity: 1; transform: none; }
.as-faq:not([data-wide]) .as-faq__ic { box-shadow: inset 0 0 0 1px var(--line-2); }
.as-faq:not([data-wide]) .as-faq__item[data-open] .as-faq__ic { transform: rotate(45deg); background: rgba(255, 255, 255, 0.08); }

.as-faq__panel {
  grid-column: 7 / span 6; position: sticky; top: calc(var(--head) + 24px);
  display: flex; flex-direction: column; justify-content: center; min-height: 520px; padding: 48px 46px; border-radius: 26px; overflow: hidden;
  background:
    radial-gradient(90% 70% at 100% 0%, rgba(226, 112, 63, 0.075) 0%, rgba(0, 0, 0, 0) 60%),
    linear-gradient(180deg, #18181B 0%, #121214 100%);
  box-shadow: inset 0 0 0 1px var(--line-2), 0 40px 80px -40px rgba(0, 0, 0, 0.8);
}
.as-faq__panel:focus-visible { outline: 2px solid var(--text); outline-offset: 3px; }
.as-faq__pa {
  position: relative; max-width: 19em;
  font-size: clamp(28px, 2.6vw, 42px); font-weight: 500; letter-spacing: -0.034em; line-height: 1.18; text-wrap: pretty;
}
.as-faq__pa b { font-weight: 500; padding: 0 0.22em; border-radius: 0.25em; background: rgba(255, 255, 255, 0.09); }

.as-faq__inline { overflow: hidden; height: 0; }
.as-faq__inline p { padding: 0 20px 24px 74px; max-width: 60ch; color: var(--dim); font-size: 16px; line-height: 1.6; }
.as-faq__inline b { color: var(--text); font-weight: 600; }

@media (max-width: 1023px) {
  .as-faq__list { grid-column: 1 / -1; }
}
@media (max-width: 640px) {
  .as-faq__tab { grid-template-columns: 32px minmax(0, 1fr) 26px; padding: 18px 4px; }
  .as-faq__item + .as-faq__item::before { left: 4px; right: 4px; }
  .as-faq__inline p { padding: 0 4px 22px 46px; }
}
`;
