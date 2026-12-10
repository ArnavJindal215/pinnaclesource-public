export const PY_PREAMBLE = String.raw`
import sys, io, json, math

_pn = {"passed": 0, "total": 0, "failures": [], "threw": False, "stdout": ""}

def _show(v):
    try:
        if isinstance(v, str):
            return repr(v)
        return repr(v)
    except Exception:
        return "<unrepresentable>"

def _same(a, b):
    if isinstance(a, float) or isinstance(b, float):
        try:
            if math.isnan(a) and math.isnan(b):
                return True
            return abs(a - b) < 1e-9
        except TypeError:
            return False
    return a == b

def _eq(actual, expected, label=""):
    _pn["total"] += 1
    if _same(actual, expected):
        _pn["passed"] += 1
        return
    if len(_pn["failures"]) < 5:
        head = (label + ": ") if label else ""
        _pn["failures"].append(
            head + "expected " + _show(expected) + ", got " + _show(actual))

def _ok(cond, label=""):
    _pn["total"] += 1
    if cond:
        _pn["passed"] += 1
    elif len(_pn["failures"]) < 5:
        _pn["failures"].append((label or "check") + " was not true")

def _raises(fn, exc, label=""):
    _pn["total"] += 1
    try:
        fn()
    except exc:
        _pn["passed"] += 1
        return
    except Exception as e:
        if len(_pn["failures"]) < 5:
            _pn["failures"].append((label or "call") + " raised " + type(e).__name__
                                   + ", expected " + exc.__name__)
        return
    if len(_pn["failures"]) < 5:
        _pn["failures"].append((label or "call") + " did not raise " + exc.__name__)

def _prints(fn, expected, label=""):
    _pn["total"] += 1
    buf = io.StringIO()
    old = sys.stdout
    sys.stdout = buf
    try:
        fn()
    finally:
        sys.stdout = old
    got = buf.getvalue()
    if got == expected:
        _pn["passed"] += 1
    elif len(_pn["failures"]) < 5:
        _pn["failures"].append((label or "output") + ": expected "
                               + _show(expected) + ", got " + _show(got))

def _printed(expected, label=""):
    _pn["total"] += 1
    got = _capture.getvalue()
    if got == expected:
        _pn["passed"] += 1
    elif len(_pn["failures"]) < 5:
        _pn["failures"].append((label or "output") + ": expected "
                               + _show(expected) + ", got " + _show(got))

`;

export function buildPyProgram(code: string, harness: string): string {
  const submission = JSON.stringify(String(code));
  const suite = JSON.stringify(String(harness));

  return `${PY_PREAMBLE}
import sys as _sys, io as _io

_sys.stdin = _io.StringIO("")
_capture = _io.StringIO()
_real_stdout = _sys.stdout

_submission = json.loads(${JSON.stringify(submission)})
_suite = json.loads(${JSON.stringify(suite)})

_helpers = {"_eq": _eq, "_ok": _ok, "_raises": _raises, "_prints": _prints,
            "_printed": _printed, "_capture": _capture}
_ns = {"__name__": "__main__"}

_sys.stdout = _capture
try:
    exec(compile(_submission, "<your code>", "exec"), _ns)
    _suite_ns = dict(_ns)
    _suite_ns.update(_helpers)
    exec(compile(_suite, "<tests>", "exec"), _suite_ns)
except SyntaxError as _e:
    _pn["threw"] = True
    _pn["failures"].append(
        "SyntaxError on line " + str(_e.lineno) + ": " + str(_e.msg))
except Exception as _e:
    _pn["threw"] = True
    if len(_pn["failures"]) < 5:
        _pn["failures"].append(type(_e).__name__ + ": " + str(_e))
finally:
    _sys.stdout = _real_stdout
    _pn["stdout"] = _capture.getvalue()[:4000]

json.dumps(_pn)
`;
}

export function buildPyAsyncProgram(code: string, harness: string): string {
  const submission = JSON.stringify(String(code));
  const suite = JSON.stringify(String(harness));

  return `${PY_PREAMBLE}
import sys as _sys, io as _io, textwrap as _tw

_sys.stdin = _io.StringIO("")
_capture = _io.StringIO()
_real_stdout = _sys.stdout

_helpers = {"_eq": _eq, "_ok": _ok, "_raises": _raises, "_prints": _prints,
            "_printed": _printed, "_capture": _capture}
_ns = {"__name__": "__main__"}

_sys.stdout = _capture
try:
    exec(compile(json.loads(${JSON.stringify(submission)}), "<your code>", "exec"), _ns)
    _suite_ns = dict(_ns)
    _suite_ns.update(_helpers)
    _wrapped = "async def _run_tests():\\n" + _tw.indent(
        json.loads(${JSON.stringify(suite)}), "    ")
    exec(compile(_wrapped, "<tests>", "exec"), _suite_ns)
except SyntaxError as _e:
    _pn["threw"] = True
    _pn["failures"].append(
        "SyntaxError on line " + str(_e.lineno) + ": " + str(_e.msg))
except BaseException as _e:
    _pn["threw"] = True
    _pn["failures"].append(type(_e).__name__ + ": " + str(_e))
finally:
    _sys.stdout = _real_stdout

if not _pn["threw"]:
    _sys.stdout = _capture
    try:
        await _suite_ns["_run_tests"]()
    except BaseException as _e:
        _pn["threw"] = True
        _pn["failures"].append(type(_e).__name__ + ": " + str(_e))
    finally:
        _sys.stdout = _real_stdout

_pn["stdout"] = _capture.getvalue()[:4000]
json.dumps(_pn)
`;
}

export interface PyRuntime {
  packages?: string[];
  async?: boolean;
}

export interface TestOutcome {
  passed: number;
  total: number;
  failures: string[];
  timedOut: boolean;
  crashed: boolean;
  stdout?: string;
}

export function pyExpectedChecks(harness: string): number {
  return (String(harness).match(/\b_(eq|ok|raises|prints)\s*\(/g) ?? []).length;
}
