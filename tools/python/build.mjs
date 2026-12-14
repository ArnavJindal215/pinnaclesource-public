import crypto from "node:crypto";

const sha = (s) => crypto.createHash("sha1").update(s).digest("hex").slice(0, 10);

export function py(v) {
  if (v === null || v === undefined) return "None";
  if (typeof v === "boolean") return v ? "True" : "False";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "float('nan')";
  if (typeof v === "string") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(py).join(", ")}]`;
  if (v instanceof Set) return v.size ? `{${[...v].map(py).join(", ")}}` : "set()";
  if (v && v.__tuple) return `(${v.__tuple.map(py).join(", ")}${v.__tuple.length === 1 ? "," : ""})`;
  if (v instanceof Map) {
    return v.size ? `{${[...v].map(([k, x]) => `${py(k)}: ${py(x)}`).join(", ")}}` : "{}";
  }
  if (typeof v === "object") {
    return `{${Object.entries(v).map(([k, x]) => `${py(k)}: ${py(x)}`).join(", ")}}`;
  }
  return String(v);
}

export const tup = (...items) => ({ __tuple: items });
export const raw = (src) => ({ __raw: src });

const arg = (v) => (v && v.__raw ? v.__raw : py(v));

function suiteFor(name, cases, extra) {
  return cases.map(([args, want]) => {
    const call = `${name}(${(Array.isArray(args) ? args : [args]).map(arg).join(", ")})`;
    return `_eq(${call}, ${py(want)}, ${py(call)})`;
  }).join("\n") + (extra ? `\n${extra}` : "");
}

const exampleFor = (name, cases) => suiteFor(name, cases.slice(0, 2));

function harnessFor(q) {
  if (q.harness) return q.harness;
  return suiteFor(q.name, q.cases, q.extra);
}
function visibleFor(q) {
  if (q.harness) return q.example ?? q.harness;
  return exampleFor(q.name, q.cases);
}

function outputDistractors(correct, extras = []) {
  const out = [];
  const push = (v) => {
    const s = String(v);
    if (s !== String(correct) && !out.includes(s) && s.length <= 140) out.push(s);
  };
  extras.forEach(push);

  const n = Number(correct);
  if (Number.isFinite(n) && String(correct).trim() !== "") {
    push(n + 1); push(n - 1);
    if (Number.isInteger(n)) push((n / 2).toFixed(1)); else push(Math.round(n));
  }
  if (correct === "True") push("False");
  if (correct === "False") push("True");
  return out.slice(0, 3);
}

function runtimeFor(reference, harness) {
  const text = `${reference ?? ""}\n${harness ?? ""}`;
  const packages = [];
  if (/\bimport\s+sqlite3\b/.test(text)) packages.push("sqlite3");
  const isAsync = /\bawait\s/.test(harness ?? "")
    || /^\s*async\s+def\b/m.test(reference ?? "");
  return { packages, async: isAsync };
}

export function expand(mod, tier, i, q) {
  const scaffold = mod.n <= 15;
  const wrapperNote = scaffold
    ? "\n\nThe `def` line is already there. You just need to write the body."
    : "";

  const base = {
    slug: `py-${mod.slug}-${tier}-${i + 1}-${sha(mod.slug + tier + i + (q.q ?? q.name ?? q.spec ?? (q.t === "blank" ? `${q.val}\n${q.goal}` : "")))}`,
    module: mod.slug,
    tier,
    attribution: "Written for Pinnacle",
    kind: q.t,
  };

  switch (q.t) {
    case "fn": {
      const sig = q.sig ?? `${q.name}()`;
      const head = q.header ?? `def ${sig}:`;
      return {
        ...base,
        title: `Write ${q.name}`,
        question_type: "code_response",
        prompt: (q.prompt
          ?? `Write a function called \`${q.name}\` that does what's described below.\n\nWe test it on more than just the examples, so think about edge cases too.`) + wrapperNote,
        context: q.spec,
        expected_response: {
          language: "python",
          starter: `# ${q.spec.split("\n").join("\n# ")}\n${head}\n    `,
          entryPoint: q.name,
          timeoutMs: q.timeout ?? 5000,
        },
        options: [],
        tests: [
          { kind: "example", harness: visibleFor(q) },
          { kind: "hidden", harness: harnessFor(q) },
        ],
        reference: `${head}\n${q.sol.split("\n").map((l) => (l.trim() ? `    ${l}` : l)).join("\n")}`,
      };
    }

    case "fix": {
      const sig = q.sig ?? `${q.name}()`;
      const head = q.header ?? `def ${sig}:`;
      return {
        ...base,
        title: `Fix ${q.name}`,
        question_type: "code_response",
        prompt: q.prompt
          ?? `\`${q.name}\` is wrong. ${q.hint ?? "There's one bug in it."}\n\nFix it without rewriting the whole thing. The overall idea is right.`,
        scaffolded: scaffold,
        context: q.spec,
        expected_response: {
          language: "python",
          starter: `${head}\n${q.broken.split("\n").map((l) => (l.trim() ? `    ${l}` : l)).join("\n")}`,
          entryPoint: q.name,
          timeoutMs: q.timeout ?? 5000,
        },
        options: [],
        tests: [
          { kind: "example", harness: visibleFor(q) },
          { kind: "hidden", harness: harnessFor(q) },
        ],
        reference: `${head}\n${q.sol.split("\n").map((l) => (l.trim() ? `    ${l}` : l)).join("\n")}`,
      };
    }

    case "cls": {
      const header = q.header ?? `class ${q.name}:`;
      const given = q.given ? `${q.given}\n\n\n` : "";
      return {
        ...base,
        title: `Write ${q.name}`,
        question_type: "code_response",
        prompt: q.prompt
          ?? `Write the \`${q.name}\` class.\n\nMake sure every method below is there and does what it says.`,
        context: q.spec,
        expected_response: {
          language: "python",
          starter: given + (q.broken ?? `${header}\n    `),
          entryPoint: q.name,
          timeoutMs: q.timeout ?? 5000,
        },
        options: [],
        tests: [
          { kind: "example", harness: q.example ?? q.harness },
          { kind: "hidden", harness: q.harness },
        ],
        reference: given + q.sol,
      };
    }

    case "match": {
      const harness = `_printed(${py(q.expect)}, "output")`;
      return {
        ...base,
        title: q.title ?? (q.broken ? "Repair the output" : "Match the output"),
        question_type: "code_response",
        prompt: q.prompt ?? (q.broken
          ? `This is supposed to print exactly the following, and it does not:\n\n${q.expect.replace(/\n$/, "")}\n\nRepair it.`
          : `Write code that prints exactly this and nothing else:\n\n${q.expect.replace(/\n$/, "")}`),
        context: q.spec ?? "",
        expected_response: {
          language: "python",
          starter: q.broken ? q.broken : "",
          timeoutMs: q.timeout ?? 5000,
        },
        options: [],
        tests: [
          { kind: "example", harness },
          { kind: "hidden", harness },
        ],
        reference: q.sol,
      };
    }

    case "mcq":
      return {
        ...base,
        title: q.title ?? "Choose the right answer",
        question_type: "multiple_choice",
        prompt: q.q,
        context: q.code ?? "",
        options: q.opts.map((label, n) => ({ label, correct: n === q.a })),
        tests: [],
      };

    case "multi":
      return {
        ...base,
        title: q.title ?? "Pick the right set",
        question_type: "multiple_choice",
        prompt: `${q.q}\n\nMore than one can be right. Pick the option with all the right ones and none of the wrong ones.`,
        context: q.code ?? "",
        options: q.opts.map((label, n) => ({ label, correct: n === q.a })),
        tests: [],
      };

    case "out":
      return {
        ...base,
        title: q.title ?? "Predict the output",
        question_type: "multiple_choice",
        prompt: (q.prompt ?? "What does this code print?")
          + ([q.a, ...(q.wrong ?? [])].some((o) => /^\w*(Error|Exception)\b/.test(String(o)))
            ? "\n\nIf it stops with an error before printing, pick the error."
            : ""),
        context: q.code,
        options: [
          { label: q.a, correct: true },
          ...outputDistractors(q.a, q.wrong ?? []).map((label) => ({ label, correct: false })),
        ],
        tests: [],
      };

    case "fill":
      return {
        ...base,
        title: q.title ?? "Fill in the blank",
        question_type: "multiple_choice",
        prompt: q.prompt == null
          ? "Which option belongs in the blank (____) in the code?"
          : /\bblank\b/i.test(q.prompt) ? q.prompt : `${q.prompt}\n\nPick the option that fills the blank (____) in the code.`,
        context: q.code,
        options: q.opts.map((label, n) => ({ label, correct: n === q.a })),
        tests: [],
      };

    case "blank":
      return {
        ...base,
        title: q.title ?? "Make it print",
        question_type: "fill_blank",
        prompt: q.prompt ?? "Fill the blank so the code prints exactly the goal.",
        context: `${q.v} = ${q.val}\nprint(${q.left}____${q.right})`,
        expected_response: { name: q.v, value: q.val, left: q.left, right: q.right, goal: q.goal, answers: q.a },
        options: [],
        tests: [],
      };

    case "order":
      return {
        ...base,
        title: q.title ?? "Put it in order",
        question_type: "multiple_choice",
        prompt: `${q.q}\n\nWhich ordering is correct?`,
        context: q.code ?? "",
        options: q.opts.map((label, n) => ({ label, correct: n === q.a })),
        tests: [],
      };

    default:
      throw new Error(`unknown question type: ${q.t}`);
  }
}

export function expandQuestion(mod, tier, i, q) {
  const out = expand(mod, tier, i, q);
  if (out.question_type !== "code_response") return out;
  const hidden = out.tests.find((t) => t.kind === "hidden")?.harness;
  out.expected_response = { ...out.expected_response, runtime: runtimeFor(out.reference, hidden) };
  return out;
}
