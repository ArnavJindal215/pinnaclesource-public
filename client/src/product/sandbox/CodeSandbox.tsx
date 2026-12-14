import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Editor, { BeforeMount, OnMount, loader } from "@monaco-editor/react";
import { Button, Icons } from "../ui";
import { runPython, onPythonLoad, LoadState } from "./pyRun";
import type { PyRuntime, TestOutcome } from "./pyharness";
import { CodeVerdict } from "../types";

loader.config({ paths: { vs: "https://cdn.jsdelivr.net/npm/monaco-editor@0.58.0/min/vs" } });

const RUN_KEYS = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent) ? "⌘↵" : "Ctrl+Enter";

export interface CodeSandboxProps {
  starter: string;
  exampleTest?: string | null;
  spec?: string;
  specLabel?: string;
  language?: string;
  runtime?: PyRuntime;
  timeoutMs?: number;
  value: string;
  onChange: (code: string) => void;
  onSubmit?: (code: string) => Promise<CodeVerdict>;
  disabled?: boolean;
  verdict?: CodeVerdict | null;
  height?: number;
  onRun?: (outcome: TestOutcome) => void;
  alert?: boolean;
  showVerdict?: boolean;
  markLine?: number | null;
  skin?: "night";
  accent?: string;
  submitLabel?: string;
}

const hex8 = (c: string, a: number) => `${c.replace("#", "").slice(0, 6).toUpperCase()}${Math.round(a * 255).toString(16).padStart(2, "0").toUpperCase()}`;
const nightTheme = (accent: string) => ({
  base: "vs-dark" as const,
  inherit: false,
  rules: [
    { token: "", foreground: "E6E4DF" },
    { token: "keyword", foreground: "F2F1EE" },
    { token: "keyword.python", foreground: "F2F1EE" },
    { token: "string", foreground: "D3A587" },
    { token: "string.escape", foreground: "E0B89C" },
    { token: "number", foreground: "A7BE9F" },
    { token: "comment", foreground: "6E6C69", fontStyle: "italic" },
    { token: "identifier", foreground: "E6E4DF" },
    { token: "type", foreground: "C9B27F" },
    { token: "tag", foreground: "C9B27F" },
    { token: "delimiter", foreground: "9C9994" },
    { token: "delimiter.bracket", foreground: "B8B5AF" },
    { token: "operator", foreground: "B8B5AF" },
    { token: "predefined", foreground: "A9B9CF" },
    { token: "function", foreground: "A9B9CF" },
  ],
  colors: {
    "editor.background": "#00000000",
    "editor.foreground": "#E6E4DF",
    "editorGutter.background": "#00000000",
    "editor.lineHighlightBackground": "#FFFFFF07",
    "editor.lineHighlightBorder": "#00000000",
    "editorLineNumber.foreground": "#F2F1EE33",
    "editorLineNumber.activeForeground": "#F2F1EE99",
    "editorCursor.foreground": `#${hex8(accent, 1)}`,
    "editor.selectionBackground": `#${hex8(accent, 0.28)}`,
    "editor.inactiveSelectionBackground": `#${hex8(accent, 0.14)}`,
    "editor.selectionHighlightBackground": "#FFFFFF10",
    "editor.wordHighlightBackground": "#FFFFFF0C",
    "editorIndentGuide.background": "#FFFFFF0A",
    "editorIndentGuide.activeBackground": "#FFFFFF1F",
    "editorBracketHighlight.foreground1": "#B8B5AF",
    "editorBracketHighlight.foreground2": "#B8B5AF",
    "editorBracketHighlight.foreground3": "#B8B5AF",
    "editorBracketHighlight.foreground4": "#B8B5AF",
    "editorBracketHighlight.foreground5": "#B8B5AF",
    "editorBracketHighlight.foreground6": "#B8B5AF",
    "editorBracketHighlight.unexpectedBracket.foreground": "#FF9A90",
    "editorBracketMatch.background": "#FFFFFF10",
    "editorBracketMatch.border": "#FFFFFF30",
    "editorWhitespace.foreground": "#FFFFFF14",
    "editorWidget.background": "#141313",
    "editorWidget.border": "#FFFFFF14",
    "editorSuggestWidget.background": "#141313",
    "editorSuggestWidget.border": "#FFFFFF14",
    "editorSuggestWidget.selectedBackground": "#FFFFFF12",
    "scrollbarSlider.background": "#FFFFFF12",
    "scrollbarSlider.hoverBackground": "#FFFFFF20",
    "scrollbarSlider.activeBackground": "#FFFFFF2A",
    "scrollbar.shadow": "#00000000",
    "editorOverviewRuler.border": "#00000000",
  },
});
const NIGHT_OPTIONS = {
  fontSize: 14,
  lineHeight: 24,
  padding: { top: 20, bottom: 20 },
  lineNumbersMinChars: 3,
  lineDecorationsWidth: 14,
  renderLineHighlight: "line" as const,
  guides: { indentation: true },
  overviewRulerLanes: 0,
  hideCursorInOverviewRuler: true,
  bracketPairColorization: { enabled: false },
  fontLigatures: false,
  scrollbar: { verticalScrollbarSize: 6, horizontalScrollbarSize: 6, useShadows: false },
};

