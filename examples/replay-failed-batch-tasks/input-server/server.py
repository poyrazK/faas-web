"""Serve synthetic batch inputs. No mutable HTTP endpoint or real data."""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import os

MODE = Path(__file__).with_name("mode.txt").read_text(encoding="utf-8").strip()
VALUES = {"alpha": 11, "bravo": 22, "charlie": 33}


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        key = self.path.removeprefix("/inputs/")
        if self.path == "/ready":
            status, body = 200, {"mode": MODE}
        elif not self.path.startswith("/inputs/") or key not in VALUES:
            status, body = 404, {"error": "unknown_input"}
        elif key == "bravo" and MODE == "blocked":
            status, body = 503, {"error": "synthetic_input_unavailable"}
        else:
            status, body = 200, {"id": key, "amount": VALUES[key]}
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    if MODE not in {"blocked", "available"}:
        raise ValueError("mode must be blocked or available")
    ThreadingHTTPServer(("0.0.0.0", int(os.getenv("PORT", "8080"))), Handler).serve_forever()
