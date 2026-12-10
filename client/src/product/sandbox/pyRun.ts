import { buildPyProgram, buildPyAsyncProgram, pyExpectedChecks } from "./pyharness";
import type { TestOutcome } from "./pyharness";
import type { PyRuntime } from "./pyharness";

const PYODIDE_VERSION = "0.26.4";
const PYODIDE_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

type Pyodide = {
  runPythonAsync(code: string): Promise<string>;
  loadPackage(names: string | string[]): Promise<void>;
};

let loading: Promise<Pyodide> | null = null;

export type LoadState = "idle" | "loading" | "ready" | "failed";
const listeners = new Set<(s: LoadState) => void>();
let state: LoadState = "idle";

export function onPythonLoad(fn: (s: LoadState) => void): () => void {
  listeners.add(fn);
  fn(state);
  return () => { listeners.delete(fn); };
}

const setState = (s: LoadState) => {
  state = s;
  for (const fn of listeners) fn(s);
};

export function loadPython(): Promise<Pyodide> {
  if (loading) return loading;
  setState("loading");

  loading = (async () => {
    const w = window as unknown as { loadPyodide?: (o: unknown) => Promise<Pyodide> };

    if (!w.loadPyodide) {
      await new Promise<void>((resolve, reject) => {
        const tag = document.createElement("script");
        tag.src = `${PYODIDE_URL}pyodide.js`;
        tag.onload = () => resolve();
        tag.onerror = () => reject(new Error("Python could not be downloaded."));
        document.head.appendChild(tag);
      });
    }
    if (!w.loadPyodide) throw new Error("Python failed to initialise.");

    const py = await w.loadPyodide({ indexURL: PYODIDE_URL });
    setState("ready");
    return py;
  })();

  loading.catch(() => { setState("failed"); loading = null; });
  return loading;
}

const ALLOWED_PACKAGES = new Set(["sqlite3"]);
const loadedPackages = new Set<string>();

async function ensurePackages(py: Pyodide, wanted: string[] = []): Promise<void> {
  const missing = wanted.filter((n) => ALLOWED_PACKAGES.has(n) && !loadedPackages.has(n));
  if (!missing.length) return;
  await py.loadPackage(missing);
  for (const n of missing) loadedPackages.add(n);
}

export async function runPython(
  code: string, harness: string, timeoutMs = 5000, runtime: PyRuntime = {},
): Promise<TestOutcome> {
  const expected = pyExpectedChecks(harness);
  let py: Pyodide;
  try {
    py = await loadPython();
  } catch (e) {
    return {
      passed: 0, total: expected, timedOut: false, crashed: true,
      failures: [e instanceof Error ? e.message : "Python is unavailable."],
    };
  }

  try {
    await ensurePackages(py, runtime.packages);
  } catch {
    return {
      passed: 0, total: expected, timedOut: false, crashed: true,
      failures: ["A library this question needs could not be downloaded."],
    };
  }

  const program = runtime.async
    ? buildPyAsyncProgram(code, harness)
    : buildPyProgram(code, harness);

  const started = Date.now();
  try {
    const raw = await Promise.race([
      py.runPythonAsync(program),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("__timeout__")), timeoutMs)),
    ]);
    const out = JSON.parse(raw) as {
      passed: number; total: number; failures: string[]; threw: boolean; stdout: string;
    };
    return {
      passed: out.passed | 0,
      total: Math.max(expected, out.total | 0),
      failures: (out.failures ?? []).slice(0, 5),
      crashed: !!out.threw,
      timedOut: false,
      stdout: out.stdout,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const timedOut = message === "__timeout__" || Date.now() - started >= timeoutMs;
    return {
      passed: 0, total: expected,
      failures: [timedOut
        ? "Ran too long. Check for a loop that never ends."
        : cleanTraceback(message)],
      crashed: true, timedOut,
    };
  }
}

function cleanTraceback(message: string): string {
  const lines = message.split("\n").map((l) => l.trimEnd()).filter(Boolean);
  const last = [...lines].reverse().find((l) => /^[A-Za-z_]*(Error|Exception)\b/.test(l));
  return last ?? lines[lines.length - 1] ?? "Something went wrong running that.";
}
