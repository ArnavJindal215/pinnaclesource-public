PREAMBLE = r'''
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

'''
