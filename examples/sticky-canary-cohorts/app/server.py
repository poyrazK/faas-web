"""Two versions of the same synthetic API, with no stored data."""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import os

VERSION = Path(__file__).with_name("version.txt").read_text(encoding="utf-8").strip()


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        known = self.path in {"/", "/healthz", "/ready", "/checkout"}
        body = {"revision": VERSION} if known else {"error": "not_found"}
        data = json.dumps(body).encode()
        self.send_response(200 if known else 404)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    if VERSION not in {"v1", "v2"}:
        raise ValueError("Expected v1 or v2")
    ThreadingHTTPServer(("0.0.0.0", int(os.getenv("PORT", "8080"))), Handler).serve_forever()
