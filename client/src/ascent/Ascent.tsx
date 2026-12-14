import React, { useEffect, useLayoutEffect, useRef } from "react";
import { Link } from "react-router-dom";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { Mark } from "../design/Mark";
import { haptic } from "../product/haptics";
import { quietLoading } from "../product/Loading";
import { CAMPS } from "../services/summitService";
import { HERO_CSS, Hero } from "./Hero";
import { Band, End, Foot, How, SLIDES_CSS } from "./slides";
import { ACT_CSS } from "./act";
import { WHY_CSS, Why } from "./why";
import { OLYMPUS_CSS, Olympus } from "./olympus";
import { FAQ_CSS, Faq } from "./questions";
import { Pill, Roll, SHEET, stillMotion } from "./parts";

gsap.registerPlugin(ScrollTrigger, useGSAP);

let opened = false;
const PRESS = ".as-pill, .as-faq__tab, .as-head__nav a, .as-head__brand, .as-foot a";
const SUMMIT = CAMPS[CAMPS.length - 1].altitude;
const DRIFT = [150, 70, 210, 100, 180, 60];
const metres = (m: number) => `${m.toLocaleString("en-US")} m`;
const campAt = (m: number) => {
  let k = 0;
  CAMPS.forEach((c, i) => { if (m >= c.altitude) k = i; });
  return k;
};

