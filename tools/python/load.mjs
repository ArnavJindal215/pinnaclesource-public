import fs from "node:fs";
import path from "node:path";
import { MODULES, TIERS, GROUPS, groupOf } from "./modules.mjs";
import { readCorpus, allQuestionFiles, shuffleOptions } from "./corpus.mjs";

const root = process.cwd();
for (const f of [".env.local", "client/.env.local"]) {
  const p = path.join(root, f);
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
const RETIRE = process.argv.includes("--retire");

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
      apikey: KEY,
      Authorization: `Bearer ${KEY}`,
      "Content-Type": "application/json",
      ...(prefer ? { Prefer: prefer } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${table} → ${res.status} ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : null;
}

const select = (table, query) => rest("GET", table, { query });
const upsert = (table, rows, onConflict) =>
  rest("POST", table, {
    body: rows,
    query: `?on_conflict=${onConflict}`,
    prefer: "resolution=merge-duplicates,return=representation",
  });

const DIFFICULTY = {
  easy: "Beginner",
  medium: "Intermediate",
  hard: "Advanced",
  expert: "Expert",
  master: "Master",
};

async function inBatches(rows, size, fn) {
  const out = [];
  for (let i = 0; i < rows.length; i += size) out.push(...(await fn(rows.slice(i, i + size))));
  return out;
}

const byModule = new Map();
{
  const { entries, structural } = await readCorpus(allQuestionFiles());
  if (structural.length) throw new Error(`the corpus does not pass its structure check:\n${structural.join("\n")}`);
  for (const e of entries) {
    if (!byModule.has(e.mod.slug)) byModule.set(e.mod.slug, []);
    byModule.get(e.mod.slug).push(shuffleOptions(e.expanded));
  }
}

const missing = MODULES.filter((m) => !byModule.has(m.slug));
if (missing.length) throw new Error(`no questions authored for: ${missing.map((m) => m.slug).join(", ")}`);

const total = [...byModule.values()].reduce((a, b) => a + b.length, 0);
console.log(`${total} questions across ${byModule.size} modules${DRY ? "  (dry run)" : ""}\n`);

const disciplineSlug = (g) => `py-${g.slug}`;
const expeditionSlug = (m) => `py-${m.slug}-expedition`;
const bossSlug = (g) => `py-${g.slug}-boss`;

const routeOrder = (m) => groupOf(m.n).modules.indexOf(m.n) + 1;

const CAMP_ORDER = ["base-camp", "forest-line", "alpine-ridge", "snow-peak", "the-summit"];
const campFor = (groupIndex) =>
  CAMP_ORDER[Math.min(CAMP_ORDER.length - 1, groupIndex)];

if (DRY) {
  for (const [gi, g] of GROUPS.entries()) {
    const mods = g.modules.map((n) => MODULES.find((m) => m.n === n));
    const qs = mods.flatMap((m) => byModule.get(m.slug));
    const code = qs.filter((q) => q.question_type === "code_response").length;
    console.log(`${g.name.padEnd(12)} ${String(mods.length).padStart(2)} expeditions · ` +
      `${String(qs.length).padStart(4)} questions (${String(code).padStart(3)} code) · ` +
      `${campFor(gi).padEnd(12)} · boss "${g.boss.name}"`);
    for (const m of mods) {
      console.log(`     ${String(routeOrder(m)).padStart(2)}. ${m.expedition.name}` +
        `  (${m.name})`);
    }
  }
  console.log(`\nwould write ${GROUPS.length} disciplines, ${MODULES.length} expeditions, ` +
    `${total} questions, ${GROUPS.length} bosses`);
  if (RETIRE) console.log("would unpublish everything not in that set");
  process.exit(0);
}

if (RETIRE) {
  const keep = new Set(GROUPS.map(disciplineSlug));
  const olds = await select("disciplines", "?select=id,slug,name");
  const stale = olds.filter((d) => !keep.has(d.slug));
  for (const d of stale) {
    await rest("PATCH", "disciplines", {
      body: {
        is_published: false,
        name: /\(JavaScript\)$|^Python · /.test(d.name)
          ? d.name : `Python · ${d.name}`,
      },
      query: `?id=eq.${d.id}`,
    });
    await rest("PATCH", "boss_battles", { body: { is_published: false }, query: `?discipline_id=eq.${d.id}` });
  }
  console.log(`retired      ${stale.length} old disciplines (unpublished, not deleted)`);
}

const disciplines = await upsert("disciplines", GROUPS.map((g, i) => ({
  slug: disciplineSlug(g),
  name: g.name,
  description: g.blurb,
  accent: g.accent,
  color: g.accent,
  display_order: i + 1,
  sort_order: i + 1,
  is_published: true,
})), "slug");
const disciplineId = new Map(disciplines.map((d) => [d.slug, d.id]));
console.log(`disciplines  ${disciplines.length}`);

function tutorialFor(m) {
  const concepts = m.concepts.split(", ");
  const listed = concepts.length > 6
    ? `${concepts.slice(0, 6).join(", ")}, and more`
    : concepts.join(", ");

  return {
    intro: m.blurb,
    steps: [
      {
        heading: "What it covers",
        body: `${m.name}: ${listed}. The questions only use things from this topic and the ones before it.`,
      },
      {
        heading: "How a run goes",
        body: "You get a set of questions from this topic. A wrong answer costs a life and shows you the "
            + "right answer. Anything you miss comes back at the end of the run so you can try it again.",
      },
      {
        heading: "Coding questions",
        body: "Some questions give you a code editor. Run tests checks your code against the examples, and "
            + "you can use it as much as you want. Submit runs more tests, and your code has to pass all "
            + "of them.",
      },
      {
        heading: "Clearing it",
        body: "You finish a topic by clearing it at all five difficulties.",
      },
    ],
  };
}

const existingModules = await select("modules", "?select=id,slug");
const bySlug = new Map(existingModules.map((m) => [m.slug, m.id]));

const moduleRows = MODULES.map((m) => ({
  slug: expeditionSlug(m),
  discipline_id: disciplineId.get(disciplineSlug(groupOf(m.n))),
  name: m.expedition.name,
  description: m.expedition.tagline,
  expedition_name: m.expedition.name,
  premise: m.expedition.tagline,
  conceptual_skill: m.concepts,
  display_order: routeOrder(m),
  route_order: routeOrder(m),
  required_completions: 5,
  tutorial: tutorialFor(m),
  is_published: true,
}));

const moduleId = new Map();
let moved = 0;
for (const row of moduleRows) {
  const known = bySlug.get(row.slug);
  if (known) {
    const [updated] = await rest("PATCH", "modules", {
      body: row, query: `?id=eq.${known}`, prefer: "return=representation",
    });
    moduleId.set(row.slug, updated.id);
    moved++;
  } else {
    const [created] = await rest("POST", "modules", {
      body: [row], prefer: "return=representation",
    });
    moduleId.set(row.slug, created.id);
  }
}
console.log(`expeditions  ${moduleRows.length}${moved ? ` (${moved} re-pointed)` : ""}`);

const rows = [];
for (const m of MODULES) {
  byModule.get(m.slug).forEach((q, i) => rows.push({
    slug: q.slug,
    module_id: moduleId.get(expeditionSlug(m)),
    discipline_id: disciplineId.get(disciplineSlug(groupOf(m.n))),
    title: q.title,
    prompt: q.prompt,
    context: q.context ?? "",
    question_type: q.question_type,
    difficulty: DIFFICULTY[q.tier],
    tier: q.tier,
    estimated_minutes: q.question_type === "code_response" ? 6 : 2,
    expected_response: q.expected_response ?? {},
    metadata: { attribution: q.attribution, kind: q.kind, module: q.module },
    display_order: i + 1,
    is_published: true,
  }));
}
const written = await inBatches(rows, 200, (batch) => upsert("questions", batch, "slug"));
const questionId = new Map(written.map((q) => [q.slug, q.id]));
console.log(`questions    ${written.length}`);

{
  const liveSlugs = new Set(written.map((q) => q.slug));
  const ownedModules = [...moduleId.values()];
  let retired = 0;
  for (let i = 0; i < ownedModules.length; i += 40) {
    const chunk = ownedModules.slice(i, i + 40).map((x) => `"${x}"`).join(",");
    const existing = await select(
      "questions", `?select=id,slug&is_published=eq.true&module_id=in.(${chunk})`);
    const stale = existing.filter((q) => !liveSlugs.has(q.slug));
    for (let j = 0; j < stale.length; j += 100) {
      const ids = stale.slice(j, j + 100).map((q) => `"${q.id}"`).join(",");
      await rest("PATCH", "questions",
        { body: { is_published: false }, query: `?id=in.(${ids})` });
    }
    retired += stale.length;
  }
  if (retired) console.log(`retired      ${retired} superseded questions (unpublished)`);
}

const ids = [...questionId.values()];
for (let i = 0; i < ids.length; i += 100) {
  const chunk = ids.slice(i, i + 100).map((x) => `"${x}"`).join(",");
  await rest("DELETE", "question_options", { query: `?question_id=in.(${chunk})` });
  await rest("DELETE", "question_tests", { query: `?question_id=in.(${chunk})` });
}

const options = [];
const tests = [];
for (const m of MODULES) {
  for (const q of byModule.get(m.slug)) {
    const id = questionId.get(q.slug);
    q.options.forEach((o, i) => options.push({
      question_id: id, label: o.label, value: String(i),
      is_correct: !!o.correct, display_order: i + 1,
    }));
    for (const t of q.tests ?? []) {
      tests.push({ question_id: id, kind: t.kind, harness: t.harness });
    }
  }
}
await inBatches(options, 400, (b) => rest("POST", "question_options", { body: b, prefer: "return=representation" }));
await inBatches(tests, 200, (b) => rest("POST", "question_tests", { body: b, prefer: "return=representation" }));
console.log(`options      ${options.length}`);
console.log(`tests        ${tests.length}`);

const solutions = [];
for (const m of MODULES) {
  for (const q of byModule.get(m.slug)) {
    if (q.question_type !== "code_response" || !q.reference) continue;
    solutions.push({
      question_id: questionId.get(q.slug),
      solution: q.reference,
      explanation: null,
      updated_at: new Date().toISOString(),
    });
  }
}
await inBatches(solutions, 200, (b) => upsert("question_solutions", b, "question_id"));
console.log(`solutions    ${solutions.length}`);

const camps = await select("camps", "?select=id,slug");
const campId = new Map(camps.map((c) => [c.slug, c.id]));

const oldBosses = await select("boss_battles", "?select=id,slug&is_published=eq.true");
const keepBosses = new Set(GROUPS.map(bossSlug));
for (const b of oldBosses.filter((b) => !keepBosses.has(b.slug))) {
  await rest("PATCH", "boss_battles", { body: { is_published: false }, query: `?id=eq.${b.id}` });
}

const bosses = await upsert("boss_battles", GROUPS.map((g, i) => ({
  slug: bossSlug(g),
  name: g.boss.name,
  tagline: g.boss.tagline,
  description: g.boss.brief,
  discipline_id: disciplineId.get(disciplineSlug(g)),
  camp_id: campId.get(campFor(i)),
  difficulty: i <= 1 ? "Intermediate" : i <= 3 ? "Advanced" : "Expert",
  phases: [],
  skills_tested: g.modules
    .map((n) => MODULES.find((m) => m.n === n).name).slice(0, 6),
  display_order: i + 1,
  is_published: true,
})), "slug");
console.log(`bosses       ${bosses.length}`);

console.log("\ndone");
