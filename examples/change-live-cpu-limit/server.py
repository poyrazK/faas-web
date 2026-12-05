import hashlib
import hmac
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
import time
import uuid

INSTANCE = uuid.uuid4().hex
TOKEN = os.environ.get("MEASURE_TOKEN", "")
if not TOKEN or not TOKEN.isascii() or any(not 33 <= ord(c) <= 126 for c in TOKEN):
    raise SystemExit("Set MEASURE_TOKEN to a nonempty printable ASCII token before starting")
EXPECTED_AUTH = ("Bearer " + TOKEN).encode("ascii")


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        status = 200
        if self.path in ("/", "/ready", "/healthz"):
            data = {"process_marker": INSTANCE}
        elif self.path == "/measure":
            supplied = self.headers.get("Authorization", "").encode("latin-1")
            if not hmac.compare_digest(supplied, EXPECTED_AUTH):
                status, data = 401, {"error": "unauthorized"}
            else:
                cpu_start, wall_start = time.thread_time(), time.monotonic()
                while time.thread_time() - cpu_start < 0.25 and time.monotonic() - wall_start < 4:
                    hashlib.sha256(b"bounded cpu-cap fixture" * 64).digest()
                data = {"process_marker": INSTANCE, "cpu_seconds": time.thread_time() - cpu_start,
                        "wall_seconds": time.monotonic() - wall_start}
        else:
            status, data = 404, {"error": "not_found"}
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)


ThreadingHTTPServer(("0.0.0.0", 8080), Handler).serve_forever()