const Ascent: React.FC = () => {
  const root = useRef<HTMLDivElement>(null);
  const lenis = useRef<Lenis | null>(null);

  useLayoutEffect(() => {
    quietLoading(true);
    return () => quietLoading(false);
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el || stillMotion()) return;
    let held: HTMLElement | null = null;
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const t = e.target instanceof Element ? e.target.closest<HTMLElement>(PRESS) : null;
      if (!t || !el.contains(t)) return;
      held = t;
      gsap.to(t, { scale: t.offsetWidth > 320 ? 0.985 : 0.93, duration: 0.16, ease: "power3.out", overwrite: "auto" });
      if (e.pointerType !== "mouse") haptic("tap");
    };
    const up = () => {
      const t = held;
      if (!t) return;
      held = null;
      gsap.to(t, { scale: 1, duration: 0.9, ease: "elastic.out(1.15, 0.3)", overwrite: "auto", onComplete: () => { gsap.set(t, { clearProps: "transform" }); } });
    };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);

  useGSAP(() => {
    const el = root.current;
    if (!el) return;
    const reduce = stillMotion();
    if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
    window.scrollTo(0, 0);

    let smooth: Lenis | null = null;
    const tick = (time: number) => smooth?.raf(time * 1000);
    if (!reduce) {
      smooth = new Lenis({ duration: 1.15, easing: (t: number) => 1 - Math.pow(1 - t, 4), smoothWheel: true });
      smooth.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
    }
    lenis.current = smooth;

    const head = el.querySelector<HTMLElement>(".as-head");
    const pill = el.querySelector<HTMLElement>(".as-alt");
    const chrome = [head, pill].filter((n): n is HTMLElement => !!n);
    const alt = el.querySelector<HTMLElement>(".as-alt__m");
    const camp = el.querySelector<HTMLElement>(".as-alt__c > span");
    let shownCamp = 0;
    let away = false, lastY = 0, run = 0;
    const setAway = (next: boolean) => {
      if (!head || next === away) return;
      away = next;
      head.toggleAttribute("data-away", next);
    };
    const comeBack = () => setAway(false);
    head?.addEventListener("focusin", comeBack);
    ScrollTrigger.create({
      start: 0, end: "max",
      onUpdate: (self) => {
        const y = self.scroll();
        const step = y - lastY;
        lastY = y;
        if (step && Math.sign(step) !== Math.sign(run)) run = 0;
        run += step;
        if (y < 120) setAway(false);
        else if (run > 28) setAway(true);
        else if (run < -28) setAway(false);
        const m = Math.round((self.progress * SUMMIT) / 10) * 10;
        if (alt) alt.textContent = metres(m);
        const k = campAt(m);
        if (k !== shownCamp && camp) {
          shownCamp = k;
          camp.textContent = CAMPS[k].name;
          gsap.fromTo(camp, { yPercent: self.direction > 0 ? 100 : -100 }, { yPercent: 0, duration: 0.6, ease: "expo.out", overwrite: true });
        }
      },
    });
    let inHero = true, inEnd = false;
    const quiet = () => head?.toggleAttribute("data-quiet", inHero || inEnd);
    quiet();
    const heroBox = el.querySelector(".as-hero");
    if (heroBox) {
      ScrollTrigger.create({
        trigger: heroBox, start: "top bottom", end: "50% top",
        onToggle: (s) => { inHero = s.isActive; quiet(); },
      });
    }
    const endGo = el.querySelector(".as-end__go");
    if (endGo) {
      ScrollTrigger.create({
        trigger: endGo, start: "top bottom", end: "max",
        onToggle: (s) => { inEnd = s.isActive; quiet(); },
      });
    }
    const end = el.querySelector(".as-end");
    if (pill && end) {
      ScrollTrigger.create({
        trigger: end, start: "bottom bottom",
        onEnter: () => pill.setAttribute("data-gone", ""),
        onLeaveBack: () => pill.removeAttribute("data-gone"),
      });
    }

    const hero = el.querySelector<HTMLElement>(".as-hero");
    const stage = el.querySelector<HTMLElement>(".as-hero__stage");
    const wall = el.querySelector<HTMLElement>(".as-wall");
    const shade = el.querySelector<HTMLElement>(".as-hero__shade");
    const body = el.querySelector<HTMLElement>(".as-hero__body");
    const cols = gsap.utils.toArray<HTMLElement>(".as-wall__col", el);
    const chars = el.querySelectorAll<HTMLElement>(".as-hero__title .as-ch");
    const bits = el.querySelectorAll<HTMLElement>(".as-hero__badge, .as-hero__lede, .as-hero__go");
    const offs: Array<() => void> = [];

    if (hero && wall) {
      ScrollTrigger.create({
        trigger: hero, start: "top bottom", end: "bottom top",
        onToggle: (s) => {
          if (s.isActive) wall.removeAttribute("data-paused");
          else wall.setAttribute("data-paused", "");
        },
      });
    }
    if (!reduce && hero) {
      const leave = { trigger: hero, start: "top top", end: "bottom top", scrub: true };
      gsap.to(body, { yPercent: -16, autoAlpha: 0, ease: "none", scrollTrigger: { ...leave, end: "75% top" } });
      cols.forEach((c, i) => { gsap.to(c, { y: -DRIFT[i % DRIFT.length], ease: "none", scrollTrigger: leave }); });
      if (wall && window.matchMedia("(pointer: fine)").matches) {
        const qx = gsap.quickTo(wall, "x", { duration: 1.4, ease: "power3.out" });
        const qy = gsap.quickTo(wall, "y", { duration: 1.4, ease: "power3.out" });
        const onMove = (e: PointerEvent) => {
          qx((e.clientX / window.innerWidth - 0.5) * -28);
          qy((e.clientY / window.innerHeight - 0.5) * -18);
        };
        hero.addEventListener("pointermove", onMove);
        offs.push(() => hero.removeEventListener("pointermove", onMove));
      }
    }

    let pump: (() => void) | null = null;
    let wait: gsap.core.Tween | null = null;
    let reveal: gsap.core.Timeline | null = null;
    const intro = !reduce && !!stage && !opened;
    if (!reduce && !intro) {
      gsap.from(chars, { yPercent: 120, duration: 1.2, ease: "expo.out", stagger: 0.022, delay: 0.05 });
      gsap.from(bits, { autoAlpha: 0, y: 18, duration: 1.1, ease: "expo.out", stagger: 0.08, delay: 0.3 });
      gsap.from(chrome, { autoAlpha: 0, duration: 0.9, ease: "power2.out", delay: 0.4 });
    }
    if (intro && stage) {
      const frame = el.querySelector<HTMLElement>(".as-intro__frame");
      const foot = el.querySelector<HTMLElement>(".as-intro__foot");
      const count = el.querySelector<HTMLElement>(".as-intro__count");
      const lights = gsap.utils.toArray<HTMLElement>(".as-intro__lights i", el);
      const W = stage.clientWidth, H = stage.clientHeight;
      const bw = Math.round(Math.min(440, Math.max(220, W * 0.28)));
      const bh = Math.round(bw * 0.625);
      const bx = Math.round((W - bw) / 2), by = Math.round((H - bh) / 2 - 12);
      el.setAttribute("data-intro", "");
      smooth?.stop();
      const R = 18;
      const win = { t: by, r: W - bx - bw, b: H - by - bh, l: bx, k: 1 };
      const fit = () => {
        const rad = (win.k * R).toFixed(2);
        stage.style.clipPath = `inset(${win.t}px ${win.r}px ${win.b}px ${win.l}px round ${rad}px)`;
        if (frame) {
          frame.style.left = `${win.l}px`;
          frame.style.top = `${win.t}px`;
          frame.style.width = `${W - win.l - win.r}px`;
          frame.style.height = `${H - win.t - win.b}px`;
          frame.style.borderRadius = `${rad}px`;
        }
      };
      fit();
      gsap.set(foot, { left: bx, top: by + bh + 16, width: bw });
      gsap.set(shade, { opacity: 0.12 });
      gsap.set(wall, { scale: 1.2 });
      gsap.set(chars, { yPercent: 120 });
      gsap.set(bits, { autoAlpha: 0, y: 18 });
      gsap.set(chrome, { autoAlpha: 0 });

      const done = () => {
        opened = true;
        el.removeAttribute("data-intro");
        gsap.set(stage, { clearProps: "clipPath" });
        smooth?.start();
      };
      const open = () => {
        lights.forEach((l) => l.removeAttribute("data-on"));
        reveal = gsap.timeline({ onComplete: done })
          .to(foot, { autoAlpha: 0, y: 10, duration: 0.4, ease: "power2.in" }, 0.05)
          .to(win, { t: 0, r: 0, b: 0, l: 0, k: 0, duration: 1.3, ease: "expo.inOut", onUpdate: fit }, 0.1)
          .to(frame, { autoAlpha: 0, duration: 0.35, ease: "power1.out" }, 1.05)
          .to(wall, { scale: 1, duration: 1.9, ease: "expo.inOut" }, 0.1)
          .to(shade, { opacity: 1, duration: 1.2, ease: "power2.inOut" }, 0.6)
          .to(chars, { yPercent: 0, duration: 1.2, ease: "expo.out", stagger: 0.022 }, 1.0)
          .to(bits, { autoAlpha: 1, y: 0, duration: 1.05, ease: "expo.out", stagger: 0.08 }, 1.2)
          .to(chrome, { autoAlpha: 1, duration: 0.9, ease: "power2.out" }, 1.3);
      };

      const got = { fonts: 0, time: 0 };
      if (document.fonts) document.fonts.ready.then(() => { got.fonts = 1; }).catch(() => { got.fonts = 1; });
      else got.fonts = 1;
      gsap.delayedCall(0.6, () => { got.time = 1; });
      gsap.delayedCall(3, () => { got.fonts = 1; got.time = 1; });
      const born = performance.now();
      let shown = 0, lit = 0;
      pump = () => {
        const goal = Math.min((got.fonts + got.time) / 2, (performance.now() - born) / 1100) * 100;
        shown += (goal - shown) * 0.14;
        if (goal - shown < 0.5) shown = goal;
        if (count) count.textContent = String(Math.round(shown)).padStart(3, "0");
        const k = Math.min(lights.length, Math.floor(shown / 20 + 0.0001));
        while (lit < k) { lights[lit].setAttribute("data-on", ""); lit += 1; }
        if (shown >= 100 && pump) {
          gsap.ticker.remove(pump);
          pump = null;
          wait = gsap.delayedCall(0.45, open);
        }
      };
      gsap.ticker.add(pump);
    }

    document.fonts?.ready.then(() => ScrollTrigger.refresh()).catch(() => {});

    return () => {
      if (pump) gsap.ticker.remove(pump);
      wait?.kill();
      reveal?.kill();
      gsap.ticker.remove(tick);
      head?.removeEventListener("focusin", comeBack);
      head?.removeAttribute("data-away");
      offs.forEach((off) => off());
      smooth?.destroy();
      lenis.current = null;
      el.removeAttribute("data-intro");
    };
  }, { scope: root });

  const jump = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const id = e.currentTarget.getAttribute("href");
    const target = id ? document.querySelector<HTMLElement>(id) : null;
    if (!target) return;
    e.preventDefault();
    if (lenis.current) lenis.current.scrollTo(target, { duration: 1.6 });
    else target.scrollIntoView();
  };
  const toTop = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (lenis.current) lenis.current.scrollTo(0, { duration: 1.8 });
    else window.scrollTo(0, 0);
  };

  return (
    <div className="as" ref={root}>
      <style>{SHEET}</style>
      <style>{SHELL_CSS}</style>
      <style>{HERO_CSS}</style>
      <style>{SLIDES_CSS}</style>
      <style>{ACT_CSS}</style>
      <style>{WHY_CSS}</style>
      <style>{OLYMPUS_CSS}</style>
      <style>{FAQ_CSS}</style>

      <header className="as-head">
        <a href="/" className="as-head__brand" onClick={toTop} aria-label="Pinnacle, back to top">
          <Mark size={20} />
          <span>Pinnacle</span>
        </a>
        <div className="as-head__end">
          <nav className="as-head__nav" aria-label="Sections">
            <a href="#how" onClick={jump} className="as-head__sec"><Roll>How it works</Roll></a>
            <a href="#tartarus" onClick={jump} className="as-head__sec"><Roll>Tartarus</Roll></a>
            <a href="#faq" onClick={jump} className="as-head__sec"><Roll>FAQ</Roll></a>
            <Link to="/auth" className="as-head__cta"><Roll>Sign in</Roll></Link>
          </nav>
          <span className="as-head__cta as-head__go"><Pill to="/auth?mode=signup">Start climbing</Pill></span>
        </div>
      </header>

      <p className="as-alt" aria-hidden="true">
        <span className="as-alt__c"><span>{CAMPS[0].name}</span></span>
        <span className="as-alt__p">+</span>
        <span className="as-alt__m">0 m</span>
      </p>

      <main className="as-main">
        <Hero />
        <Band />
        <Why />
        <How />
        <Olympus />
        <Faq />
        <End />
      </main>
      <Foot jump={jump} toTop={toTop} />
    </div>
  );
};

