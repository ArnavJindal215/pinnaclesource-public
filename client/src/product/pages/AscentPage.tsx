import React, { useEffect, useMemo, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";
import { getRoute } from "../api";
import { Button, ErrorState, Icons, useAsync } from "../ui";
import { Bars } from "../Loading";
import { Expedition, RouteModule, RouteModules } from "../types";
import { RULES, RULE_OF, themeFor } from "../bosses";
import { LivesReadout } from "../Lives";
import { guideFor } from "../gods";
import { Waymark } from "../Waymark";

const TIERS = [
  { key: "easy", label: "E", name: "Easy" },
  { key: "medium", label: "M", name: "Medium" },
  { key: "hard", label: "H", name: "Hard" },
  { key: "expert", label: "X", name: "Expert" },
  { key: "master", label: "◆", name: "Master" },
];

const cap = (s: string) => s.replace(/^\w/, (c) => c.toUpperCase());

const clock = (s: number) =>
  [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, "0")).join(":");

const useNarrow = (q: string) => {
  const [on, setOn] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const fire = () => setOn(m.matches);
    m.addEventListener("change", fire);
    return () => m.removeEventListener("change", fire);
  }, [q]);
  return on;
};

const AscentPage: React.FC = () => {
  const state = useAsync(() => getRoute(), []);
  if (state.error) return <ErrorState message={state.error} onRetry={state.reload} />;
  if (!state.data) return <div className="pn-wide"><Bars rows={4} /></div>;
  return <AscentView data={state.data} reload={state.reload} />;
};

const playable = (e: Expedition, mod: RouteModule) =>
  e.questions_total > 0 && e.unlocked && mod.unlocked !== false;

