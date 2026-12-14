import React, { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { Mark } from "../design/Mark";
import { haptic } from "../product/haptics";
import { Act } from "./act";
import type { Move } from "./act";
import { Pill, Roll, WIDE, fitWidth, scatter, stillMotion } from "./parts";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const CONTACT = "support@climbpinnacle.org";
const STICK = "(min-width: 1024px) and (min-height: 760px)";

const TOPICS = [
  "Print & Output", "Variables", "Strings", "Conditionals", "For Loops & Range", "Lists", "Dictionaries",
  "Comprehensions", "Functions", "File Handling", "JSON", "Exceptions", "Classes & Objects", "Decorators",
  "Iterators & Generators", "Regular Expressions", "Databases", "APIs", "Web Development", "Async & Await",
  "Testing", "Type Hints", "Automation", "The Final Project",
];

export const Band: React.FC = () => {
  const root = useRef<HTMLElement>(null);
  useGSAP(() => {
    const el = root.current;
    const track = el?.querySelector<HTMLElement>(".as-band__track");
    const row = track?.firstElementChild as HTMLElement | null;
    if (!el || !track || !row || stillMotion()) return;
    let x = 0, dir = 1, boost = 0, on = false, w = row.offsetWidth;
    const setX = gsap.quickSetter(track, "x", "px");
    const ro = new ResizeObserver(() => { w = row.offsetWidth; });
    ro.observe(row);
    const tick = (_t: number, dt: number) => {
      if (!on || !w) return;
      boost *= 0.93;
      x -= (dir * (36 + boost) * Math.min(dt, 50)) / 1000;
      if (x <= -w) x += w;
      else if (x > 0) x -= w;
      setX(x);
    };
    gsap.ticker.add(tick);
    ScrollTrigger.create({
      trigger: el, start: "top bottom", end: "bottom top",
      onToggle: (s) => { on = s.isActive; },
      onUpdate: (s) => {
        const v = s.getVelocity();
        if (Math.abs(v) > 40) dir = v > 0 ? 1 : -1;
        boost = Math.max(boost, Math.min(900, Math.abs(v) * 0.35));
      },
    });
    return () => { gsap.ticker.remove(tick); ro.disconnect(); };
  }, { scope: root });

  return (
    <section ref={root} className="as-band" aria-labelledby="as-band-h">
      <h2 id="as-band-h" className="as-band__h">From your first print() to web APIs</h2>
      <div className="as-band__view">
        <div className="as-band__track">
          {[0, 1].map((k) => (
            <ul key={k} className="as-band__row" aria-hidden={k === 1 || undefined}>
              {TOPICS.map((t) => (
                <li key={t}><span>{t}</span><Mark size={11} className="as-band__mark" /></li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
};

const STEPS = [
  { title: "Read the brief", text: "Each lesson is one coding problem, with a short brief and a few examples to check your work against." },
  { title: "Write and run it", text: "Your code runs right in the page. Practice runs aren't marked, so run your code as often as you like." },
  { title: "Submit", text: "Your code gets checked on more cases than the examples, in seconds. If one fails, you see what went wrong." },
  { title: "Move up", text: "Every problem you pass earns XP and moves you up the mountain, one camp at a time." },
];
const TINTS = ["226, 112, 63", "92, 170, 120", "92, 132, 214", "214, 168, 74"];
const MOVES: Move[] = ["read", "run", "send", "climb"];
const TITLE = "How a lesson works";
const GREEK: Record<string, string> = { H: "Η", o: "ο", w: "ω", a: "α", l: "λ", e: "ε", s: "σ", n: "ν", r: "ρ", k: "κ" };
const POOL = "αβγδεζηθικλμνξοπρστυφχψωΓΔΘΛΞΠΣΦΨΩ";
const FAN = [
  { x: -1.5, y: 34, r: -10 },
  { x: -0.5, y: 6, r: -3.5 },
  { x: 0.5, y: 6, r: 3.5 },
  { x: 1.5, y: 34, r: 10 },
];
const FLY = [-26, 22, -18, 28];

export const How: React.FC = () => {
  const root = useRef<HTMLElement>(null);
  const [on, setOn] = useState<{ card: number; id: number; n: number; out?: boolean } | null>(null);
  const seq = useRef(0);
  const plays = useRef<number[]>([]);
  const tap = (i: number) => {
    haptic("tap");
    seq.current += 1;
    const id = seq.current;
    const n = (plays.current[i] = (plays.current[i] ?? 0) + 1);
    setOn((cur) => (cur?.card === i && !cur.out ? { ...cur, out: true } : { card: i, id, n }));
  };
  const end = (id: number) => setOn((cur) => (cur?.id === id ? null : cur));
  useGSAP(() => {
    const el = root.current;
    if (!el) return;
    const still = stillMotion();
    const dc = el.querySelector<HTMLElement>(".as-dc");
    const words = dc ? Array.from(dc.querySelectorAll<HTMLElement>(".as-dc__w"), (w) => Array.from(w.querySelectorAll<HTMLElement>(".as-dc__c"))) : [];
    const base = words.map((cs) => cs.map((c) => c.dataset.g ?? ""));
    const decode = (w: number, p: number) => words[w]?.forEach((c, i, all) => {
      const at = 0.12 + (i / all.length) * 0.66 + (((i * 37) % 11) / 11) * 0.12;
      const on = p >= at;
      const hot = !on && p > 0 && p >= at - 0.22;
      c.toggleAttribute("data-on", on);
      c.toggleAttribute("data-hot", hot);
      c.dataset.g = hot ? POOL[Math.floor(Math.random() * POOL.length)] : base[w][i];
    });
    if (!still && dc) {
      dc.setAttribute("data-live", "");
      words.forEach((_, w) => decode(w, 0));
    }
    const mm = gsap.matchMedia();
    mm.add(WIDE, () => {
      if (still) return;
      const stage = el.querySelector<HTMLElement>(".as-how__stage");
      const cards = gsap.utils.toArray<HTMLElement>(".as-fan__card", el);
      if (!stage || !cards.length) return;
      el.setAttribute("data-fan", "");
      const fills = gsap.utils.toArray<HTMLElement>(".as-fan__fill", el);
      gsap.set([...cards, ...fills], { clearProps: "transform,opacity,visibility" });
      const gap = () => cards[0].offsetWidth * 0.74;
      gsap.set(cards, { xPercent: -50, yPercent: -50, transformPerspective: 1400 });
      const STEP = 0.8;
      let tl: gsap.core.Timeline | null = null;
      const sync = () => {
        if (!tl) return;
        const now = tl.time();
        words.forEach((_, w) => decode(w, gsap.utils.clamp(0, 1, (now - w * STEP) / 1.1)));
      };
      tl = gsap.timeline({
        onUpdate: sync,
        scrollTrigger: {
          trigger: stage, start: "top top", pin: true, scrub: 1.3, invalidateOnRefresh: true,
          end: () => `+=${window.innerHeight * 3.8}`,
          onRefresh: () => { sync(); requestAnimationFrame(sync); },
        },
      });
      const line = tl;
      cards.forEach((card, i) => {
        const at = i * STEP;
        line.fromTo(card, { x: () => (i % 2 ? 1 : -1) * gap() * 0.35 }, { x: () => FAN[i].x * gap() * 0.6, duration: 1.1, ease: "power2.inOut" }, at)
          .fromTo(card, { y: () => window.innerHeight * 0.92, rotationX: 62, scale: 0.74 },
            { y: FAN[i].y * 0.5, rotationX: 0, scale: 1, duration: 1.1, ease: "expo.out" }, at)
          .fromTo(card, { rotation: FLY[i] }, { rotation: FAN[i].r * 0.55, duration: 1.1, ease: "back.out(1.7)" }, at);
        const fill = fills[i];
        if (fill) {
          line.fromTo(fill, { yPercent: -70, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1.2, ease: "power2.out" }, at + 0.3);
        }
      });
      const open = cards.length * STEP + 0.45;
      cards.forEach((card, i) => {
        line.to(card, { x: () => FAN[i].x * gap(), y: FAN[i].y, rotation: FAN[i].r, duration: 1, ease: "expo.inOut" }, open + Math.abs(i - 1.5) * 0.06);
      });
      line.to({}, { duration: 1.7 });
      return () => {
        el.removeAttribute("data-fan");
        gsap.set([...cards, ...fills], { clearProps: "transform,opacity,visibility" });
      };
    });
    mm.add(`not all and ${WIDE}`, () => {
      if (still) return;
      const title = el.querySelector<HTMLElement>(".as-how__title");
      if (title && dc) {
        const apply = (self: ScrollTrigger) => words.forEach((_, w) => decode(w, gsap.utils.clamp(0, 1, (self.progress - w * 0.2) / 0.4)));
        ScrollTrigger.create({ trigger: title, start: "top 92%", end: "top 22%", onUpdate: apply, onRefresh: apply });
      }
      const cards = gsap.utils.toArray<HTMLElement>(".as-fan__card", el);
      gsap.set([...cards, ...gsap.utils.toArray<HTMLElement>(".as-fan__fill", el)], { clearProps: "transform,opacity,visibility" });
      cards.forEach((card, i) => {
        gsap.fromTo(card, { y: 130, rotationX: 38, rotation: i % 2 ? 7 : -7, scale: 0.86, transformPerspective: 1200 }, {
          y: 0, rotationX: 0, rotation: 0, scale: 1, ease: "expo.out",
          scrollTrigger: { trigger: card, start: "top bottom", end: "top 58%", scrub: 1 },
        });
        const fill = card.querySelector(".as-fan__fill");
        if (fill) {
          gsap.fromTo(fill, { yPercent: -70, opacity: 0 }, {
            yPercent: 0, opacity: 1, ease: "power2.out",
            scrollTrigger: { trigger: card, start: "top 80%", end: "top 35%", scrub: 1 },
          });
        }
      });
    });
    return () => mm.revert();
  }, { scope: root });

  return (
    <section ref={root} className="as-how" id="how" aria-labelledby="as-how-title">
      <div className="as-how__stage as-pad">
        <div className="as-how__head">
          <p className="as-label as-how__tag">(How it works)</p>
          <h2 id="as-how-title" className="as-h2 as-how__title">
            <span className="as-sr">{TITLE}</span>
            <span className="as-dc" aria-hidden="true">
              {TITLE.split(" ").map((w, wi) => (
                <React.Fragment key={wi}>
                  {wi > 0 && " "}
                  <span className="as-dc__w">
                    {Array.from(w).map((c, ci) => (
                      <span key={ci} className="as-dc__c" data-g={GREEK[c] ?? c}><span className="as-dc__e">{c}</span></span>
                    ))}
                  </span>
                </React.Fragment>
              ))}
            </span>
          </h2>
        </div>
        <ol className="as-fan">
          {STEPS.map((s, i) => (
            <li key={s.title} className="as-fan__card" data-on={(on?.card === i && !on.out) || undefined} style={{ ["--c" as string]: TINTS[i] }}>
              <div className="as-fan__face">
                <i className="as-fan__fill" aria-hidden="true" />
                <span className="as-label as-fan__step">Step 0{i + 1}</span>
                <h3 className="as-fan__title">{s.title}</h3>
                <span className="as-fan__num" aria-hidden="true">{i + 1}</span>
                <p className="as-fan__text">{s.text}</p>
              </div>
              <button type="button" className="as-fan__hit" aria-pressed={on?.card === i && !on.out} aria-label={`Show step ${i + 1}: ${s.title}`}
                      onClick={() => tap(i)} />
              {on?.card === i && <Act key={on.id} move={MOVES[i]} tint={TINTS[i]} pace={on.n > 1 ? 1.3 : 1}
                                       leaving={!!on.out} onDone={() => end(on.id)} />}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};

export const End: React.FC = () => {
  const root = useRef<HTMLElement>(null);
  useGSAP(() => {
    const el = root.current;
    if (!el || stillMotion()) return;
    scatter(el.querySelector(".as-end__title"), "top 80%");
    gsap.from(el.querySelectorAll(".as-end__text, .as-end__go"), {
      y: 30, autoAlpha: 0, duration: 1.1, ease: "expo.out", stagger: 0.08,
      scrollTrigger: { trigger: el.querySelector(".as-end__title"), start: "top 70%" },
    });
  }, { scope: root });

  return (
    <section ref={root} className="as-end" aria-labelledby="as-end-title">
      <div className="as-end__in as-pad">
        <h2 id="as-end-title" className="as-end__title">Start with your first line of code</h2>
        <p className="as-end__text">It's free, and it runs in your browser.</p>
        <div className="as-end__go">
          <Pill to="/auth?mode=signup" size="lg" arrow>Start climbing</Pill>
          <Pill to="/auth" size="lg" tone="ghost">Sign in</Pill>
        </div>
      </div>
    </section>
  );
};

const WORD = "Pinnacle";

export const Foot: React.FC<{
  jump: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  toTop: (e: React.MouseEvent<HTMLAnchorElement>) => void;
}> = ({ jump, toTop }) => {
  const root = useRef<HTMLElement>(null);
  const word = useRef<HTMLParagraphElement>(null);

  useLayoutEffect(() => {
    const el = word.current;
    if (!el) return;
    const fit = () => {
      const inner = el.firstElementChild as HTMLElement | null;
      if (inner) fitWidth(el, [inner], window.innerHeight * 0.3);
    };
    fit();
    let width = el.clientWidth;
    let frame = 0;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    });
    ro.observe(el);
    document.fonts?.ready.then(fit).catch(() => {});
    return () => { ro.disconnect(); cancelAnimationFrame(frame); };
  }, []);

  useGSAP(() => {
    const el = root.current, w = word.current;
    if (!el || !w || stillMotion()) return;
    const letters = gsap.utils.toArray<HTMLElement>(".as-fl", w);
    const set = letters.map((l) => gsap.quickTo(l, "scaleY", { duration: 0.7, ease: "power3.out" }));
    const fine = window.matchMedia("(pointer: fine)").matches;
    const onMove = (e: PointerEvent) => {
      letters.forEach((l, i) => {
        const r = l.getBoundingClientRect();
        const d = (e.clientX - (r.left + r.width / 2)) / (r.width * 1.3);
        set[i](1 + 0.45 * Math.exp(-d * d));
      });
    };
    const onLeave = () => set.forEach((s) => s(1));
    if (fine) { w.addEventListener("pointermove", onMove); w.addEventListener("pointerleave", onLeave); }
    const wave = () => {
      gsap.timeline()
        .to(letters, { scaleY: 1.3, duration: 0.42, ease: "power2.out", stagger: 0.05 })
        .to(letters, { scaleY: 1, duration: 0.9, ease: "elastic.out(1, 0.5)", stagger: 0.05 }, 0.3);
    };
    const mm = gsap.matchMedia();
    mm.add(STICK, () => {
      const main = el.previousElementSibling as HTMLElement | null;
      const last = main?.lastElementChild as HTMLElement | null;
      if (!last) return;
      gsap.fromTo(el.querySelector(".as-foot__in"), { yPercent: -18, autoAlpha: 0.3 }, {
        yPercent: 0, autoAlpha: 1, ease: "none",
        scrollTrigger: {
          trigger: last, start: "bottom bottom", scrub: true, invalidateOnRefresh: true,
          end: () => `bottom ${Math.max(0, window.innerHeight - el.offsetHeight)}px`,
          onLeave: wave,
        },
      });
    });
    mm.add(`not all and ${STICK}`, () => {
      ScrollTrigger.create({ trigger: w, start: "top 92%", once: true, onEnter: wave });
    });
    return () => {
      mm.revert();
      w.removeEventListener("pointermove", onMove);
      w.removeEventListener("pointerleave", onLeave);
    };
  }, { scope: root });

  return (
    <footer ref={root} className="as-foot">
      <div className="as-foot__in as-pad">
        <div className="as-foot__top">
          <div className="as-foot__brand">
            <p className="as-foot__name"><Mark size={20} /><span>Pinnacle</span></p>
            <p className="as-foot__blurb">A free coding course where every lesson is a problem you solve yourself.</p>
          </div>
          <nav className="as-foot__cols" aria-label="Footer">
            <div>
              <p className="as-foot__k">Site</p>
              <ul>
                <li><a href="#how" onClick={jump}><Roll>How it works</Roll></a></li>
                <li><a href="#tartarus" onClick={jump}><Roll>Tartarus</Roll></a></li>
                <li><a href="#faq" onClick={jump}><Roll>FAQ</Roll></a></li>
              </ul>
            </div>
            <div>
              <p className="as-foot__k">Account</p>
              <ul>
                <li><Link to="/auth?mode=signup"><Roll>Create an account</Roll></Link></li>
                <li><Link to="/auth"><Roll>Sign in</Roll></Link></li>
              </ul>
            </div>
            <div>
              <p className="as-foot__k">Legal</p>
              <ul>
                <li><Link to="/terms"><Roll>Terms</Roll></Link></li>
                <li><Link to="/privacy"><Roll>Privacy</Roll></Link></li>
              </ul>
            </div>
            <div>
              <p className="as-foot__k">Contact</p>
              <ul>
                <li><a href={`mailto:${CONTACT}`} className="as-foot__mail"><Roll>{CONTACT}</Roll></a></li>
                <li><a href="https://www.linkedin.com/in/arnavjindal1" target="_blank" rel="me noopener noreferrer"><Roll>LinkedIn ↗</Roll></a></li>
              </ul>
            </div>
          </nav>
        </div>
        <p ref={word} className="as-foot__word" aria-hidden="true">
          <span>{Array.from(WORD).map((c, i) => <span key={i} className="as-fl">{c}</span>)}</span>
        </p>
        <div className="as-foot__base as-label">
          <span>© 2026 Pinnacle</span>
          <a href="#top" onClick={toTop}><Roll>Back to top</Roll></a>
        </div>
      </div>
    </footer>
  );
};

export const SLIDES_CSS = `
.as-band { position: relative; padding: 34px 0 clamp(70px, 8vw, 120px); }
.as-band__h { text-align: center; font-size: 15px; font-weight: 400; color: var(--faint); margin-bottom: 26px; }
.as-band__view {
  overflow: hidden;
  -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 14%, #000 86%, transparent 100%);
  mask-image: linear-gradient(90deg, transparent 0%, #000 14%, #000 86%, transparent 100%);
}
.as-band__track { display: flex; width: max-content; will-change: transform; }
.as-band__row { display: flex; align-items: center; flex-shrink: 0; }
.as-band__row li {
  display: flex; align-items: center; gap: 44px; padding-right: 44px; white-space: nowrap;
  font-size: clamp(20px, 1.8vw, 26px); font-weight: 500; letter-spacing: -0.02em; color: rgba(242, 241, 238, 0.42);
}
.as-band__mark { color: rgba(242, 241, 238, 0.2); flex-shrink: 0; }

.as-how { position: relative; }
.as-how__stage {
  position: relative; display: flex; flex-direction: column; align-items: center;
  padding-top: clamp(100px, 11vw, 170px); padding-bottom: clamp(90px, 10vw, 150px);
}
.as-how__head { display: grid; justify-items: center; gap: 18px; text-align: center; }
.as-how__tag { color: var(--faint); }
.as-fan {
  margin-top: 56px; width: 100%; max-width: 760px;
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 96px 14px;
}
.as-fan__card {
  position: relative; top: 0; display: flex; min-height: 380px; border-radius: 22px;
  margin-top: var(--dip, 0px); margin-bottom: calc(var(--dip, 0px) * -1);
  background: linear-gradient(180deg, #1C1C1F 0%, #131315 100%);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08), 0 40px 80px -30px rgba(0, 0, 0, 0.8);
  transition: top 560ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
.as-fan__card::after {
  content: ""; position: absolute; inset: 0; z-index: 2; border-radius: inherit; pointer-events: none;
  box-shadow: inset 0 0 0 1.5px rgba(242, 241, 238, 0.72), 0 0 32px -6px rgba(242, 241, 238, 0.16);
  opacity: 0; transition: opacity 260ms ease;
}
.as-fan__card[data-on] { top: -12px; }
.as-fan__card[data-on]::after { opacity: 1; }
@media (hover: hover) {
  .as-fan__card:hover { top: -12px; }
  .as-fan__card:hover::after { opacity: 1; }
}
.as-fan__face {
  position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; text-align: center;
  padding: 26px 24px 28px; border-radius: inherit; overflow: hidden; isolation: isolate;
}
.as-fan__face > :not(.as-fan__fill) { position: relative; z-index: 1; }
.as-fan__hit {
  position: absolute; inset: 0; z-index: 2; width: 100%; height: 100%; padding: 0; border: 0; border-radius: inherit;
  background: none; cursor: pointer; -webkit-tap-highlight-color: transparent;
}
.as-fan__hit:focus-visible { outline: 2px solid var(--text); outline-offset: 4px; }
.as-fan__fill {
  position: absolute; inset: 0; z-index: 0; pointer-events: none;
  background: linear-gradient(180deg, rgba(var(--c), 0.62) 0%, rgba(var(--c), 0.32) 30%, rgba(var(--c), 0.08) 58%, rgba(var(--c), 0) 80%);
}
.as-dc__w { display: inline-block; white-space: nowrap; }
.as-dc__c { position: relative; display: inline-block; }
.as-dc__e {
  display: inline-block;
  transition: opacity 320ms ease, transform 520ms cubic-bezier(0.34, 1.56, 0.64, 1), filter 320ms ease;
}
.as-dc__c::after {
  content: attr(data-g); position: absolute; left: 50%; top: 0; opacity: 0; pointer-events: none;
  color: rgba(242, 241, 238, 0.5); transform: translate(-50%, 0);
  transition: opacity 240ms ease, transform 320ms ease, filter 240ms ease, color 160ms ease;
}
.as-dc[data-live] .as-dc__c:not([data-on]) .as-dc__e { opacity: 0; transform: translateY(0.22em); filter: blur(8px); }
.as-dc[data-live] .as-dc__c:not([data-on])::after { opacity: 1; }
.as-dc[data-live] .as-dc__c[data-hot]::after { color: var(--accent); }
.as-dc[data-live] .as-dc__c[data-on]::after { transform: translate(-50%, -0.3em); filter: blur(6px); }
.as-fan__step { color: var(--faint); margin-bottom: 16px; }
.as-fan__title { max-width: 8em; font-size: clamp(26px, 2.2vw, 32px); font-weight: 600; letter-spacing: -0.035em; line-height: 1.04; }
.as-fan__num {
  flex: 1; display: grid; place-items: center;
  font-size: clamp(120px, 10vw, 168px); font-weight: 300; letter-spacing: -0.06em; line-height: 1;
  color: rgba(255, 255, 255, 0.05); -webkit-text-stroke: 1.2px rgba(255, 255, 255, 0.24);
}
.as-fan__text { max-width: 25ch; font-size: 15px; line-height: 1.45; color: var(--dim); }
.as-how[data-fan] .as-how__stage {
  height: 100svh; min-height: 600px; padding-top: calc(var(--head) + 40px); padding-bottom: 0;
}
.as-how[data-fan] .as-fan { position: relative; flex: 1; display: block; max-width: none; margin-top: 0; }
.as-how[data-fan] .as-fan__card {
  position: absolute; left: 50%; top: 54%;
  width: min(clamp(240px, 20vw, 300px), 36svh); aspect-ratio: 5 / 7; min-height: 0; will-change: transform;
}
.as-how[data-fan] .as-fan__card[data-on] { top: calc(54% - 14px); }
@media (hover: hover) {
  .as-how[data-fan] .as-fan__card:hover { top: calc(54% - 14px); }
}

.as-end {
  position: relative; padding: clamp(110px, 12vw, 200px) 0 clamp(120px, 13vw, 210px);
  background: radial-gradient(50% 60% at 50% 100%, rgba(226, 112, 63, 0.07) 0%, rgba(226, 112, 63, 0) 70%);
}
.as-end__in { display: flex; flex-direction: column; align-items: center; text-align: center; }
.as-end__title {
  max-width: 12em; font-size: clamp(44px, 6.4vw, 108px); font-weight: 500;
  letter-spacing: -0.045em; line-height: 1; text-wrap: balance;
}
.as-end__text { margin-top: 26px; color: var(--dim); font-size: clamp(16px, 1.3vw, 19px); }
.as-end__go { margin-top: 36px; display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }

.as-foot { position: relative; z-index: 0; background: var(--raise); }
.as-foot__in { display: flex; flex-direction: column; padding-top: clamp(64px, 7vw, 110px); padding-bottom: 20px; }
.as-foot__top { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); column-gap: 20px; row-gap: 40px; }
.as-foot__brand { grid-column: 1 / span 4; display: flex; flex-direction: column; gap: 16px; }
.as-foot__name { display: inline-flex; align-items: center; gap: 10px; font-size: 19px; font-weight: 600; letter-spacing: -0.02em; }
.as-foot__blurb { max-width: 30ch; color: var(--dim); font-size: 15.5px; line-height: 1.55; }
.as-foot__cols {
  grid-column: 6 / span 7;
  display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); column-gap: 20px; row-gap: 28px;
}
.as-foot__k { margin-bottom: 14px; font-size: 15px; font-weight: 500; }
.as-foot__cols ul { display: grid; gap: 9px; }
.as-foot__cols a {
  display: inline-block; font-family: var(--mono); font-size: 11.5px; font-weight: 500; letter-spacing: 0.02em; text-transform: uppercase;
  color: var(--dim); transition: color 300ms ease;
}
.as-foot__cols a:hover { color: var(--text); }
.as-foot__cols a.as-foot__mail { text-transform: none; letter-spacing: 0; }
.as-foot__word {
  margin-top: clamp(56px, 6vw, 96px); text-align: center; white-space: nowrap;
  font-size: 20vw; font-weight: 600; letter-spacing: -0.055em; line-height: 0.8;
}
.as-foot__word > span { display: inline-block; padding: 0 0.04em; }
.as-fl {
  display: inline-block; vertical-align: top; line-height: 1; transform-origin: 50% 100%; will-change: transform;
  background: linear-gradient(180deg, rgba(242, 241, 238, 0.9) 0%, rgba(242, 241, 238, 0.14) 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent;
}
.as-foot__base {
  display: flex; justify-content: space-between; gap: 16px;
  margin-top: 22px; padding-top: 18px; border-top: 1px solid var(--line); color: var(--faint);
}
.as-foot__base a { transition: color 300ms ease; }
.as-foot__base a:hover { color: var(--text); }

@media ${STICK} {
  .as-foot { position: sticky; bottom: 0; }
}
@media (max-width: 1023px) {
  .as-foot__brand, .as-foot__cols { grid-column: 1 / -1; }
  .as-foot__cols { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 640px) {
  .as-fan { grid-template-columns: 1fr; max-width: 420px; }
  .as-fan__card { min-height: 340px; }
}
`;
