import { useEffect } from "react";
import { flushSync } from "react-dom";
import { useNavigate } from "react-router-dom";

type Starter = (update: () => Promise<void>) => { finished?: Promise<unknown>; ready?: Promise<unknown> } | undefined;

const PICK = 'a[href^="/auth"], .pn-auth-page a[href="/"]';

const VARS = ["--vt-t", "--vt-b", "--vt-x"];

const settle = (path: string, pick: string) => new Promise<void>((resolve) => {
  const end = performance.now() + 2000;
  const look = () => {
    if ((window.location.pathname === path && document.querySelector(pick)) || performance.now() > end) resolve();
    else window.setTimeout(look, 16);
  };
  look();
});

export const ViewLinks = () => {
  const navigate = useNavigate();
  useEffect(() => {
    const start = (document as Document & { startViewTransition?: Starter }).startViewTransition;
    if (typeof start !== "function") return;
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>(PICK) : null;
      if (!a || a.target || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      e.preventDefault();
      e.stopPropagation();
      const root = document.documentElement;
      const toAuth = url.pathname.startsWith("/auth");
      const W = window.innerWidth, H = window.innerHeight;
      const bw = Math.round(Math.min(440, Math.max(220, W * 0.28))), bh = Math.round(bw * 0.625);
      const bx = Math.round((W - bw) / 2), by = Math.round((H - bh) / 2);
      root.dataset.vt = toAuth ? "up" : "down";
      root.style.setProperty("--vt-t", `${by}px`);
      root.style.setProperty("--vt-b", `${H - by - bh}px`);
      root.style.setProperty("--vt-x", `${bx}px`);
      const done = () => { delete root.dataset.vt; VARS.forEach((v) => root.style.removeProperty(v)); };
      const run = start.call(document, () => {
        flushSync(() => navigate(url.pathname + url.search + url.hash));
        return settle(url.pathname, toAuth ? ".pn-auth-page" : ".as");
      });
      run?.ready?.catch(() => {});
      if (run?.finished) run.finished.then(done, done); else done();
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [navigate]);
  return null;
};
