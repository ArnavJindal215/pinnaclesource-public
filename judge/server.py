from __future__ import annotations

import json
import os
import re
import sys
import ssl
import threading
import time
from datetime import datetime, timezone
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import sandbox
from harness_source import PREAMBLE

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
SERVICE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
ANON_KEY = os.environ.get("SUPABASE_ANON_KEY", "")
ALLOWED_ORIGINS = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "").split(",") if o.strip()]
PORT = int(os.environ.get("PORT", "8080"))

MAX_CODE_BYTES = 60_000
MAX_BODY_BYTES = 128_000

RATE_WINDOW = 60.0
RATE_MAX = 20
CONCURRENT_MAX = 2

_rate_lock = threading.Lock()
_recent: dict[str, list[float]] = {}
_running: dict[str, int] = {}


def _claim(user: str) -> str | None:
    now = time.monotonic()
    with _rate_lock:
        hits = [t for t in _recent.get(user, ()) if now - t < RATE_WINDOW]
        if len(hits) >= RATE_MAX:
            _recent[user] = hits
            return "rate"
        if _running.get(user, 0) >= CONCURRENT_MAX:
            _recent[user] = hits
            return "busy"
        hits.append(now)
        _recent[user] = hits
        _running[user] = _running.get(user, 0) + 1
        if len(_recent) > 2000:
            for uid in [u for u, ts in _recent.items()
                        if not ts or now - ts[-1] > RATE_WINDOW]:
                _recent.pop(uid, None)
    return None


def _release(user: str) -> None:
    with _rate_lock:
        left = _running.get(user, 1) - 1
        if left > 0:
            _running[user] = left
        else:
            _running.pop(user, None)

_TLS = ssl.create_default_context(cafile=os.environ.get("SSL_CERT_FILE") or None)
if not _TLS.get_ca_certs():
    for candidate in ("/etc/ssl/cert.pem", "/etc/ssl/certs/ca-certificates.crt"):
        if os.path.exists(candidate):
            _TLS.load_verify_locations(candidate)
            break
if not _TLS.get_ca_certs():
    sys.exit("No CA certificates found. Set SSL_CERT_FILE to a bundle.")

if not (SUPABASE_URL and SERVICE_KEY and ANON_KEY):
    sys.exit("SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_ANON_KEY are required.")


def _call(path: str, *, token: str, method: str = "GET", body: dict | None = None) -> object:
    payload = json.dumps(body).encode() if body is not None else None
    request = urllib.request.Request(
        SUPABASE_URL + path, data=payload, method=method,
        headers={"apikey": SERVICE_KEY, "Authorization": "Bearer " + token,
                 "Content-Type": "application/json"})
    with urllib.request.urlopen(request, timeout=10, context=_TLS) as response:
        raw = response.read().decode()
    return json.loads(raw) if raw else None


def _user_id(bearer: str) -> str | None:
    request = urllib.request.Request(
        SUPABASE_URL + "/auth/v1/user",
        headers={"apikey": ANON_KEY, "Authorization": "Bearer " + bearer})
    try:
        with urllib.request.urlopen(request, timeout=10, context=_TLS) as response:
            return json.loads(response.read().decode()).get("id")
    except (urllib.error.URLError, ValueError):
        return None


def _expected_checks(harness: str) -> int:
    return len(re.findall(r"\b_(?:eq|ok|raises|prints)\s*\(", harness))


