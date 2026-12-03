import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class Handler(BaseHTTPRequestHandler):
    def send_json(self, status, payload, outcome=None):
        data = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        if outcome:
            self.send_header("X-Gregale-Outcome-Code", outcome)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        self.send_json(200 if self.path in ("/", "/healthz") else 404,
                       {"fixture": "cron-outcome-retry"})

    def do_POST(self):
        outcome = {
            "/imports/upstream-down": "upstream_unavailable",
            "/imports/bad-record": "invalid_record",
        }.get(self.path)
        if not outcome:
            return self.send_json(404, {"error": "unknown fixture path"})
        if self.headers.get("X-Faas-Invocation-Source") != "cron":
            return self.send_json(403, {"error": "scheduler required"})
        self.send_json(200, {"fixture": "cron-outcome-retry", "outcome": outcome}, outcome)


ThreadingHTTPServer(("0.0.0.0", int(os.getenv("PORT", "8080"))), Handler).serve_forever()
