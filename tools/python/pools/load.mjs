import fs from "node:fs";
import path from "node:path";
import { GAMES, BOSS_LAYOUT, buildGames, buildBosses } from "./build.mjs";

for (const f of [".env.local", "client/.env.local"]) {
  const p = path.join(process.cwd(), f);
  if (!fs.existsSync(p)) continue;
  for (const line of fs.readFileSync(p, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) process.env[m[1]] ??= m[2].replace(/^["']|["']$/g, "");
  }
}
const BASE = process.env.REACT_APP_SUPABASE_URL;
const KEY = process.env.SERVICE_KEY;
if (!BASE || !KEY) {
  console.error("Need REACT_APP_SUPABASE_URL and SERVICE_KEY in .env.local");
  process.exit(2);
}
const DRY = process.argv.includes("--dry");

async function rest(method, table, opts = {}) {
  const repeatable = method !== "POST" || /on_conflict=/.test(opts.query ?? "");
  for (let attempt = 1; ; attempt++) {
    try {
      return await restOnce(method, table, opts);
    } catch (error) {
      const network = error instanceof TypeError && /fetch failed/.test(error.message);
      if (!network || !repeatable || attempt >= 5) throw error;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
}

async function restOnce(method, table, { body, query = "", prefer } = {}) {
  const res = await fetch(`${BASE}/rest/v1/${table}${query}`, {
    method,
    headers: {
      apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json",
      ...(prefer ? { Prefer: prefer } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${table} → ${res.status} ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : null;
}
const select = (table, query) => rest("GET", table, { query });
const upsert = (table, rows, onConflict) => rest("POST", table, {
  body: rows, query: `?on_conflict=${onConflict}`,
  prefer: "resolution=merge-duplicates,return=representation",
});
async function inBatches(rows, size, fn) {
  const out = [];
  for (let i = 0; i < rows.length; i += size) out.push(...((await fn(rows.slice(i, i + size))) ?? []));
  return out;
}

const seedOf = (text) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
};
function shuffled(slug, options) {
  const out = [...options];
  let seed = seedOf(slug);
  const next = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const BRIEF = {
  fix: "Fix the bug in this code.",
  match: "Make it print exactly what's asked.",
  cls: "Write the class so it passes all the tests.",
  fn: "Write the function so it passes all the tests.",
};

const games = buildGames();
const bosses = buildBosses();

const missions = await select("expedition_missions", "?select=id,slug,discipline_id,difficulty");
const missionBy = new Map(missions.map((m) => [m.slug, m]));
const encounters = await select("boss_battles", "?select=id,slug,discipline_id,difficulty&is_published=eq.true");
const encounterBy = new Map(encounters.map((b) => [b.slug, b]));

for (const game of Object.keys(GAMES)) if (!missionBy.has(game)) throw new Error(`no expedition_missions row for ${game}`);
for (const b of bosses) if (!encounterBy.has(`py-${b.group}-boss`)) throw new Error(`no published encounter py-${b.group}-boss`);

const rowFor = (q, extra, i) => ({
  slug: q.slug,
  module_id: null,
  title: q.title,
  prompt: q.prompt,
  context: q.context ?? "",
  question_type: q.question_type,
  tier: null,
  estimated_minutes: q.question_type === "code_response" ? 6 : 1,
  expected_response: q.expected_response ?? {},
  display_order: i + 1,
  is_published: true,
  ...extra,
});

const gameRows = games.map((q, i) => {
  const m = missionBy.get(q.game);
  return rowFor(q, {
    pool: "expedition", mission_id: m.id, discipline_id: m.discipline_id, difficulty: m.difficulty,
    metadata: { attribution: q.attribution, kind: q.kind, pool: "expedition", game: q.game },
  }, i);
});
const bossCode = bosses.flatMap((b) => b.code);
const bossRows = bossCode.map((q, i) => {
  const e = encounterBy.get(`py-${q.group}-boss`);
  return rowFor(q, {
    pool: "boss", mission_id: null, discipline_id: e.discipline_id, difficulty: e.difficulty,
    metadata: { attribution: q.attribution, kind: q.kind, pool: "boss", boss: e.slug },
  }, i);
});
const rows = [...gameRows, ...bossRows];
const built = new Map([...games, ...bossCode].map((q) => [q.slug, q]));

console.log(`games       ${gameRows.length} questions in ${Object.keys(GAMES).length} pools`);
console.log(`bosses      ${bosses.length} encounters × ${BOSS_LAYOUT.length} stages (${bossRows.length} code questions)`);
if (DRY) { console.log("\n(dry run, nothing written)"); process.exit(0); }

const written = await inBatches(rows, 100, (b) => upsert("questions", b, "slug"));
const idOf = new Map(written.map((q) => [q.slug, q.id]));
console.log(`questions   ${written.length} written`);

{
  const live = new Set(written.map((q) => q.slug));
  const existing = await select("questions", "?select=id,slug&is_published=eq.true&pool=in.(expedition,boss)");
  const stale = existing.filter((q) => !live.has(q.slug));
  for (let i = 0; i < stale.length; i += 100) {
    const ids = stale.slice(i, i + 100).map((q) => `"${q.id}"`).join(",");
    await rest("PATCH", "questions", { body: { is_published: false }, query: `?id=in.(${ids})` });
  }
  if (stale.length) console.log(`retired     ${stale.length} pool questions no longer in the source`);
}

const ids = [...idOf.values()];
for (let i = 0; i < ids.length; i += 100) {
  const chunk = ids.slice(i, i + 100).map((x) => `"${x}"`).join(",");
  await rest("DELETE", "question_options", { query: `?question_id=in.(${chunk})` });
  await rest("DELETE", "question_tests", { query: `?question_id=in.(${chunk})` });
}
const options = [];
const tests = [];
const solutions = [];
for (const [slug, id] of idOf) {
  const q = built.get(slug);
  shuffled(slug, q.options ?? []).forEach((o, i) => options.push({
    question_id: id, label: o.label, value: String(i), is_correct: !!o.correct, display_order: i + 1,
  }));
  for (const t of q.tests ?? []) tests.push({ question_id: id, kind: t.kind, harness: t.harness });
  if (q.question_type === "code_response" && q.reference) {
    solutions.push({ question_id: id, solution: q.reference, explanation: null, updated_at: new Date().toISOString() });
  }
}
await inBatches(options, 400, (b) => rest("POST", "question_options", { body: b, prefer: "return=representation" }));
await inBatches(tests, 200, (b) => rest("POST", "question_tests", { body: b, prefer: "return=representation" }));
await inBatches(solutions, 200, (b) => upsert("question_solutions", b, "question_id"));
console.log(`options     ${options.length}`);
console.log(`tests       ${tests.length}`);
console.log(`solutions   ${solutions.length}`);

const stages = [];
for (const b of bosses) {
  const e = encounterBy.get(`py-${b.group}-boss`);
  const picks = [...b.picks];
  const code = [...b.code];
  BOSS_LAYOUT.forEach((slot, i) => {
    const base = { boss_id: e.id, stage_order: i + 1, hp: slot.hp, min_words: null };
    if (slot.kind === "pick") {
      const q = picks.shift();
      const opts = shuffled(q.slug, q.options);
      stages.push({
        ...base, kind: "pick", title: q.title, brief: q.prompt,
        artefacts: q.context ? [{ type: "code", label: "The code", lines: q.context.split("\n") }] : [],
        options: opts.map((o) => o.label),
        answer: opts.findIndex((o) => o.correct),
        question_id: null,
      });
    } else {
      const q = code.shift();
      stages.push({
        ...base, kind: "fix", title: q.title, brief: BRIEF[q.kind] ?? BRIEF.fn,
        artefacts: [], options: [], answer: null,
        question_id: idOf.get(q.slug),
      });
    }
  });
}
const encounterIds = bosses.map((b) => `"${encounterBy.get(`py-${b.group}-boss`).id}"`).join(",");
await rest("DELETE", "boss_stages", { query: `?boss_id=in.(${encounterIds})` });
await inBatches(stages, 100, (b) => rest("POST", "boss_stages", { body: b, prefer: "return=representation" }));
console.log(`boss stages ${stages.length}`);
console.log("\ndone");
