import React, { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Icons } from "./ui";
import { Mark } from "../design/Mark";
import { LevelChip } from "./Level";
import { LevelState } from "./types";
import { GlyphName, NavGlyph } from "./Glyphs";

export interface Destination {
  to: string;
  label: string;
  short: string;
  icon: React.FC<React.SVGProps<SVGSVGElement>>;
  glyph: GlyphName;
  match?: string[];
}

export const DESTINATIONS: Destination[] = [
  { to: "/app",             label: "The Record",   short: "Record",      icon: Icons.Record,     glyph: "record" },
  { to: "/app/ascent",      label: "Ascent",       short: "Ascent",      icon: Icons.Ascent,     glyph: "ascent" },
  { to: "/app/expeditions", label: "Trials",       short: "Trials", icon: Icons.Expedition, glyph: "expedition" },
  { to: "/app/bosses",      label: "Tartarus",      short: "Tartarus",      icon: Icons.Boss,       glyph: "boss" },
];

const PROFILE: Destination = {
  to: "/app/profile", label: "Profile", short: "Profile", icon: Icons.Profile, glyph: "profile",
};

export const isActive = (d: Destination, path: string) =>
  d.to === "/app" ? path === "/app"
    : path.startsWith(d.to) || (d.match ?? []).some((m) => path.startsWith(m));

export const Rail: React.FC<{ altitude?: number | null; level?: LevelState | null }> = ({ altitude, level }) => {
  const { pathname } = useLocation();
  const [hover, setHover] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const itemRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [box, setBox] = useState<{ x: number; w: number } | null>(null);

  const all = useMemo(() => [...DESTINATIONS, PROFILE], []);

  const activeTo = all.find((d) => isActive(d, pathname))?.to ?? null;

  const touch = useMemo(() => window.matchMedia("(hover: none)").matches, []);

  useEffect(() => {
    let frame = 0;
    let stop = 0;

    const measure = () => {
      const el = itemRefs.current["/app/profile"];
      if (!el || !el.offsetParent || el.offsetWidth === 0) { setBox(null); return; }
      setBox((prev) => {
        const next = { x: el.offsetLeft, w: el.offsetWidth };
        return prev && prev.x === next.x && prev.w === next.w ? prev : next;
      });
    };

    frame = requestAnimationFrame(measure);
    const id = window.setInterval(measure, 70);
    stop = window.setTimeout(() => window.clearInterval(id), 460);

    const ro = new ResizeObserver(() => requestAnimationFrame(measure));
    if (navRef.current) ro.observe(navRef.current);
    window.addEventListener("resize", measure);

    return () => {
      cancelAnimationFrame(frame);
      window.clearInterval(id);
      window.clearTimeout(stop);
      window.removeEventListener("resize", measure);
      ro.disconnect();
    };
  }, [hover, pathname]);

  return (
    <nav className="pn-pill" aria-label="Primary" ref={navRef}>
      <Mark size={17} className="pn-pill-mark" />
      <span className="pn-pill-rule" aria-hidden="true" />

      <span
        className="pn-pill-ind" aria-hidden="true"
        style={{
          transform: `translateX(${box?.x ?? 0}px)`,
          width: box?.w ?? 0,
          opacity: box ? 1 : 0,
        }}
      />

      {all.map((d) => {
        const active = d.to === activeTo;
        const openLabel = hover === d.to || (touch && active);
        const isAccount = d.to === "/app/profile";
        return (
          <React.Fragment key={d.to}>
            {isAccount && <span className="pn-pill-rule" aria-hidden="true" />}
          <NavLink
            to={d.to} className="pn-pill-item"
            ref={(el) => { itemRefs.current[d.to] = el; }}
            data-open={openLabel} data-active={active}
            aria-current={active ? "page" : undefined} aria-label={d.label}
            onMouseEnter={() => setHover(d.to)}
            onMouseLeave={() => setHover((h) => (h === d.to ? null : h))}
            onFocus={() => setHover(d.to)}
            onBlur={() => setHover((h) => (h === d.to ? null : h))}
          >
            <span className="pn-pill-icon">
              <NavGlyph name={d.glyph} active={active} hot={openLabel} size={18} />
            </span>
            <span className="pn-pill-label"><span>{d.label}</span></span>
          </NavLink>
          </React.Fragment>
        );
      })}

      {(altitude != null || level) && (
        <>
          <span className="pn-pill-rule" aria-hidden="true" />
          {level && <LevelChip level={level} />}
          {altitude != null && (
            <span className="pn-pill-alt" title="Current altitude">
              <span className="pn-pill-alt-v">{altitude}</span>
              <span className="pn-pill-alt-u">m</span>
            </span>
          )}
        </>
      )}
    </nav>
  );
};