class Judge(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "pinnacle-judge"

    def log_message(self, fmt: str, *args) -> None:
        pass

    def _origin(self) -> str | None:
        origin = self.headers.get("Origin")
        if origin and (not ALLOWED_ORIGINS or origin in ALLOWED_ORIGINS):
            return origin
        return ALLOWED_ORIGINS[0] if ALLOWED_ORIGINS else None

    def _send(self, body: dict, status: int = 200, headers: dict[str, str] | None = None) -> None:
        payload = json.dumps(body).encode()
        self.send_response(status)
        origin = self._origin()
        if origin:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
        for key, value in (headers or {}).items():
            self.send_header(key, value)
        if self.command == "POST" and not getattr(self, "_drained", False):
            self.send_header("Connection", "close")
            self.close_connection = True
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        origin = self._origin()
        if origin:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Headers", "authorization, content-type, apikey")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Max-Age", "86400")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self) -> None:
        if self.path == "/health":
            self._send({"ok": True})
        else:
            self._send({"error": "Not found"}, 404)

    def do_POST(self) -> None:
        try:
            self._post()
        finally:
            held = getattr(self, "_slot", None)
            if held:
                self._slot = None
                _release(held)

    def _post(self) -> None:
        received_at = datetime.now(timezone.utc).isoformat()
        self._drained = False
        if self.path.rstrip("/") not in ("", "/grade"):
            return self._send({"error": "Not found"}, 404)

        auth = self.headers.get("Authorization", "")
        if not auth.startswith("Bearer "):
            return self._send({"error": "Not authenticated"}, 401)

        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            return self._send({"error": "Bad request"}, 400)
        if length < 0 or length > MAX_BODY_BYTES:
            return self._send({"error": "That submission is too large."}, 413)
        raw = self.rfile.read(length) if length else b""
        self._drained = True
        try:
            body = json.loads(raw or b"{}")
        except ValueError:
            return self._send({"error": "Bad request"}, 400)
        if not isinstance(body, dict):
            return self._send({"error": "Bad request"}, 400)

        session_id = body.get("sessionId")
        question_id = body.get("questionId")
        code = body.get("code")
        if not session_id or not question_id or not isinstance(code, str):
            return self._send({"error": "sessionId, questionId and code are required"}, 400)
        if len(code) > MAX_CODE_BYTES:
            return self._send({"error": "That submission is too large."}, 413)

        user_id = _user_id(auth[len("Bearer "):])
        if not user_id:
            return self._send({"error": "Not authenticated"}, 401)

        refused = _claim(user_id)
        if refused is None:
            self._slot = user_id
        if refused == "rate":
            return self._send({"error": "That is a lot of submissions in a minute. "
                                        "Give it a moment and try again."}, 429,
                              {"Retry-After": str(int(RATE_WINDOW))})
        if refused == "busy":
            return self._send({"error": "A submission of yours is still being graded."}, 429)

        try:
            questions = _call(
                "/rest/v1/questions?id=eq.%s&select=id,question_type,expected_response,is_published"
                % question_id, token=SERVICE_KEY)
            question = (questions or [None])[0]
            if not question or not question.get("is_published"):
                return self._send({"error": "Question not found"}, 404)
            if question.get("question_type") != "code_response":
                return self._send({"error": "That question is not graded by running code"}, 400)

            tests = _call(
                "/rest/v1/question_tests?question_id=eq.%s&kind=eq.hidden&select=harness&limit=1"
                % question_id, token=SERVICE_KEY)
            harness = (tests or [{}])[0].get("harness") if tests else None
            if not harness:
                return self._send({"error": "This question has no test suite yet"}, 409)
        except urllib.error.URLError as e:
            return self._send({"error": "The judge could not reach the database: %s" % e}, 502)

        expected_response = question.get("expected_response") or {}
        runtime = expected_response.get("runtime") or {}
        wall = min(float(expected_response.get("timeoutMs", 5000)) / 1000 * 3, 20.0)

        outcome = sandbox.run(
            PREAMBLE, code, harness,
            is_async=bool(runtime.get("async")),
            expected=_expected_checks(harness),
            wall_seconds=max(wall, 5.0),
        )

        try:
            recorded = _call("/rest/v1/rpc/record_code_answer", token=SERVICE_KEY, method="POST",
                             body={
                                 "p_session_id": session_id,
                                 "p_question_id": question_id,
                                 "p_user": user_id,
                                 "p_code": code,
                                 "p_passed": outcome.passed,
                                 "p_total": outcome.total,
                                 "p_detail": {"timedOut": outcome.timed_out,
                                              "received_at": received_at,
                                              "crashed": outcome.crashed,
                                              "language": "python"},
                             })
        except urllib.error.HTTPError as e:
            detail = e.read().decode()[:300]
            try:
                message = json.loads(detail).get("message", detail)
            except ValueError:
                message = detail
            return self._send({"error": message}, 400)
        except urllib.error.URLError as e:
            return self._send({"error": "The verdict could not be recorded: %s" % e}, 502)

        recorded = recorded or {}
        return self._send({
            "correct": bool(recorded.get("correct")),
            "passed": outcome.passed,
            "total": outcome.total,
            "timedOut": outcome.timed_out,
            "crashed": outcome.crashed,
            "failures": outcome.failures,
            "stdout": outcome.stdout,
            "attempts": recorded.get("attempts"),
            "first_correct": recorded.get("first_correct"),
            "review": recorded.get("review"),
            "lives": recorded.get("lives"),
            "mechanic": recorded.get("mechanic"),
        })


if __name__ == "__main__":
    print("judge listening on %d" % PORT, flush=True)
    ThreadingHTTPServer(("0.0.0.0", PORT), Judge).serve_forever()
