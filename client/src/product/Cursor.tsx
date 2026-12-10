import React, { useEffect, useRef, useState } from "react";

const INTERACTIVE = 'a,button,input,textarea,select,[role="button"],[tabindex]:not([tabindex="-1"]),.pn-web-node,.pn-choice,.pn-stop2-btn,.pn-help';

export const Cursor: React.FC = () => {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || still) return;

    setOn(true);
    document.documentElement.classList.add("pn-cursor-on");

    let x = window.innerWidth / 2, y = window.innerHeight / 2;
    let rx = x, ry = y, raf = 0;

    const move = (e: PointerEvent) => {
      x = e.clientX; y = e.clientY;
      if (dot.current) dot.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;

      const el = e.target as Element | null;
      const hot = !!el?.closest?.(INTERACTIVE);
      ring.current?.toggleAttribute("data-hot", hot);
    };

    const tick = () => {
      rx += (x - rx) * 0.18;
      ry += (y - ry) * 0.18;
      if (ring.current) ring.current.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const down = () => ring.current?.setAttribute("data-press", "");
    const up = () => ring.current?.removeAttribute("data-press");
    const leave = () => { dot.current?.setAttribute("data-off", ""); ring.current?.setAttribute("data-off", ""); };
    const enter = () => { dot.current?.removeAttribute("data-off"); ring.current?.removeAttribute("data-off"); };

    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    document.addEventListener("pointerleave", leave);
    document.addEventListener("pointerenter", enter);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      document.removeEventListener("pointerleave", leave);
      document.removeEventListener("pointerenter", enter);
      document.documentElement.classList.remove("pn-cursor-on");
    };
  }, []);

  if (!on) return null;
  return (
    <>
      <div ref={ring} className="pn-cursor-ring" aria-hidden="true" />
      <div ref={dot} className="pn-cursor-dot" aria-hidden="true" />
    </>
  );
};
