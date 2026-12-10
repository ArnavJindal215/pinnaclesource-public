import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MODULES, TIERS } from "./modules.mjs";
import { expandQuestion } from "./build.mjs";

export const QUESTION_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "questions");

export async function readCorpus(files) {
  const byslug = new Map(MODULES.map((m) => [m.slug, m]));
  const seen = new Map();
  const owners = new Set();
  const entries = [];
  const structural = [];
  const sorted = [...files].sort((a, b) => path.basename(a).localeCompare(path.basename(b)));

  for (const f of sorted) {
    const content = (await import(`file://${path.resolve(f)}`)).default;
    for (const [slug, tiers] of Object.entries(content)) {
      const mod = byslug.get(slug);
      if (!mod) { structural.push(`${path.basename(f)}: unknown module slug: ${slug}`); continue; }
      const first = !owners.has(slug);
      owners.add(slug);
      for (const tier of TIERS) {
        const list = tiers[tier] ?? [];
        if (first && list.length !== 5) structural.push(`${slug}/${tier}: ${list.length} questions, want 5`);
        const key = `${slug}/${tier}`;
        const offset = seen.get(key) ?? 0;
        list.forEach((q, n) => {
          const i = offset + n;
          try { entries.push({ file: f, mod, tier, i, q, expanded: expandQuestion(mod, tier, i, q) }); }
          catch (e) { structural.push(`${slug}/${tier}[${i}]: ${e.message}`); }
        });
        seen.set(key, offset + list.length);
      }
    }
  }
  return { entries, structural };
}

export const allQuestionFiles = () =>
  fs.readdirSync(QUESTION_DIR).filter((f) => f.endsWith(".mjs")).sort().map((f) => path.join(QUESTION_DIR, f));

const seedOf = (text) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
};

export function shuffleOptions(q) {
  if (!Array.isArray(q.options) || q.options.length < 2) return q;
  let seed = seedOf(q.slug);
  const next = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = q.options.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [q.options[i], q.options[j]] = [q.options[j], q.options[i]];
  }
  return q;
}

