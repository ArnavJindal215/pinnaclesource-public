import { expandQuestion } from "../build.mjs";
import EXPEDITIONS from "./expeditions.mjs";
import BOSSES from "./bosses.mjs";

export const GAMES = {
  "warm-up":        { group: "foundations", engine: "rapid",  rounds: 12 },
  "trace-the-loop": { group: "collections", engine: "recall", rounds: 10 },
  "text-rush":      { group: "abstraction", engine: "fix",    rounds: 3 },
  "key-lookup":     { group: "objects",     engine: "rapid",  rounds: 14 },
  "array-drill":    { group: "systems",     engine: "fix",    rounds: 3 },
  "cost-call":      { group: "craft",       engine: "rapid",  rounds: 16 },
};

export const BOSS_LAYOUT = [
  { kind: "pick", hp: 10 }, { kind: "pick", hp: 10 }, { kind: "pick", hp: 10 },
  { kind: "code", hp: 17 }, { kind: "pick", hp: 10 }, { kind: "code", hp: 17 },
  { kind: "pick", hp: 10 }, { kind: "code", hp: 16 },
];

const place = (slug, scaffold) => ({ slug, n: scaffold ? 1 : 99 });

export function buildGames() {
  const out = [];
  for (const [game, defs] of Object.entries(EXPEDITIONS)) {
    if (!GAMES[game]) throw new Error(`unknown game: ${game}`);
    defs.forEach((d, i) => {
      const q = expandQuestion(place(`exp-${game}`, false), "pool", i, d);
      out.push({ ...q, pool: "expedition", game, group: GAMES[game].group });
    });
  }
  return out;
}

export function buildBosses() {
  return Object.entries(BOSSES).map(([group, b]) => ({
    group,
    picks: b.picks.map((d, i) => ({
      ...expandQuestion(place(`boss-${group}`, b.scaffold), "pick", i, d), pool: "boss", group })),
    code: b.code.map((d, i) => ({
      ...expandQuestion(place(`boss-${group}`, b.scaffold), "code", i, d), pool: "boss", group })),
  }));
}