export const AscentView: React.FC<{ data: RouteModules; reload: () => void }> = ({ data, reload }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [openId, setOpenId] = useState<string | null>(() => (location.state as { subject?: string } | null)?.subject ?? null);
  const [hover, setHover] = useState<string | null>(null);

  const current = useMemo(() =>
    data.modules.find((m) => !m.complete && m.expeditions.some((e) => e.questions_total > 0)) ?? data.modules[0] ?? null,
  [data]);
  const open = data.modules.find((m) => m.id === openId) ?? current;
  const index = open ? data.modules.indexOf(open) : -1;

  if (!open) return null;

  const exps = open.expeditions;
  const next = exps.find((e) => e.state !== "completed" && playable(e, open)) ?? null;
  const you = next ? exps.indexOf(next) : exps.every((e) => e.state === "completed") ? exps.length : -1;
  const half = Math.ceil(exps.length / 2);
  const done = exps.filter((e) => e.state === "completed").length;
  const out = data.lives.locked;
  const guide = open.game ? guideFor(open.game.slug, open.game.name, index) : null;
  const theme = open.boss ? themeFor(open.boss.slug, open.boss.name) : null;

  const go = (to: string) => navigate(to);
  const runLabel = (e: Expedition) => out ? "Out of lives" : e.state === "completed" ? "Run again" : `${cap(e.tier_open ?? "easy")} run`;

  return (
    <div className="pn-wide pn-in pn-asc4">
      <header className="pn-asc4-head">
        <div>
          <p className="pn-mono pn-asc4-kick">The route</p>
          <h1 className="pn-asc4-h1">Ascent</h1>
        </div>
        <LivesReadout lives={data.lives} onRefresh={reload} />
      </header>

      <nav className="pn-asc4-rail" aria-label="Subjects">
        {data.modules.map((m, i) => {
          const on = m.id === open.id;
          const shut = m.unlocked === false;
          const pct = m.reps_total ? m.reps_done / m.reps_total : 0;
          return (
            <button key={m.id} type="button" className="pn-asc4-sub" data-on={on || undefined} data-shut={shut || undefined}
                    aria-current={on ? "true" : undefined} onClick={() => { setOpenId(m.id); setHover(null); }}>
              <span className="pn-mono pn-asc4-sub-n">
                {String(i + 1).padStart(2, "0")}
                {m.complete ? <Icons.Check width={11} height={11} /> : shut ? <Icons.Lock width={10} height={10} /> : null}
              </span>
              <span className="pn-asc4-sub-name">{m.name}</span>
              <span className="pn-mono pn-asc4-sub-meta">
                {shut && m.blocked_by_module ? `after ${m.blocked_by_module}` : `${m.expeditions_done}/${m.expeditions_total} topics`}
              </span>
              <span className="pn-asc4-sub-line" aria-hidden="true"><i style={{ transform: `scaleX(${pct})` }} /></span>
            </button>
          );
        })}
      </nav>

      <section className="pn-asc4-card" key={open.id}>
        <div className="pn-asc4-card-top">
          <div className="pn-asc4-card-say">
            <p className="pn-mono pn-asc4-kick">Subject {String(index + 1).padStart(2, "0")} · {open.expeditions_total} topics</p>
            <h2 className="pn-asc4-name">{open.name}</h2>
            <p className="pn-mono pn-asc4-count"><b>{done}</b> / {exps.length} cleared</p>
          </div>
          <div className="pn-asc4-next">
            {open.unlocked === false ? (
              <p className="pn-mono pn-asc4-lock"><Icons.Lock width={12} height={12} />Half of {open.blocked_by_module ?? "the last subject"} first</p>
            ) : next ? (
              <>
                <p className="pn-mono pn-asc4-kick">Next up</p>
                <p className="pn-asc4-next-name">{next.name}</p>
                <Button variant="primary" disabled={out} onClick={() => go(`/app/run/${next.slug}`)}>
                  {runLabel(next)}{!out && <Icons.ArrowRight />}
                </Button>
              </>
            ) : (
              <p className="pn-mono pn-asc4-kick">Every topic cleared</p>
            )}
          </div>
        </div>
        <Profile mod={open} you={you} half={half} hover={hover} onHover={setHover}
                 trial={guide && open.game ? { unlocked: open.game.unlocked } : null}
                 boss={theme && open.boss ? { unlocked: open.boss.unlocked, tone: theme.colour } : null} />
      </section>

      <ol className="pn-asc4-rows">
        {exps.map((e, i) => (
          <React.Fragment key={e.id}>
            <TopicRow exp={e} n={i + 1} mod={open} now={next?.id === e.id} hover={hover === e.id}
                      onHover={setHover} out={out} label={runLabel(e)} onGo={() => go(`/app/run/${e.slug}`)} />
            {open.game && guide && i === half - 1 && (
              <li className="pn-asc4-row pn-asc4-gate" data-kind="trial" data-shut={!open.game.unlocked || undefined}
                  data-hover={hover === "trial" || undefined}
                  onMouseEnter={() => setHover("trial")} onMouseLeave={() => setHover(null)}>
                <span className="pn-asc4-gate-art" aria-hidden="true">
                  <Waymark kind="trial" open={open.game.unlocked} size={52} />
                </span>
                <span className="pn-asc4-row-say">
                  <span className="pn-mono pn-asc4-row-kick">Trial · {guide.god} · {guide.verb}</span>
                  <span className="pn-asc4-row-name">{open.game.name}</span>
                  <span className="pn-asc4-row-desc">{open.game.tagline}</span>
                </span>
                <span className="pn-asc4-row-act">
                  {open.game.unlocked
                    ? <Button variant="secondary" size="sm" onClick={() => go(`/app/expeditions/${open.game!.slug}`)}>Play<Icons.ArrowRight /></Button>
                    : <span className="pn-mono pn-asc4-lock"><Icons.Lock width={11} height={11} />After {half} of {exps.length} topics</span>}
                </span>
              </li>
            )}
          </React.Fragment>
        ))}
        {open.boss && theme && (
          <li className="pn-asc4-row pn-asc4-gate" data-kind="boss" data-shut={!open.boss.unlocked || undefined}
              data-hover={hover === "boss" || undefined} style={{ ["--bc" as string]: theme.colour }}
              onMouseEnter={() => setHover("boss")} onMouseLeave={() => setHover(null)}>
            <span className="pn-asc4-gate-art" aria-hidden="true">
              <Waymark kind="boss" open={open.boss.unlocked} tone={theme.colour} size={52} />
            </span>
            <span className="pn-asc4-row-say">
              <span className="pn-mono pn-asc4-row-kick">Monster · the summit</span>
              <span className="pn-asc4-row-name">{theme.name}</span>
              <span className="pn-asc4-row-desc">{RULES[RULE_OF[theme.element]].short}</span>
            </span>
            <span className="pn-asc4-row-act">
              {open.boss.state === "cooldown"
                ? <span className="pn-mono pn-asc4-clock">{clock(open.boss.cooldown_seconds_left ?? 0)}</span>
                : open.boss.unlocked
                ? <Button variant="boss" size="sm" onClick={() => go(`/app/bosses/${open.boss!.slug}`)}>Enter<Icons.ArrowRight /></Button>
                : <span className="pn-mono pn-asc4-lock"><Icons.Lock width={11} height={11} />After all {exps.length} topics</span>}
            </span>
          </li>
        )}
      </ol>
    </div>
  );
};

