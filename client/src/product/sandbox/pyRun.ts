import { buildPyProgram, buildPyAsyncProgram, pyExpectedChecks } from "./pyharness";
import type { TestOutcome } from "./pyharness";
import type { PyRuntime } from "./pyharness";

const PYODIDE_VERSION = "0.26.4";
const PYODIDE_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

const WORKER = `
let ready = null;
const boot = (url) => {
  if (!ready) ready = (async () => {
    importScripts(url + "pyodide.js");
    return await loadPyodide({ indexURL: url });
  })();
  return ready;
};
self.onmessage = async (e) => {
  const { id, url, packages, program } = e.data;
  let stage = "load";
  try {
    const py = await boot(url);
    stage = "packages";
    if (packages && packages.length) await py.loadPackage(packages);
    stage = "run";
    const raw = program == null ? null : await py.runPythonAsync(program);
    self.postMessage({ id, ok: true, raw: raw == null ? null : String(raw) });
  } catch (err) {
    self.postMessage({ id, ok: false, stage, error: String((err && err.message) || err) });
  }
};
`;

type Reply = { id: number; ok: boolean; raw?: string | null; stage?: string; error?: string };

let source: string | null = null;
let worker: Worker | null = null;
let loading: Promise<void> | null = null;
let seq = 0;
const waiting = new Map<number, (r: Reply) => void>();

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

function stop(): void {
  worker?.terminate();
  worker = null;
  loading = null;
  for (const [id, done] of waiting) done({ id, ok: false, stage: "stopped", error: "Python was stopped." });
  waiting.clear();
}

function ask(packages: string[], program: string | null): Promise<Reply> {
  if (!worker) {
    if (!source) source = URL.createObjectURL(new Blob([WORKER], { type: "text/javascript" }));
    const w = new Worker(source);
    w.onmessage = (e: MessageEvent<Reply>) => {
      const done = waiting.get(e.data.id);
      if (!done) return;
      waiting.delete(e.data.id);
      done(e.data);
    };
    w.onerror = (e) => { e.preventDefault(); stop(); setState("failed"); };
    worker = w;
  }
  const id = ++seq;
  const target = worker;
  return new Promise((resolve) => {
    waiting.set(id, resolve);
    target.postMessage({ id, url: PYODIDE_URL, packages, program });
  });
}

export function loadPython(): Promise<void> {
  if (loading) return loading;
  setState("loading");
  const next = ask([], null).then((r) => {
    if (!r.ok) throw new Error("Python could not be downloaded.");
    setState("ready");
  });
  loading = next;
  next.catch(() => {
    if (loading !== next) return;
    stop();
    setState("failed");
  });
  return next;
}

const ALLOWED_PACKAGES = new Set(["sqlite3"]);

let queue: Promise<unknown> = Promise.resolve();

export function runPython(
  code: string, harness: string, timeoutMs = 5000, runtime: PyRuntime = {},
): Promise<TestOutcome> {
  const next = queue.then(() => runOnce(code, harness, timeoutMs, runtime));
  queue = next.catch(() => {});
  return next;
}

async function runOnce(
  code: string, harness: string, timeoutMs: number, runtime: PyRuntime,
): Promise<TestOutcome> {
  const expected = pyExpectedChecks(harness);
  try {
    await loadPython();
  } catch (e) {
    return {
      passed: 0, total: expected, timedOut: false, crashed: true,
      failures: [e instanceof Error ? e.message : "Python is unavailable."],
    };
  }

  const packages = (runtime.packages ?? []).filter((n) => ALLOWED_PACKAGES.has(n));
  if (packages.length) {
    const r = await ask(packages, null);
    if (!r.ok) {
      return {
        passed: 0, total: expected, timedOut: false, crashed: true,
        failures: ["A library this question needs could not be downloaded."],
      };
    }
  }

  const program = runtime.async
    ? buildPyAsyncProgram(code, harness)
    : buildPyProgram(code, harness);

  let timer = 0;
  const reply = await Promise.race([
    ask([], program),
    new Promise<null>((resolve) => { timer = window.setTimeout(() => resolve(null), timeoutMs); }),
  ]);
  window.clearTimeout(timer);

  if (reply === null) {
    stop();
    setState("idle");
    void loadPython().catch(() => {});
    return {
      passed: 0, total: expected,
      failures: ["Ran too long. Check for a loop that never ends."],
      crashed: true, timedOut: true,
    };
  }

  if (!reply.ok || typeof reply.raw !== "string") {
    return {
      passed: 0, total: expected,
      failures: [cleanTraceback(reply.error ?? "Something went wrong running that.")],
      crashed: true, timedOut: false,
    };
  }

  try {
    const out = JSON.parse(reply.raw) as {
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
  } catch {
    return {
      passed: 0, total: expected,
      failures: ["Something went wrong running that."],
      crashed: true, timedOut: false,
    };
  }
}

function cleanTraceback(message: string): string {
  const lines = message.split("\n").map((l) => l.trimEnd()).filter(Boolean);
  const last = [...lines].reverse().find((l) => /^[A-Za-z_]*(Error|Exception)\b/.test(l));
  return last ?? lines[lines.length - 1] ?? "Something went wrong running that.";
}
