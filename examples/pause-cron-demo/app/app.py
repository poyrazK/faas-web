"""Synthetic cron handler. No real writes, dependencies, or input-driven delays."""
import json
import os
import re
import time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

FIXTURE = "pause-cron-demo"
DURATION_SECONDS = 22
RUN_ID = re.compile(r"[a-f0-9]{32}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}")


def now():
    return datetime.now(timezone.utc).isoformat()


class Handler(BaseHTTPRequestHandler):
    def send_json(self, status, body):
        data = json.dumps(body, separators=(",", ":")).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path == "/healthz":
            self.send_json(200, {"fixture": FIXTURE, "ready": True})
        else:
            self.send_json(404, {"error": "not_found"})

    def do_POST(self):
        if self.path != "/reconcile":
            self.send_json(404, {"error": "not_found"})
            return
        run_id = self.headers.get("X-Faas-Invocation-Id", "")
        if self.headers.get("X-Faas-Invocation-Source") != "cron" or not RUN_ID.fullmatch(run_id):
            self.send_json(403, {"error": "cron_only"})
            return
        started_at = now()
        print(f"pause-cron-start id={run_id}", flush=True)
        time.sleep(DURATION_SECONDS)
        self.send_json(200, {
            "fixture": FIXTURE,
            "invocation_id": run_id,
            "started_at": started_at,
            "finished_at": now(),
        })


if __name__ == "__main__":
    with ThreadingHTTPServer(("0.0.0.0", int(os.getenv("PORT", "8080"))), Handler) as server:
        server.serve_forever()
