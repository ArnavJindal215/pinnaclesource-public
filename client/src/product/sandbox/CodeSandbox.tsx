import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Editor, { OnMount } from "@monaco-editor/react";
import { Button, Icons } from "../ui";
import { runPython, onPythonLoad, LoadState } from "./pyRun";
import type { PyRuntime, TestOutcome } from "./pyharness";
import { CodeVerdict } from "../types";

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
}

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
}) => {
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
  }, [local, verdict, untouched]);

  const failures = verdict?.failures ?? (untouched ? [] : local?.failures ?? []);

  return (
    <div className="pn-ide" data-alert={alert || undefined}>
      {spec && (
        <div className="pn-ide-spec">
          <p className="pn-mono pn-ide-spec-key">{specLabel ?? "What to build"}</p>
          <pre>{spec}</pre>
        </div>
      )}

      <div className="pn-ide-editor" style={{ height }}>
        <Editor
          height="100%"
          defaultLanguage={language}
          theme="vs-dark"
          value={code}
          onChange={(v) => onChange(v ?? "")}
          onMount={onMount}
          options={{ ...EDITOR_OPTIONS, readOnly: !!disabled }}
        />
      </div>

      {entryMissing && !disabled && (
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
            : exampleTest ? "⌘↵ to run" : "No example tests here. Submit to check it."}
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
                  <p className="pn-mono pn-ide-kind">
                    {verdict ? "Submitted · every case" : "Practice run · not marked"}
                  </p>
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

              {verdict && !verdict.correct && (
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
