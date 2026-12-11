import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

release = Path(__file__).with_name("release.txt").read_text().strip()


class Handler(BaseHTTPRequestHandler):
    def send_json(self, status, payload):
        data = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        self.send_json(200 if self.path in ("/", "/healthz") else 404,
                       {"fixture": "cron-rollback-404", "release": release})

    def do_POST(self):
        if self.headers.get("X-Faas-Invocation-Source") != "cron":
            return self.send_json(403, {"error": "scheduler required"})
        available = self.path == "/jobs/v1" or (release == "v2" and self.path == "/jobs/v2")
        self.send_json(200 if available else 404, {
            "fixture": "cron-rollback-404", "release": release, "path": self.path,
        })


ThreadingHTTPServer(("0.0.0.0", int(os.getenv("PORT", "8080"))), Handler).serve_forever()
