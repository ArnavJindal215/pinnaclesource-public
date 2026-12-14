import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Icons } from "./ui";
import { RouteModules } from "./types";

interface Entry {
  id: string;
  kind: "Destination" | "Topic" | "Monster" | "Trial";
  label: string;
  sub: string;
  to: string;
  accent?: string;
  state?: string;
  disabled?: boolean;
}

function score(q: string, text: string): number {
  if (!q) return 1;
  const t = text.toLowerCase();
  const s = q.toLowerCase();
  if (t.includes(s)) return 100 - t.indexOf(s);
  let i = 0, hits = 0;
  for (const ch of t) { if (i < s.length && ch === s[i]) { i++; hits++; } }
  return i === s.length ? hits : 0;
}

export const Palette: React.FC<{ route: RouteModules | null }> = ({ route }) => {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) { setQ(""); setSel(0); setTimeout(() => inputRef.current?.focus(), 40); }
  }, [open]);

  const entries = useMemo<Entry[]>(() => {
    const out: Entry[] = [
      { id: "d-record", kind: "Destination", label: "The Record", sub: "Altitude, skills and history", to: "/app" },
      { id: "d-ascent", kind: "Destination", label: "Ascent", sub: "The route through the modules", to: "/app/ascent" },
      { id: "d-exp", kind: "Destination", label: "Trials", sub: "The temples of the gods", to: "/app/expeditions" },
      { id: "d-boss", kind: "Destination", label: "Tartarus", sub: "The six monsters out of the abyss", to: "/app/bosses" },
      { id: "d-prof", kind: "Destination", label: "Profile", sub: "Account and settings", to: "/app/profile" },
    ];

    for (const m of route?.modules ?? []) {
      for (const e of m.expeditions) {
        const first = e.challenges[0];
        out.push({
          id: e.id, kind: "Topic", label: e.name,
          sub: `${m.name} · ${e.questions_total ? `${e.completions}/${e.required} tiers` : "Unexplored"}`,
          to: first ? `/app/run/${e.slug}` : "/app/ascent",
          accent: m.accent, state: e.state, disabled: e.questions_total === 0,
        });
      }
      if (m.boss) {
        out.push({
          id: m.boss.id, kind: "Monster", label: m.boss.name,
          sub: `${m.name} · ${m.boss.state}`,
          to: `/app/bosses/${m.boss.slug}`,
          accent: "var(--boss)", state: m.boss.state,
          disabled: m.boss.state === "locked",
        });
      }
      if (m.game) {
        out.push({
          id: m.game.id, kind: "Trial", label: m.game.name,
          sub: `${m.name} · ${m.game.unlocked ? m.game.tier_label ?? "open" : "locked"}`,
          to: `/app/expeditions/${m.game.slug}`,
          accent: m.accent, disabled: !m.game.unlocked,
        });
      }
    }
    return out;
  }, [route]);

  const hits = useMemo(() => {
    const ranked = entries
      .map((e) => ({ e, s: Math.max(score(q, e.label), score(q, e.sub) * 0.4) }))
      .filter((r) => r.s > 0)
      .sort((a, b) => b.s - a.s);
    return ranked.slice(0, 9).map((r) => r.e);
  }, [entries, q]);

  const go = useCallback((e: Entry) => {
    if (e.disabled) return;
    setOpen(false);
    navigate(e.to);
  }, [navigate]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSel((n) => Math.min(hits.length - 1, n + 1)); }
    if (e.key === "ArrowUp")   { e.preventDefault(); setSel((n) => Math.max(0, n - 1)); }
    if (e.key === "Enter" && hits[sel]) { e.preventDefault(); go(hits[sel]); }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="pn-pal-veil" role="dialog" aria-modal="true" aria-label="Command palette"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={() => setOpen(false)}>
          <motion.div className="pn-pal"
            initial={{ opacity: 0, y: -12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98, transition: { duration: 0.14 } }}
            transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 32 }}
            onClick={(e) => e.stopPropagation()}>

            <div className="pn-pal-search">
              <Icons.Explore width={15} height={15} />
              <input ref={inputRef} className="pn-pal-input" value={q}
                     placeholder="Jump to a topic, trial or monster…"
                     onChange={(e) => { setQ(e.target.value); setSel(0); }}
                     onKeyDown={onKeyDown} aria-label="Search" />
              <kbd className="pn-kbd">esc</kbd>
            </div>

            <div className="pn-pal-list" role="listbox">
              {hits.length === 0 ? (
                <p className="pn-pal-empty">Nothing matches “{q}”.</p>
              ) : hits.map((e, i) => (
                <button key={e.id} className="pn-pal-row"
                        role="option" aria-selected={i === sel}
                        data-sel={i === sel} data-off={e.disabled}
                        style={e.accent ? ({ ["--nc" as string]: e.accent }) : undefined}
                        onMouseEnter={() => setSel(i)} onClick={() => go(e)}>
                  <span className="pn-pal-kind">{e.kind}</span>
                  <span className="pn-grow" style={{ minWidth: 0 }}>
                    <span className="pn-pal-label">{e.label}</span>
                    <span className="pn-pal-sub">{e.sub}</span>
                  </span>
                  {e.disabled
                    ? <span className="pn-mono">locked</span>
                    : <Icons.ArrowRight width={14} height={14} style={{ color: "var(--text-faint)" }} />}
                </button>
              ))}
            </div>

            <div className="pn-pal-foot">
              <span><kbd className="pn-kbd">↑</kbd><kbd className="pn-kbd">↓</kbd> move</span>
              <span><kbd className="pn-kbd">↵</kbd> open</span>
              <span className="pn-grow" />
              <span className="pn-mono">{entries.length} indexed</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
