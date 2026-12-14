import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Mark } from "../design/Mark";
import { useProductGround } from "../product/useProductGround";
import { CONTACT_EMAIL, PRIVACY_PATH, PRIVACY_POLICY_EFFECTIVE, PRIVACY_POLICY_VERSION, TERMS_PATH } from "./policy";
import "./legal.css";

export type Toc = ReadonlyArray<readonly [string, string]>;

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const instant = "instant" as ScrollBehavior;

export const LegalDoc: React.FC<{ title: string; sections: Toc; children: React.ReactNode }> = ({ title, sections, children }) => {
  useProductGround();
  const { hash } = useLocation();
  const head = useRef<HTMLElement>(null);
  const bar = useRef<HTMLElement>(null);
  const body = useRef<HTMLElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const mark = useRef<HTMLElement>(null);
  const [active, setActive] = useState<string>(sections[0][0]);
  const [mins, setMins] = useState(0);

  useLayoutEffect(() => {
    const place = () => {
      const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
      if (target) target.scrollIntoView({ behavior: instant });
      else window.scrollTo({ top: 0, left: 0, behavior: instant });
    };
    place();
    const id = requestAnimationFrame(place);
    return () => cancelAnimationFrame(id);
  }, [hash]);

  useLayoutEffect(() => {
    const words = (body.current?.textContent ?? "").trim().split(/\s+/).length;
    setMins(Math.max(1, Math.round(words / 230)));
  }, []);

  useEffect(() => {
    const secs = sections.map(([id]) => document.getElementById(id)).filter((n): n is HTMLElement => !!n);
    let raf = 0;
    let lastY = window.scrollY;
    let run = 0;
    let away = false;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? Math.min(1, Math.max(0, y / max)) : 0})`;
      const line = window.innerHeight * 0.3;
      let cur = secs[0]?.id;
      for (const s of secs) {
        if (s.getBoundingClientRect().top - line <= 0) cur = s.id;
        else break;
      }
      if (max > 0 && y >= max - 4 && secs.length) cur = secs[secs.length - 1].id;
      if (cur) setActive(cur);
      const step = y - lastY;
      lastY = y;
      if (step && Math.sign(step) !== Math.sign(run)) run = 0;
      run += step;
      const next = y < 120 ? false : run > 28 ? true : run < -28 ? false : away;
      if (next !== away) {
        away = next;
        head.current?.toggleAttribute("data-away", away);
      }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [sections]);

  useLayoutEffect(() => {
    const move = () => {
      const link = list.current?.querySelector<HTMLElement>(`[data-id="${active}"]`);
      if (!link || !mark.current) return;
      mark.current.style.transform = `translateY(${link.offsetTop}px)`;
      mark.current.style.height = `${link.offsetHeight}px`;
    };
    move();
    window.addEventListener("resize", move);
    return () => window.removeEventListener("resize", move);
  }, [active]);

  const go = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: still() ? instant : "smooth", block: "start" });
    window.history.replaceState(window.history.state, "", `#${id}`);
  };

  const top = () => window.scrollTo({ top: 0, behavior: still() ? instant : "smooth" });
  const cue = (i: number) => ({ ["--i" as string]: i }) as React.CSSProperties;

  return (
    <div className="ld">
      <span className="ld-bar" aria-hidden="true"><i ref={bar} /></span>
      <header ref={head} className="ld-top">
        <Link to="/" className="ld-brand"><Mark size={20} /><span>Pinnacle</span></Link>
        <nav className="ld-switch" aria-label="Legal pages">
          <NavLink to={TERMS_PATH}>Terms</NavLink>
          <NavLink to={PRIVACY_PATH}>Privacy</NavLink>
        </nav>
      </header>

      <main className="ld-main">
        <div className="ld-hero">
          <p className="ld-label ld-in" style={cue(0)}>(Legal)</p>
          <h1 className="ld-title"><span className="ld-in" style={cue(1)}>{title}</span></h1>
          <dl className="ld-meta ld-in" style={cue(2)}>
            <div><dt className="ld-label">Effective</dt><dd>{PRIVACY_POLICY_EFFECTIVE}</dd></div>
            <div><dt className="ld-label">Version</dt><dd>{PRIVACY_POLICY_VERSION}</dd></div>
            <div><dt className="ld-label">Reading time</dt><dd>{mins} min</dd></div>
          </dl>
        </div>

        <div className="ld-grid">
          <aside className="ld-side ld-in" style={cue(3)}>
            <p className="ld-label ld-side__k">Contents</p>
            <div className="ld-toc">
              <i ref={mark} className="ld-toc__mark" aria-hidden="true" />
              <ol ref={list}>
                {sections.map(([id, label], i) => (
                  <li key={id}>
                    <a href={`#${id}`} data-id={id} data-on={active === id || undefined}
                       aria-current={active === id ? "location" : undefined} onClick={(e) => go(e, id)}>
                      <span>{String(i + 1).padStart(2, "0")}</span>{label}
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          </aside>
          <article ref={body} className="ld-body ld-in" style={cue(4)}>{children}</article>
        </div>
      </main>

      <footer className="ld-foot">
        <div className="ld-foot__top">
          <div>
            <p className="ld-foot__q">Questions about this page?</p>
            <a className="ld-foot__mail" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </div>
          <nav className="ld-foot__nav" aria-label="Footer">
            <Link to="/">Home</Link>
            <Link to={TERMS_PATH}>Terms</Link>
            <Link to={PRIVACY_PATH}>Privacy</Link>
          </nav>
        </div>
        <div className="ld-foot__base ld-label">
          <span>© 2026 Pinnacle</span>
          <button type="button" onClick={top}>Back to top</button>
        </div>
      </footer>
    </div>
  );
};

export default LegalDoc;