const EDITOR_OPTIONS = {
  minimap: { enabled: false },
  fontSize: 13,
  lineNumbers: "on" as const,
  scrollBeyondLastLine: false,
  padding: { top: 14, bottom: 14 },
  fontFamily: "'JetBrains Mono', ui-monospace, monospace",
  renderLineHighlight: "line" as const,
  tabSize: 2,
  automaticLayout: true,
  smoothScrolling: true,
  cursorBlinking: "smooth" as const,
  bracketPairColorization: { enabled: true },
  scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
};

export const CodeSandbox: React.FC<CodeSandboxProps> = ({
  starter, exampleTest, spec, specLabel, language = "python", runtime = {}, timeoutMs = 4000,
  value, onChange, onSubmit, disabled, verdict, height = 380, onRun, alert, showVerdict = true, markLine,
  skin, accent = "#E2703F", submitLabel = "Submit",
}) => {
  const night = skin === "night";
  const themeName = night ? `pn-night-${accent.replace("#", "").toLowerCase()}` : "vs-dark";
  const beforeMount: BeforeMount = (monaco) => {
    if (night) monaco.editor.defineTheme(themeName, nightTheme(accent));
  };
  const [local, setLocal] = useState<TestOutcome | null>(null);
  const [python, setPython] = useState<LoadState>("idle");
  useEffect(() => onPythonLoad(setPython), []);
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const code = value || starter;
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const run = useCallback(async () => {
    if (!exampleTest) return;
    setRunning(true); setSubmitError(null);
    try {
      const outcome = await runPython(code, exampleTest, timeoutMs, runtime);
      if (alive.current) setLocal(outcome);
      onRun?.(outcome);
    } finally { if (alive.current) setRunning(false); }
  }, [code, exampleTest, timeoutMs, runtime, onRun]);

  const editorRef = useRef<Parameters<OnMount>[0] | null>(null);
  const monacoRef = useRef<Parameters<OnMount>[1] | null>(null);
  const marks = useRef<string[]>([]);
  const onMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => { void run(); });
  };

  useEffect(() => {
    const ed = editorRef.current;
    const mo = monacoRef.current;
    if (!ed || !mo) return;
    marks.current = ed.deltaDecorations(marks.current, markLine ? [{
      range: new mo.Range(markLine, 1, markLine, 1),
      options: { isWholeLine: true, className: "pn-ide-sabotaged", glyphMarginClassName: "pn-ide-sabotaged-glyph" },
    }] : []);
    if (markLine) ed.revealLineInCenter(markLine);
  }, [markLine, code]);

  const submit = async () => {
    if (!onSubmit) return;
    setSubmitting(true); setSubmitError(null);
    try { await onSubmit(code); }
    catch (e) { setSubmitError(e instanceof Error ? e.message : "We couldn't check your code. Try again."); }
    finally { if (alive.current) setSubmitting(false); }
  };

  const untouched = useMemo(
    () => code.trim() === starter.trim(), [code, starter]);

  const [justReset, setJustReset] = useState(false);
  const reset = useCallback(() => {
    onChange(starter);
    setLocal(null);
    setSubmitError(null);
    setJustReset(true);
    window.setTimeout(() => setJustReset(false), 2200);
  }, [starter, onChange]);

  const entry = useMemo(() => {
    const m = starter.match(/^\s*def\s+([A-Za-z_]\w*)/m);
    return m ? m[1] : null;
  }, [starter]);
  const entryMissing = useMemo(
    () => !!entry && !new RegExp(`\\bdef\\s+${entry}\\b`).test(code),
    [entry, code]);

  const status = useMemo(() => {
    if (night) {
      if (verdict) {
        return verdict.correct ? { tone: "good" as const, text: `All ${verdict.total} pass` }
          : { tone: "bad" as const, text: verdict.timedOut ? "Timed out" : verdict.crashed ? "It crashed" : `${verdict.passed} of ${verdict.total} pass` };
      }
      if (!local) return null;
      if (untouched) return { tone: "info" as const, text: "Write some code first" };
      return local.passed >= local.total && local.total > 0
        ? { tone: "good" as const, text: `All ${local.total} examples pass` }
        : { tone: "bad" as const, text: local.timedOut ? "Timed out" : `${local.passed} of ${local.total} examples pass` };
    }
    if (verdict) {
      return verdict.correct
        ? { tone: "good" as const, text: `Correct. All ${verdict.total} cases pass.` }
        : { tone: "bad" as const,
            text: verdict.timedOut ? "Timed out. Check for a loop that never ends."
                : verdict.crashed ? "Your code crashed before the tests finished."
                : `${verdict.passed} of ${verdict.total} cases pass.` };
    }
    if (!local) return null;
    if (untouched) {
      return { tone: "info" as const,
               text: "Write some code first." };
    }
    return local.passed >= local.total && local.total > 0
      ? { tone: "good" as const, text: `All ${local.total} examples pass. Submit to check every case.` }
      : { tone: "bad" as const,
          text: local.timedOut ? "Timed out. Check for a loop that never ends."
              : `${local.passed} of ${local.total} examples pass so far.` };
  }, [local, verdict, untouched, night]);
  const tally = verdict ? { passed: verdict.passed, total: verdict.total } : local && !untouched ? { passed: local.passed, total: local.total } : null;

  const failures = verdict?.failures ?? (untouched ? [] : local?.failures ?? []);

  return (
    <div className="pn-ide" data-alert={alert || undefined} data-skin={skin}>
      {spec && (
        <div className="pn-ide-spec">
          {!night && <p className="pn-mono pn-ide-spec-key">{specLabel ?? "What to build"}</p>}
          <pre>{spec}</pre>
        </div>
      )}

      <div className="pn-ide-editor" style={{ height }}>
        <Editor
          height="100%"
          defaultLanguage={language}
          theme={themeName}
          value={code}
          onChange={(v) => onChange(v ?? "")}
          beforeMount={beforeMount}
          onMount={onMount}
          options={{ ...EDITOR_OPTIONS, ...(night ? NIGHT_OPTIONS : {}), readOnly: !!disabled }}
        />
      </div>

      {entryMissing && !disabled && night && (
        <div className="pn-ide-missing">
          <span><code>def {entry}</code> is gone.</span>
          <button type="button" className="pn-ide-restore" onClick={reset}>Put it back</button>
        </div>
      )}
      {entryMissing && !disabled && !night && (
        <div className="pn-ide-missing">
          <Icons.Alert width={14} height={14} />
          <span>
            <code>def {entry}</code> is gone. The tests look for that name, so all of them will fail until it
            is back.
          </span>
          <button type="button" className="pn-ide-restore" onClick={reset}>
            Put the starter back
          </button>
        </div>
      )}

      {night ? (
        <div className="pn-ide-bar">
          {exampleTest && (
            <button type="button" className="pn-ide-run" disabled={disabled || running} onClick={() => void run()} aria-busy={running || undefined}>
              <Icons.Play width={11} height={11} /><span>{running ? "Running" : "Run"}</span><kbd>{RUN_KEYS}</kbd>
            </button>
          )}
          {language === "python" && python === "loading" && <span className="pn-ide-hint">Loading Python</span>}
          <button type="button" className="pn-ide-reset" onClick={reset} disabled={disabled || untouched}>
            {justReset ? "Restored" : "Reset"}
          </button>
          <span className="pn-grow" />
          {onSubmit && (
            <button type="button" className="pn-ide-go" disabled={disabled || submitting} onClick={() => void submit()} aria-busy={submitting || undefined}>
              <span>{submitting ? "Checking" : submitLabel}</span><Icons.ArrowRight width={14} height={14} />
            </button>
          )}
        </div>
      ) : (
      <div className="pn-ide-bar">
        <Button variant="secondary" size="sm" busy={running}
                disabled={!exampleTest || disabled}
                onClick={() => void run()}>
          <Icons.Play width={12} height={12} />Run tests
        </Button>
        <span className="pn-mono pn-ide-hint">
          {language === "python" && python === "loading"
            ? "Loading Python…"
            : language === "python" && python === "failed"
            ? "Python could not be downloaded. Submitting still works."
            : exampleTest ? `${RUN_KEYS} to run` : "No example tests here. Submit to check it."}
        </span>
        <button type="button" className="pn-ide-reset"
                onClick={reset} disabled={disabled || untouched}
                title="Replace the editor with the original starter code">
          {justReset ? "Starter restored" : "Reset"}
        </button>
        <span className="pn-grow" />
        {onSubmit && (
          <Button variant="primary" size="sm" busy={submitting} disabled={disabled}
                  onClick={() => void submit()}>
            Submit<Icons.ArrowRight />
          </Button>
        )}
      </div>
      )}

      <AnimatePresence initial={false}>
        {(status || submitError) && !(verdict && !showVerdict && !submitError) && (
          <motion.div className="pn-ide-out"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}>
            <div className="pn-ide-out-in">
              {submitError ? (
                <p className="pn-ide-status" data-tone="bad">{submitError}</p>
              ) : status && (
                <>
                  {!night && (
                    <p className="pn-mono pn-ide-kind">
                      {verdict ? "Submitted · every case" : "Practice run · not marked"}
                    </p>
                  )}
                  {night && tally && tally.total > 0 && tally.total <= 24 && (
                    <span className="pn-ide-tally" aria-hidden="true">
                      {Array.from({ length: tally.total }, (_, i) => <i key={i} data-on={i < tally.passed || undefined} style={{ ["--i" as string]: i } as React.CSSProperties} />)}
                    </span>
                  )}
                  <p className="pn-ide-status" data-tone={status.tone}>
                    {status.tone === "good"
                      ? <Icons.Check width={13} height={13} />
                      : status.tone === "info"
                      ? <Icons.Flag width={13} height={13} />
                      : <Icons.Alert width={13} height={13} />}
                    {status.text}
                  </p>
                </>
              )}

              {failures.length > 0 && (
                <ul className="pn-ide-fails">
                  {failures.map((f, i) => <li key={i}><code>{f}</code></li>)}
                </ul>
              )}

              {verdict && !verdict.correct && !night && (
                <p className="pn-faint pn-ide-note">
                  Submit tries more cases than these examples. Look for an input your code doesn't handle yet.
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CodeSandbox;