const SHELL_CSS = `
.as-main {
  position: relative; z-index: 1; background: var(--bg);
  border-radius: 0 0 28px 28px;
  box-shadow: 0 1px 0 var(--line), 0 40px 80px -20px rgba(0, 0, 0, 0.7);
}
.as-head {
  position: fixed; top: 0; left: 0; right: 0; z-index: 60; height: var(--head);
  display: flex; align-items: center; justify-content: space-between; gap: 24px;
  padding-inline: var(--pad); pointer-events: none;
  transition: transform 800ms var(--ease-out);
}
.as-head[data-away] { transform: translateY(calc(-100% - 26px)); transition-duration: 600ms; }
.as-head::before {
  content: ""; position: absolute; inset: 0 0 -24px; z-index: -1; pointer-events: none;
  background: linear-gradient(180deg, rgba(10, 10, 11, 0.86) 0%, rgba(10, 10, 11, 0) 100%);
}
.as-head > * { pointer-events: auto; }
.as-head__brand { display: inline-flex; align-items: center; gap: 10px; font-size: 18px; font-weight: 600; letter-spacing: -0.02em; }
.as-head__end { display: flex; align-items: center; }
.as-head .as-head__cta {
  display: inline-flex; max-width: 260px; overflow: hidden; white-space: nowrap; visibility: visible;
  transition: color 300ms ease, max-width 750ms var(--ease), padding 750ms var(--ease), margin 750ms var(--ease), opacity 450ms ease 150ms, visibility 0s linear 0s;
}
.as-head__go { margin-left: 8px; border-radius: 999px; }
.as-head[data-quiet] .as-head__cta {
  max-width: 0; opacity: 0; visibility: hidden; padding-left: 0; padding-right: 0; margin-left: 0; pointer-events: none;
  transition: color 300ms ease, max-width 750ms var(--ease), padding 750ms var(--ease), margin 750ms var(--ease), opacity 250ms ease, visibility 0s linear 750ms;
}
.as-head__nav {
  display: flex; align-items: center; height: 40px; padding: 0 6px; border-radius: 999px;
  background: rgba(24, 24, 26, 0.62); box-shadow: inset 0 0 0 1px var(--line);
  -webkit-backdrop-filter: blur(16px) saturate(140%); backdrop-filter: blur(16px) saturate(140%);
}
.as-head__nav a {
  display: inline-flex; align-items: center; height: 100%; padding: 0 13px;
  font-family: var(--mono); font-size: 12px; font-weight: 500; letter-spacing: 0.02em; text-transform: uppercase;
  color: var(--dim); transition: color 300ms ease;
}
.as-head__nav a:hover { color: var(--text); }

.as-alt {
  position: fixed; right: var(--pad); bottom: 22px; z-index: 50;
  display: inline-flex; align-items: center; gap: 10px; height: 36px; padding: 0 16px; border-radius: 999px;
  background: rgba(24, 24, 26, 0.7); box-shadow: inset 0 0 0 1px var(--line);
  -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px);
  font-family: var(--mono); font-size: 11px; font-weight: 500; letter-spacing: 0.03em; text-transform: uppercase;
  color: var(--dim); pointer-events: none;
  transition: opacity 400ms ease, transform 500ms var(--ease-out);
}
.as-alt[data-gone] { opacity: 0 !important; transform: translateY(8px); }
.as-alt__c { display: inline-block; overflow: hidden; height: 1.4em; line-height: 1.4; }
.as-alt__c > span { display: block; }
.as-alt__p { opacity: 0.4; }
.as-alt__m { color: var(--text); font-variant-numeric: tabular-nums; }

@media (max-width: 900px) {
  .as-head__nav .as-head__sec { display: none; }
  .as-head__nav {
    max-width: 200px; overflow: hidden; visibility: visible;
    transition: max-width 750ms var(--ease), padding 750ms var(--ease), opacity 450ms ease 150ms, visibility 0s linear 0s;
  }
  .as-head[data-quiet] .as-head__nav {
    max-width: 0; padding: 0; opacity: 0; visibility: hidden;
    transition: max-width 750ms var(--ease), padding 750ms var(--ease), opacity 250ms ease, visibility 0s linear 750ms;
  }
}
@media (max-width: 640px) {
  .as { --head: 64px; }
  .as-alt { display: none; }
}
@media (max-width: 480px) {
  .as-head__nav { display: none; }
}
`;

export default Ascent;