const TopicRow: React.FC<{
  exp: Expedition; n: number; mod: RouteModule; now: boolean; hover: boolean; out: boolean; label: string;
  onHover: (id: string | null) => void; onGo: () => void;
}> = ({ exp, n, mod, now, hover, out, label, onHover, onGo }) => {
  const empty = exp.questions_total === 0;
  const locked = !empty && exp.state !== "completed" && !playable(exp, mod);
  const passed = exp.tiers_passed ?? [];
  return (
    <li id={`pn-stop-${exp.id}`} className="pn-asc4-row" data-state={exp.state} data-now={now || undefined}
        data-hover={hover || undefined} data-shut={locked || empty || undefined}
        onMouseEnter={() => onHover(exp.id)} onMouseLeave={() => onHover(null)}
        onFocus={() => onHover(exp.id)} onBlur={() => onHover(null)}>
      <span className="pn-mono pn-asc4-row-n">{String(n).padStart(2, "0")}</span>
      <span className="pn-asc4-row-say">
        <span className="pn-asc4-row-name">{exp.name}</span>
        {exp.premise && <span className="pn-asc4-row-desc">{exp.premise}</span>}
      </span>
      {!empty && !locked && (
        <span className="pn-asc4-tiers" aria-label={`Cleared at ${passed.length ? passed.join(", ") : "no difficulty yet"}`}>
          {TIERS.map((t, k) => {
            const on = passed.includes(t.key);
            return <i key={t.key} data-on={on || undefined} data-next={(!on && t.key === exp.tier_open) || undefined}
                      style={{ ["--k" as string]: k }} title={t.name}>{t.label}</i>;
          })}
        </span>
      )}
      <span className="pn-asc4-row-act">
        {empty ? <span className="pn-mono pn-asc4-lock">Nothing here yet</span>
          : locked ? (
            <span className="pn-mono pn-asc4-lock"><Icons.Lock width={11} height={11} />
              {mod.unlocked === false && mod.blocked_by_module ? `Half of ${mod.blocked_by_module} first`
                : exp.blocked_by ? `Finish ${exp.blocked_by} first` : "Earlier topics first"}
            </span>
          ) : (
            <Button variant={now ? "primary" : "secondary"} size="sm" disabled={out} onClick={onGo} className="pn-asc4-run">
              {label}{!out && <Icons.ArrowRight />}
            </Button>
          )}
      </span>
    </li>
  );
};

type Pt = { x: number; y: number };

const curve = (pts: Pt[]) => {
  if (pts.length < 2) return "";
  let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
};

const Profile: React.FC<{
  mod: RouteModule; you: number; half: number; hover: string | null; onHover: (id: string | null) => void;
  trial: { unlocked: boolean } | null;
  boss: { unlocked: boolean; tone: string } | null;
}> = ({ mod, you, half, hover, onHover, trial, boss }) => {
  const reduced = useReducedMotion();
  const narrow = useNarrow("(max-width: 640px)");
  const W = 1000, H = narrow ? 560 : 250;
  const exps = mod.expeditions;
  const n = Math.max(1, exps.length);
  const pts: Pt[] = useMemo(() => Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const wig = i === 0 || i === n ? 0 : Math.sin(i * 2.3 + n) * 0.045;
    return { x: W * (0.05 + 0.88 * t), y: H * (0.88 - 0.66 * Math.pow(t, 0.9) - wig) };
  }), [n, H]);
  const split = Math.max(0, Math.min(n, you < 0 ? 0 : you));
  const solid = curve(pts.slice(0, split + 1));
  const ahead = curve(pts.slice(split));
  const pct = (p: Pt) => ({ left: `${(p.x / W) * 100}%`, top: `${(p.y / H) * 100}%` });
  const jump = (id: string) => document.getElementById(`pn-stop-${id}`)?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });

  return (
    <div className="pn-asc4-prof" style={{ aspectRatio: `${W} / ${H}` }} data-still={reduced || undefined}>
      <svg viewBox={`0 0 ${W} ${H}`} className="pn-asc4-svg" aria-hidden="true">
        <defs>
          <linearGradient id="pn-asc4-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#F2F1EE" stopOpacity="0.06" />
            <stop offset="1" stopColor="#F2F1EE" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`M${pts[0].x.toFixed(1)} ${H} ${curve(pts).replace(/^M/, "L")} L${pts[n].x.toFixed(1)} ${H} Z`} fill="url(#pn-asc4-fade)" />
        {split > 0 && <path d={solid} className="pn-asc4-solid" />}
        {split < n && <path d={ahead} className="pn-asc4-ahead" />}
      </svg>
      <span className="pn-asc4-base pn-mono" style={pct(pts[0])} aria-hidden="true">Start</span>
      {exps.map((e, i) => {
        const p = pts[i + 1];
        const st = e.state === "completed" ? "done" : i === you ? "now" : "ahead";
        return (
          <button key={e.id} type="button" className="pn-asc4-dot" data-state={st} data-hover={hover === e.id || undefined}
                  style={{ ...pct(p), ["--d" as string]: `${(p.x / W) * 1.3}s` }} aria-label={e.name}
                  onMouseEnter={() => onHover(e.id)} onMouseLeave={() => onHover(null)}
                  onFocus={() => onHover(e.id)} onBlur={() => onHover(null)} onClick={() => jump(e.id)}>
            <i />
            <span className="pn-asc4-tip">{e.name}</span>
          </button>
        );
      })}
      {trial && (
        <span className="pn-asc4-fig" data-kind="trial" data-hover={hover === "trial" || undefined} style={{ ...pct(pts[half]), ["--d" as string]: `${(pts[half].x / W) * 1.3}s` }} aria-hidden="true">
          <Waymark kind="trial" open={trial.unlocked} size={narrow ? 30 : 36} />
        </span>
      )}
      {boss && (
        <span className="pn-asc4-fig" data-kind="boss" data-hover={hover === "boss" || undefined} style={{ ...pct(pts[n]), ["--d" as string]: "1.3s" }} aria-hidden="true">
          <Waymark kind="boss" open={boss.unlocked} tone={boss.tone} size={narrow ? 32 : 40} />
        </span>
      )}
    </div>
  );
};

export default AscentPage;
