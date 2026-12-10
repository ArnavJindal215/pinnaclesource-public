import React from "react";
import { Link } from "react-router-dom";
import { useProgress } from "../AppShell";
import { LevelBar } from "../Level";
import { useAuth, displayName } from "../AuthProvider";
import { ErrorState, Icons, timeAgo, useAsync  } from "../ui";
import { Bars } from "../Loading";
import { getRecord, getRoute } from "../api";
import type { RecordEntry } from "../types";
import { SkillWeb } from "../record";
import { CodeMountain } from "../CodeMountain";
import { useCountUp } from "../useCountUp";

const Ticker: React.FC<{ value: number }> = ({ value }) => <>{useCountUp(value)}</>;


const RecordPage: React.FC = () => {
  const { profile, user } = useAuth();
  const shell = useProgress();

  const state = useAsync(async () => {
    const [record, route] = await Promise.all([
      shell.record ? Promise.resolve(shell.record) : getRecord(),
      getRoute(),
    ]);
    const colours: Record<string, string> = {};
    for (const m of route.modules) colours[m.id] = m.accent;
    return { record, colours };
  }, [shell.record]);
  const data = state.data?.record ?? shell.record;

  if (state.error && !data) return <ErrorState message={state.error} onRetry={state.reload} />;

  if (!data) {
    return (
      <div className="pn-wide"><Bars rows={3} /></div>
    );
  }

  const { altitude: alt, camps, skills, recent, streak, week } = data;

  const name = displayName(profile, user).split(/\s+/)[0];

  return (
    <div className="pn-wide pn-in">
      <header className="pn-head">
        <h1>The Record</h1>
        <p>
          {alt.challenges_completed === 0
            ? `Nothing here yet, ${name}. Start your first run in Ascent.`
            : `Your progress, streak and skills.`}
        </p>
      </header>

      <div className="pn-mountain-wrap">
        <CodeMountain
          camps={camps} altitude={alt.altitude}
          summitAltitude={alt.summit_altitude}
          challengesCompleted={alt.challenges_completed}
        />
      </div>

      {shell.route?.level && (
        <div className="pn-record-level">
          <LevelBar level={shell.route.level} />
        </div>
      )}

      <div className="pn-status">
        <div className="pn-hide-phone">
          <p className="pn-mono">Altitude</p>
          <p className="pn-status-v"><Ticker value={alt.altitude} /><small> m</small></p>
        </div>
        <div className="pn-hide-phone">
          <p className="pn-mono">Current camp</p>
          <p className="pn-status-v" style={{ fontSize: "1.02rem" }}>
            {alt.camp?.name ?? "Below the Foothills"}
          </p>
        </div>
        <div>
          <p className="pn-mono">Overall progress</p>
          <p className="pn-status-v">
            <Ticker value={Math.round((alt.altitude / Math.max(1, alt.summit_altitude)) * 100)} />
            <small> %</small>
          </p>
        </div>
        <div>
          <p className="pn-mono">Next unlock</p>
          {alt.next_camp ? (
            <p className="pn-status-v" style={{ fontSize: "1.02rem" }}>
              {alt.next_camp.name}
              <small style={{ display: "block", marginTop: 2 }}>
                {alt.next_camp.challenges_remaining} challenge
                {alt.next_camp.challenges_remaining === 1 ? "" : "s"} away
              </small>
            </p>
          ) : (
            <p className="pn-status-v" style={{ fontSize: "1.02rem", color: "var(--done)" }}>
              Summit reached
            </p>
          )}
        </div>
      </div>

      <section style={{ marginTop: "2.4rem" }}>
        <div className="pn-sect-head"><h2 className="pn-h2">This week</h2></div>
        <div className="pn-week">
          <div className="pn-week-tile" data-hot={(streak?.current ?? 0) > 0 || undefined}>
            <Icons.Flame width={18} height={18} />
            <p className="pn-week-v"><Ticker value={streak?.current ?? 0} /></p>
            <p className="pn-week-k">day streak</p>
            <p className="pn-week-sub">Best: {streak?.longest ?? 0}</p>
          </div>
          <div className="pn-week-tile">
            <Icons.Check width={18} height={18} />
            <p className="pn-week-v"><Ticker value={week?.runs_passed ?? 0} /></p>
            <p className="pn-week-k">runs passed</p>
            <p className="pn-week-sub">last 7 days</p>
          </div>
          <div className="pn-week-tile">
            <Icons.Flag width={18} height={18} />
            <p className="pn-week-v"><Ticker value={week?.questions_right ?? 0} /></p>
            <p className="pn-week-k">right first try</p>
            <p className="pn-week-sub">last 7 days</p>
          </div>
          <div className="pn-week-tile">
            <Icons.Alert width={18} height={18} />
            <p className="pn-week-v"><Ticker value={week?.bosses_fought ?? 0} /></p>
            <p className="pn-week-k">monster fights</p>
            <p className="pn-week-sub">last 7 days</p>
          </div>
        </div>
      </section>

      <section style={{ marginTop: "2.4rem" }}>
        <div className="pn-sect-head">
          <h2 className="pn-h2">Skills</h2>
          <Link to="/app/expeditions" className="pn-mono"
                style={{ color: "var(--accent-2)", textDecoration: "none" }}>
            Train a skill →
          </Link>
        </div>
        <p className="pn-faint pn-sweb-note">
          Only the trials grow these. The better you score in a trial, the more its skill goes up.
        </p>
        <div className="pn-sweb-wrap">
          <SkillWeb skills={skills} />
        </div>
      </section>

      <section style={{ marginTop: "2.4rem" }}>
        <div className="pn-sect-head"><h2 className="pn-h2">Recent</h2></div>
        {recent.length === 0 ? (
          <div className="pn-panel pn-panel-body">
            <div className="pn-empty">
              <span className="pn-empty-mark"><Icons.Clock width={16} height={16} /></span>
              <p className="pn-empty-title">Nothing here yet</p>
              <p className="pn-empty-text">Finish a run, a trial or a monster fight and it shows up here.</p>
              <div style={{ marginTop: "0.9rem" }}>
                <Link to="/app/ascent" className="pn-btn pn-btn--primary pn-btn--sm">
                  Start a run<Icons.ArrowRight />
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <ul className="pn-recent">
            {recent.slice(0, 8).map((e, i) => {
              const r = resultOf(e);
              return (
                <li key={`${e.kind}-${e.slug}-${i}`} className="pn-recent-row" data-tone={r.tone}>
                  <span className="pn-recent-dot" aria-hidden="true">
                    {r.tone === "good" ? <Icons.Check width={12} height={12} />
                      : r.tone === "bad" ? <Icons.X width={12} height={12} />
                      : <Icons.Flag width={12} height={12} />}
                  </span>
                  <span className="pn-recent-main">
                    <span className="pn-recent-title pn-truncate">{e.title}</span>
                    <span className="pn-recent-meta">{KIND[e.kind]}{e.tier ? ` · ${e.tier}` : ""}</span>
                  </span>
                  <span className="pn-recent-result">{r.text}</span>
                  <span className="pn-recent-when pn-mono">{timeAgo(e.at)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};

const KIND: Record<RecordEntry["kind"], string> = {
  run: "Run", challenge: "Challenge", expedition: "Trial", boss: "Monster fight",
};

const resultOf = (e: RecordEntry): { tone: "good" | "bad" | "neutral"; text: string } => {
  if (e.kind === "run") {
    return e.passed
      ? { tone: "good", text: `Passed · ${e.accuracy ?? 0}%` }
      : { tone: "bad", text: `Not passed · ${e.accuracy ?? 0}%` };
  }
  if (e.kind === "boss") {
    if (e.defeated) return { tone: "good", text: "Defeated" };
    return { tone: "bad", text: e.max_damage ? `${e.damage ?? 0}/${e.max_damage} HP dealt` : "Not beaten" };
  }
  if (e.kind === "expedition") {
    if (e.skill_delta && e.skill_delta > 0) return { tone: "good", text: `+${e.skill_delta} mastery` };
    if (e.skill_delta && e.skill_delta < 0) return { tone: "bad", text: `\u2212${Math.abs(e.skill_delta)} mastery` };
    return { tone: "neutral", text: e.max_score ? `${e.score ?? 0}/${e.max_score}` : "Played" };
  }
  if (e.is_correct === true) return { tone: "good", text: "Correct" };
  if (e.is_correct === false) return { tone: "bad", text: "Missed" };
  return { tone: "neutral", text: "Done" };
};

export default RecordPage;
