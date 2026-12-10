from __future__ import annotations

import json
import os
import signal
import subprocess
import sys
import tempfile
from dataclasses import dataclass, field

CHILD = os.path.join(os.path.dirname(os.path.abspath(__file__)), "child.py")


@dataclass
class Outcome:
    passed: int = 0
    total: int = 0
    failures: list[str] = field(default_factory=list)
    crashed: bool = False
    timed_out: bool = False
    stdout: str = ""


def run(preamble: str, code: str, harness: str, *,
        is_async: bool = False, expected: int = 0, wall_seconds: float = 15.0) -> Outcome:
    job = json.dumps({
        "preamble": preamble, "code": code, "harness": harness, "is_async": is_async,
    })

    with tempfile.TemporaryDirectory(prefix="pinnacle-") as workdir:
        try:
            child = subprocess.Popen(
                [sys.executable, "-I", "-S", CHILD],
                stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                cwd=workdir,
                env={"PATH": "/usr/bin:/bin", "HOME": workdir,
                     "TMPDIR": workdir, "PYTHONHASHSEED": "0"},
                start_new_session=True,
                text=True,
            )
        except OSError as e:
            return Outcome(total=expected, crashed=True,
                           failures=["The judge could not start: %s" % e])

        try:
            out, err = child.communicate(job, timeout=wall_seconds)
        except subprocess.TimeoutExpired:
            _kill_group(child)
            child.communicate()
            return Outcome(
                total=expected, crashed=True, timed_out=True,
                failures=["Ran too long. Check for a loop that never ends."])

    if child.returncode != 0 or not out.strip():
        killed_for_time = child.returncode in (-signal.SIGXCPU, -signal.SIGKILL)
        return Outcome(total=expected, crashed=True, timed_out=killed_for_time,
                       failures=[_signal_reason(child.returncode, err)])

    try:
        report = json.loads(out)
    except ValueError:
        return Outcome(total=expected, crashed=True,
                       failures=["The judge could not read the result."])

    counted = int(report.get("total", 0))
    return Outcome(
        passed=int(report.get("passed", 0)),
        total=counted if counted > 0 else expected,
        failures=[str(f) for f in report.get("failures", [])][:5],
        crashed=bool(report.get("threw")),
        stdout=str(report.get("stdout", ""))[:2000],
    )


def _kill_group(child: subprocess.Popen) -> None:
    try:
        os.killpg(os.getpgid(child.pid), signal.SIGKILL)
    except (ProcessLookupError, PermissionError):
        child.kill()


def _signal_reason(returncode: int, stderr: str) -> str:
    if returncode == -signal.SIGXCPU or returncode == -signal.SIGKILL:
        return "Ran too long. Check for a loop that never ends."
    if returncode == -signal.SIGSEGV:
        return "Crashed. This usually means recursion with no base case."
    tail = (stderr or "").strip().splitlines()
    for line in reversed(tail):
        if line and line[0].isalpha() and ("Error" in line or "Exception" in line):
            return line.strip()
    return "Something went wrong running that."
