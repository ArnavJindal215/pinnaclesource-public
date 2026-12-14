import json
import os
import resource
import signal
import sys
import io

CPU_SECONDS = 10
ADDRESS_SPACE = 512 * 1024 * 1024
FILE_SIZE = 16 * 1024 * 1024


def _cap(what: int, wanted: int) -> None:
    try:
        soft, hard = resource.getrlimit(what)
    except (ValueError, OSError):
        return
    if hard != resource.RLIM_INFINITY:
        wanted = min(wanted, hard)
    if soft != resource.RLIM_INFINITY and soft <= wanted:
        return
    try:
        resource.setrlimit(what, (wanted, hard))
    except (ValueError, OSError):
        pass


def _limit() -> None:
    _cap(resource.RLIMIT_CPU, CPU_SECONDS)
    _cap(resource.RLIMIT_AS, ADDRESS_SPACE)
    _cap(resource.RLIMIT_FSIZE, FILE_SIZE)
    _cap(resource.RLIMIT_NPROC, 0)
    _cap(resource.RLIMIT_CORE, 0)


def main() -> None:
    job = json.load(sys.stdin)
    _limit()

    shared: dict = {}
    exec(compile(job["preamble"], "<harness>", "exec"), shared)
    pn = shared["_pn"]
    helpers = {k: shared[k] for k in ("_eq", "_ok", "_raises", "_prints", "_printed")}

    submission_ns: dict = {"__name__": "__main__"}

    capture = io.StringIO()
    real_stdout = sys.stdout
    sys.stdin = io.StringIO("")
    sys.stdout = capture

    try:
        exec(compile(job["code"], "<your code>", "exec"), submission_ns)
        suite_ns = dict(submission_ns)
        suite_ns.update(helpers)
        suite_ns["_capture"] = capture
        shared["_capture"] = capture
        if job.get("is_async"):
            import asyncio
            import textwrap
            wrapped = "async def _run_tests():\n" + textwrap.indent(job["harness"], "    ")
            exec(compile(wrapped, "<tests>", "exec"), suite_ns)
            asyncio.run(suite_ns["_run_tests"]())
        else:
            exec(compile(job["harness"], "<tests>", "exec"), suite_ns)
    except SyntaxError as e:
        pn["threw"] = True
        pn["failures"].append("SyntaxError on line %s: %s" % (e.lineno, e.msg))
    except MemoryError:
        pn["threw"] = True
        pn["failures"].append("Ran out of memory.")
    except BaseException as e:
        pn["threw"] = True
        if len(pn["failures"]) < 5:
            pn["failures"].append(type(e).__name__ + ": " + str(e))
    finally:
        sys.stdout = real_stdout
        pn["stdout"] = capture.getvalue()[:4000]

    json.dump(pn, sys.stdout)


main()
