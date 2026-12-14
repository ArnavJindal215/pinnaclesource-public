import React from "react";
import { Link } from "react-router-dom";
import { useProgress } from "../AppShell";
import { ErrorState, timeAgo } from "../ui";
import { Bars } from "../Loading";
import type { LevelState, RecordData, RecordEntry } from "../types";
import { SkillGrid } from "../SkillGrid";
import { CodeMountain } from "../CodeMountain";

type Vars = React.CSSProperties & Record<`--${string}`, string | number>;

const rgb = (hex: string | null | undefined) => {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex ?? "").trim());
  if (!m) return "239, 236, 230";
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
};

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

const RecordPage: React.FC = () => {
  const { record, route, loading, refresh } = useProgress();

  if (!record) {
    if (loading) return <div className="pn-wide"><Bars rows={3} /></div>;
    return <ErrorState message="Your record didn't load." onRetry={() => void refresh()} />;
  }

  return <RecordView record={record} level={route?.level ?? null} />;
};

const RecordView: React.FC<{ record: RecordData; level: LevelState | null }> = ({ record, level }) => {
  const { altitude: alt, camps, skills, recent } = record;

  return (
    <div className="pn-wide pn-rc">
      <header className="pn-rc-head">
        <h1 className="pn-rc-title" aria-label="The Record">
          {["The", "Record"].map((w, i) => (
            <span key={w} className="pn-rc-word" aria-hidden="true"><span style={{ "--i": i } as Vars}>{w}</span></span>
          ))}
        </h1>
      </header>

      <div className="pn-rc-peak">
        <CodeMountain
          camps={camps} altitude={alt.altitude}
          summitAltitude={alt.summit_altitude}
          challengesCompleted={alt.challenges_completed}
        />
      </div>

      <div className="pn-rc-stats">
        <NextCamp record={record} />
        <Streak record={record} />
        {level && <Level level={level} />}
        <Week record={record} />
      </div>

      <section className="pn-rc-sect">
        <div className="pn-rc-sect-head">
          <h2 className="pn-rc-h2">Skills</h2>
          <Link to="/app/expeditions" className="pn-rc-pill">Train in Trials</Link>
        </div>
        <SkillGrid skills={skills} />
      </section>

      <section className="pn-rc-sect">
        <div className="pn-rc-sect-head"><h2 className="pn-rc-h2">Recent</h2></div>
        {recent.length === 0 ? (
          <div className="pn-rc-log pn-rc-none">
            <p>Nothing here yet.</p>
            <Link to="/app/ascent" className="pn-rc-pill pn-rc-pill--light">Start a run</Link>
          </div>
        ) : (
          <ol className="pn-rc-log">
            {recent.slice(0, 8).map((e, i) => {
              const r = resultOf(e);
              return (
                <li key={`${e.kind}-${e.slug}-${i}`} data-tone={r.tone} style={{ "--i": i, "--c": rgb(e.accent) } as Vars}>
                  <span className="pn-rc-log-kind">{KIND[e.kind]}{e.tier ? ` · ${e.tier}` : ""}</span>
                  <span className="pn-rc-log-title">{e.title}</span>
                  <span className="pn-rc-log-res">{r.text}</span>
                  <span className="pn-rc-log-when">{timeAgo(e.at)}</span>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
};

const NextCamp: React.FC<{ record: RecordData }> = ({ record }) => {
  const alt = record.altitude;
  const from = alt.camp;
  const to = alt.next_camp;
  const base = from?.required_challenges ?? 0;
  const p = to ? clamp((alt.challenges_completed - base) / Math.max(1, to.required_challenges - base)) : 1;
  return (
    <Link to="/app/ascent" className="pn-rc-card pn-rc-camp" style={{ "--i": 0, "--p": `${p * 100}%` } as Vars}>
      <p className="pn-rc-k">{to ? "Next camp" : "Summit"}</p>
      <p className="pn-rc-camp-n">{to?.name ?? from?.name ?? "The summit"}</p>
      <p className="pn-rc-big">
        {to ? to.challenges_remaining : alt.challenges_completed}
        <small>{to ? (to.challenges_remaining === 1 ? "question to go" : "questions to go") : "questions passed"}</small>
      </p>
      <span className="pn-rc-route" aria-hidden="true"><i /></span>
      <span className="pn-rc-route-ends" aria-hidden="true">
        <span>{((to ? from?.altitude : record.camps[0]?.altitude) ?? 0).toLocaleString()} m</span>
        <span>{(to?.altitude ?? alt.summit_altitude).toLocaleString()} m</span>
      </span>
      <svg className="pn-rc-go" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <path d="M4 10 10 4M5 4h5v5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
      </svg>
    </Link>
  );
};

const Streak: React.FC<{ record: RecordData }> = ({ record }) => {
  const current = record.streak?.current ?? 0;
  const last = record.streak?.day ?? null;
  let first: string | null = null;
  if (last && current > 0) {
    const [y, m, d] = last.split("-").map(Number);
    first = iso(new Date(y, m - 1, d - (current - 1)));
  }
  const now = new Date();
  const days = Array.from({ length: 7 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i));
  return (
    <div className="pn-rc-card" style={{ "--i": 1 } as Vars}>
      <p className="pn-rc-k">Streak</p>
      <p className="pn-rc-big">{current}<small>{current === 1 ? "day" : "days"}</small></p>
      <ol className="pn-rc-days" aria-label={`${current} day streak`}>
        {days.map((d, i) => {
          const key = iso(d);
          const on = !!first && !!last && key >= first && key <= last;
          return (
            <li key={key} data-on={on || undefined} data-today={i === 6 || undefined} style={{ "--j": i } as Vars}>
              <i />
              <span>{"MTWTFSS"[(d.getDay() + 6) % 7]}</span>
            </li>
          );
        })}
      </ol>
      <p className="pn-rc-note">Best {record.streak?.longest ?? 0}</p>
    </div>
  );
};

const Level: React.FC<{ level: LevelState }> = ({ level }) => {
  const r = 44;
  const c = 2 * Math.PI * r;
  const p = clamp(level.into_level / Math.max(1, level.level_span));
  return (
    <div className="pn-rc-card pn-rc-lvl" style={{ "--i": 2 } as Vars}>
      <p className="pn-rc-k">Level</p>
      <span className="pn-rc-ring">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r={r} className="pn-rc-ring-t" />
          <circle cx="50" cy="50" r={r} className="pn-rc-ring-f" strokeDasharray={c}
                  style={{ "--len": c, "--off": c * (1 - p) } as Vars} />
        </svg>
        <span className="pn-rc-ring-n">{level.level}</span>
      </span>
      <p className="pn-rc-note">
        <b>{Math.max(0, level.level_span - level.into_level).toLocaleString()} XP</b> to level {level.level + 1}
      </p>
    </div>
  );
};

const Week: React.FC<{ record: RecordData }> = ({ record }) => {
  const w = record.week;
  const rows: Array<[number, string, string]> = [
    [w?.runs_passed ?? 0, "run passed", "runs passed"],
    [w?.questions_right ?? 0, "right first try", "right first try"],
    [w?.bosses_fought ?? 0, "monster fight", "monster fights"],
  ];
  return (
    <div className="pn-rc-card" style={{ "--i": 3 } as Vars}>
      <p className="pn-rc-k">This week</p>
      <ul className="pn-rc-tally">
        {rows.map(([n, one, many]) => (
          <li key={many}><b>{n.toLocaleString()}</b><span>{n === 1 ? one : many}</span></li>
        ))}
      </ul>
    </div>
  );
};

const KIND: Record<RecordEntry["kind"], string> = {
  run: "Run", challenge: "Question", expedition: "Trial", boss: "Monster fight",
};

const resultOf = (e: RecordEntry): { tone: "good" | "bad" | "neutral"; text: string } => {
  if (e.kind === "run") {
    return { tone: e.passed ? "good" : "bad", text: `${e.passed ? "Passed" : "Not passed"}, ${e.accuracy ?? 0}%` };
  }
  if (e.kind === "boss") {
    if (e.defeated) return { tone: "good", text: "Defeated" };
    return { tone: "bad", text: e.max_damage ? `${e.damage ?? 0}/${e.max_damage} damage` : "Not beaten" };
  }
  if (e.kind === "expedition") {
    if (e.skill_delta && e.skill_delta > 0) return { tone: "good", text: `+${e.skill_delta} mastery` };
    if (e.skill_delta && e.skill_delta < 0) return { tone: "bad", text: `−${Math.abs(e.skill_delta)} mastery` };
    return { tone: "neutral", text: e.max_score ? `${e.score ?? 0}/${e.max_score}` : "Played" };
  }
  if (e.is_correct === true) return { tone: "good", text: "Right" };
  if (e.is_correct === false) return { tone: "bad", text: "Missed" };
  return { tone: "neutral", text: "Done" };
};

export default RecordPage;
