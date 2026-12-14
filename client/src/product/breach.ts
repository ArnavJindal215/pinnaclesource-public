import { runPython } from "./sandbox/pyRun";
import type { PyRuntime } from "./sandbox/pyharness";

export interface Break {
  code: string;
  line: number;
}

type Op = { re: RegExp; to: string | ((m: string) => string) };

const OPS: Op[] = [
  { re: /<=/g, to: "<" },
  { re: />=/g, to: ">" },
  { re: /(?<![<>=!-])<(?![<=])/g, to: "<=" },
  { re: /(?<![<>=!-])>(?![>=])/g, to: ">=" },
  { re: /==/g, to: "!=" },
  { re: /!=/g, to: "==" },
  { re: / \+ /g, to: " - " },
  { re: / - /g, to: " + " },
  { re: /\+=/g, to: "-=" },
  { re: /-=/g, to: "+=" },
  { re: /\bTrue\b/g, to: "False" },
  { re: /\bFalse\b/g, to: "True" },
  { re: / and /g, to: " or " },
  { re: / or /g, to: " and " },
  { re: /\bmax\(/g, to: "min(" },
  { re: /\bmin\(/g, to: "max(" },
  { re: /\[0\]/g, to: "[1]" },
  { re: /\[-1\]/g, to: "[0]" },
  { re: /\.lower\(\)/g, to: ".upper()" },
  { re: /\.upper\(\)/g, to: ".lower()" },
  { re: /= 0\b/g, to: "= 1" },
  { re: /\+ 1\b/g, to: "+ 2" },
  { re: /- 1\b/g, to: "- 2" },
];

const inString = (line: string, at: number) => {
  let quote: string | null = null;
  for (let i = 0; i < at; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === "\\") { i++; continue; }
      if (ch === quote) quote = null;
    } else if (ch === "'" || ch === '"') quote = ch;
    else if (ch === "#") return true;
  }
  return quote !== null;
};

export function candidates(code: string): Break[] {
  const lines = code.split("\n");
  const out: Break[] = [];
  let doc = false;
  lines.forEach((line, i) => {
    const t = line.trim();
    const fences = (t.match(/"""|'''/g) ?? []).length;
    if (doc || fences) { if (fences % 2 === 1) doc = !doc; return; }
    if (!t || t.startsWith("#") || /^(def|class|import|from|@)\b/.test(t)) return;
    for (const op of OPS) {
      op.re.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = op.re.exec(line))) {
        if (inString(line, m.index)) continue;
        const to = typeof op.to === "string" ? op.to : op.to(m[0]);
        const next = line.slice(0, m.index) + to + line.slice(m.index + m[0].length);
        out.push({ code: [...lines.slice(0, i), next, ...lines.slice(i + 1)].join("\n"), line: i + 1 });
      }
    }
  });
  lines.forEach((line, i) => {
    const t = line.trim();
    if (!t || t.startsWith("#") || /^(def|class|import|from|@)\b/.test(t)) return;
    const m = /(["'])((?:\\.|(?!\1).)+)\1/.exec(line);
    if (!m) return;
    const body = m[2];
    const at = m.index + 1;
    const swaps: string[] = [];
    let letter = -1;
    for (let k = 0; k < body.length; k++) {
      if (/[A-Za-z]/.test(body[k]) && body[k - 1] !== "\\") { letter = k; break; }
    }
    if (letter >= 0) {
      const ch = body[letter];
      const flipped = ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase();
      swaps.push(body.slice(0, letter) + flipped + body.slice(letter + 1));
    }
    if (body.includes("\\t")) swaps.push(body.replace("\\t", " "));
    if (body.includes(": ")) swaps.push(body.replace(": ", ":"));
    const words = body.split(" ");
    if (words.length > 2) swaps.push(words.filter((_, k) => k !== words.length - 1).join(" "));
    for (const sw of swaps) {
      const next = line.slice(0, at) + sw + line.slice(at + body.length);
      out.push({ code: [...lines.slice(0, i), next, ...lines.slice(i + 1)].join("\n"), line: i + 1 });
    }
  });

  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export async function pickBreak(
  code: string, exampleTest: string | null | undefined, timeoutMs: number, runtime: PyRuntime,
): Promise<Break | null> {
  if (!exampleTest) return null;
  for (const c of candidates(code).slice(0, 8)) {
    try {
      const o = await runPython(c.code, exampleTest, Math.min(timeoutMs, 3000), runtime);
      if (o.total > 0 && o.passed < o.total && !o.timedOut && !o.crashed) return c;
    } catch { return null; }
  }
  return null;
}
