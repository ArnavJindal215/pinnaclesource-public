export type MissionKind = "streak" | "clock" | "code";
export type MissionPriority = "low" | "medium" | "high";

export interface Mission {
  id: string;
  kind: MissionKind;
  priority: MissionPriority;
  code: string;
  brief: string;
  need: number;
  seconds: number;
  reward: number;
  penalty: number;
  progress: number;
  state: "offer" | "active" | "claiming" | "won" | "lost";
  startedAt: number;
  xp?: number;
}

export const MISSION_CHANCE = 0.35;

type Story = { code: string; brief: (n: number, s: number) => string };

const STORIES: Record<MissionKind, Story[]> = {
  streak: [
    { code: "MEDUSA'S GAZE", brief: (n) => `Medusa is looking your way. Don't freeze: get the next ${n} answers right on the first try.` },
    { code: "THE WALLS SHAKE", brief: (n) => `Something is testing the walls of Olympus. Hold the line with ${n} right answers in a row.` },
    { code: "BEACONS DARK", brief: (n) => `The beacons have gone dark. Send ${n} clean answers in a row to light them again.` },
    { code: "ROPE SNAPPED", brief: (n) => `Your line just gave way. Climb ${n} answers without a slip to reach the next anchor.` },
  ],
  clock: [
    { code: "FORGE OVERHEAT", brief: (_, s) => `The forge of Hephaestus is running hot. Answer the next question correctly in under ${s} seconds.` },
    { code: "AVALANCHE WARNING", brief: (_, s) => `Snow is moving above you. Get the next one right within ${s} seconds to clear the slope.` },
    { code: "THE SANDS RUN", brief: (_, s) => `Kronos has turned the hourglass. Stop it: the next right answer, inside ${s} seconds.` },
  ],
  code: [
    { code: "THE LABYRINTH", brief: (_, s) => `The walls are closing in. Solve the next coding question correctly within ${s >= 120 ? `${s / 60} minutes` : `${s} seconds`} to find the way out.` },
    { code: "NIGHT WATCH", brief: (_, s) => `The monsters are sleeping. Crack the next coding question in under ${s >= 120 ? `${s / 60} minutes` : `${s} seconds`}, before they wake.` },
  ],
};

const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

export interface MissionOffer {
  id: string; kind: MissionKind; priority: MissionPriority;
  need: number; seconds: number; reward: number; penalty: number;
  state: string; started_at?: string | null;
}

export function missionFromOffer(o: MissionOffer): Mission {
  const story = pick(STORIES[o.kind]);
  return {
    id: o.id, kind: o.kind, priority: o.priority,
    code: story.code, brief: story.brief(o.need, o.seconds),
    need: o.need, seconds: o.seconds, reward: o.reward, penalty: o.penalty,
    progress: 0, state: "offer", startedAt: 0,
  };
}

export function scoreMission(
  m: Mission, answer: { correct: boolean; code: boolean }, now = Date.now(),
): Mission {
  if (m.state !== "active") return m;
  if (m.kind === "streak") {
    if (!answer.correct) return { ...m, state: "lost" };
    const progress = m.progress + 1;
    return { ...m, progress, state: progress >= m.need ? "won" : "active" };
  }
  if (m.kind === "code" && !answer.code) return m;
  const inTime = now - m.startedAt <= m.seconds * 1000;
  return { ...m, progress: 1, state: answer.correct && inTime ? "won" : "lost" };
}
