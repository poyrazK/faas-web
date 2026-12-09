"""Verify a live CPU cap change on a disposable Gregale app."""

import json
import os
from pathlib import Path
import re
import secrets
import shutil
import signal
import statistics
import subprocess
import sys
import tempfile
import time
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, Request, build_opener

API = "https://api.gregale.dev"
APP = re.compile(r"demo-livecpu-[0-9a-f]{14}")
ROOT = Path(__file__).resolve().parent


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def request(url, method="GET", data=None, bearer=None):
    headers = {"Content-Type": "application/json"}
    if bearer:
        headers["Authorization"] = "Bearer " + bearer
    req = Request(url, data=json.dumps(data).encode() if data is not None else None,
                  headers=headers, method=method)
    try:
        response = build_opener(NoRedirect()).open(req, timeout=25)
    except HTTPError as error:
        response = error
    with response:
        content = response.read(1_000_001)
        require(len(content) <= 1_000_000, "Response too large")
        return response.code, (json.loads(content) if content else {}) if response.code < 300 else {}


def save(directory, name, value):
    path = directory / f"{name}.json"
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(value, indent=2) + "\n", encoding="utf-8")
    temporary.replace(path)


class Drill:
    def __init__(self, receipts):
        self.receipts = receipts
        self.token = os.environ.get("FAAS_TOKEN")
        require(self.token, "Set FAAS_TOKEN to an account-level disposable workspace token")

    def api(self, path, method="GET", data=None, expected=(200,)):
        code, row = request(API + path, method, data, self.token)
        require(code in expected, f"{method} {path}: HTTP {code}")
        return code, row

    def account(self):
        _, row = self.api("/v1/account")
        require(row.get("id") and not any(row.get(k) for k in
                ("key_app", "key_org", "key_projects")),
                "Use an account-level token for the disposable workspace")
        return row["id"]

    def owned(self, receipt):
        require(APP.fullmatch(receipt["slug"]) and receipt["id"],
                "Invalid disposable app receipt")
        require(self.account() == receipt["account_id"], "Token workspace does not match receipt")
        path = "/v1/apps/" + receipt["slug"]
        code, row = self.api(path, expected=(200, 404))
        if code == 200:
            require(row.get("id") == receipt["id"] and row.get("slug") == receipt["slug"],
                    "App identity changed; refusing to proceed")
        return path, code, row

    def cleanup(self):
        path = self.receipts / "app.json"
        require(path.is_file(), "No confirmed app-creation receipt; refusing to delete by slug")
        receipt = json.loads(path.read_text(encoding="utf-8"))
        route, code, _ = self.owned(receipt)
        if code == 200:
            try:
                self.api(route, "DELETE", expected=(204,))
            except OSError:
                # A lost response does not say whether deletion happened. Re-read identity.
                pass
        require(self.owned(receipt)[1] == 404, "Disposable app absence was not confirmed")
        save(self.receipts, "cleanup", {"verified_absent": True, "id": receipt["id"]})
        print("Verified disposable app absent.", flush=True)

    def cli(self, *args, stdin=None):
        env = {**os.environ, "GREGALE_TOKEN": self.token, "FAAS_TOKEN": self.token,
               "GREGALE_API_URL": API, "FAAS_API": API,
               "XDG_CONFIG_HOME": str(self.receipts / "config"),
               "XDG_STATE_HOME": str(self.receipts / "state")}
        result = subprocess.run(["gregale", "--non-interactive", "--json", *args],
                                cwd=ROOT, env=env, input=stdin, text=True,
                                capture_output=True, timeout=300)
        require(result.returncode == 0, f"Gregale {args[0]} {args[1]} exited {result.returncode}")
        return json.loads(result.stdout)

    def phase(self, receipt, deployment, url, token, cap, previous=-1, marker=None):
        path, code, settings = self.owned(receipt)
        require(code == 200 and settings.get("cpu_millicores") == cap,
                f"App settings did not confirm {cap}m")
        for _ in range(18):
            _, snapshot = self.api(path + "/policy/status")
            require(snapshot.get("app_id") == receipt["id"], "CPU policy app ID mismatch")
            policy = snapshot.get("cpu_limit") or {}
            if fully_applied(policy, previous):
                break
            time.sleep(3)
        else:
            raise RuntimeError(f"{cap}m CPU policy did not converge on serving nodes")

        def verify_release():
            _, history = self.api(path + "/deployments?limit=10")
            require([item["id"] for item in history["items"]] == [deployment],
                    "Deployment history changed")
            _, live = self.api("/v1/deployments/" + deployment)
            require(live.get("id") == deployment and live.get("app_id") == receipt["id"]
                    and live.get("status") == "live" and live.get("traffic_percent") == 100,
                    "Original deployment is not live at 100% traffic")
            return {k: live[k] for k in ("id", "app_id", "status", "traffic_percent")}

        live = verify_release()
        status, ready = request(url + "/ready")
        require(status == 200 and ready.get("process_marker"), "Could not read process marker")
        mark = ready["process_marker"]
        require(marker is None or mark == marker, "Serving process changed")
        require(request(url + "/measure")[0] == 401, "Unauthenticated measurement was not denied")
        rows = []
        for _ in range(3):
            status, measure = request(url + "/measure", bearer=token)
            require(status == 200 and measure.get("process_marker") == mark
                    and 0.245 <= measure.get("cpu_seconds", 0) <= 0.275,
                    "Measurement did not finish the expected CPU work on the same process")
            rows.append(measure)
        _, after = self.api(path + "/policy/status")
        ending_policy = after.get("cpu_limit") or {}
        require(after.get("app_id") == receipt["id"] and fully_applied(ending_policy, previous)
                and ending_policy["desired_revision"] == policy["desired_revision"],
                "CPU policy changed during sampling")
        verify_release()
        wall = statistics.median(row["wall_seconds"] for row in rows)
        phase = {"millicores": cap, "release": live, "process_marker": mark, "policy": policy,
                 "median_wall_seconds": wall, "measurements": rows}
        print(f"{cap}m: revision {policy['desired_revision']} applied; median {wall:.3f} s",
              flush=True)
        return phase

    def run(self):
        require(shutil.which("gregale"), "Install the Gregale CLI first")
        account = self.account()
        slug = "demo-livecpu-" + secrets.token_hex(7)
        path = "/v1/apps/" + slug
        self.api(path, expected=(404,))
        save(self.receipts, "intent", {"slug": slug, "account_id": account})
        _, created = self.api("/v1/apps", "POST",
                              {"slug": slug, "type": "app", "visibility": "public"}, (201,))
        require(created.get("slug") == slug and created.get("id"), "Unexpected create receipt")
        receipt = {"slug": slug, "id": created["id"], "account_id": account}
        save(self.receipts, "app", receipt)
        token = secrets.token_hex(32)
        try:
            require(self.owned(receipt)[1] == 200, "New app was not found")
            self.cli("env", "set", "--app", slug, "--from-stdin", stdin=f"MEASURE_TOKEN={token}\n")
            require(self.owned(receipt)[1] == 200, "New app was not found")
            self.cli("app", "update", slug, "--visibility", "public", "--public-auth", "open",
                     "--no-require-authn", "--ram", "256", "--min", "1",
                     "--max-concurrency", "1", "--cpu-millicores", "500")
            dep = self.cli("deploy", "--name", slug, "--source=worktree", "--no-wait", "--yes")
            require(dep.get("app_id") == receipt["id"] and dep.get("id"), "Deployment app mismatch")
            live = self.cli("release", "wait", dep["id"], "--app", slug, "--timeout", "4m")
            url = live["hosting_receipt"]["app_url"]
            require(url in (f"https://{slug}.gregale.app", f"https://{slug}.gregale.dev"),
                    "Unexpected guest hostname")
            first = self.phase(receipt, dep["id"], url, token, 500)
            save(self.receipts, "baseline", first)
            prev, marker = first["policy"]["desired_revision"], first["process_marker"]
            for cap, name in [(250, "lowered"), (500, "restored")]:
                require(self.owned(receipt)[1] == 200, "Disposable app was not found")
                self.cli("app", "update", slug, "--cpu-millicores", str(cap))
                phase = self.phase(receipt, dep["id"], url, token, cap, prev, marker)
                save(self.receipts, name, phase)
                prev = phase["policy"]["desired_revision"]
        finally:
            self.cleanup()
        print("Verified 500 → 250 → 500m on the same live deployment and process.", flush=True)


def fully_applied(policy, previous):
    revision, nodes = policy.get("desired_revision"), policy.get("serving_nodes")
    return (type(revision) is int and revision > previous and policy.get("state") == "active"
            and type(nodes) is int and nodes > 0 and policy.get("applied_nodes") == nodes
            and policy.get("pending_nodes") == 0 and policy.get("stale_nodes") == 0)


def interrupt(*_):
    raise KeyboardInterrupt


if __name__ == "__main__":
    signal.signal(signal.SIGTERM, interrupt)
    if len(sys.argv) == 3 and sys.argv[1] == "cleanup":
        Drill(Path(sys.argv[2])).cleanup()
    elif len(sys.argv) == 1:
        receipts = Path(tempfile.mkdtemp(prefix="gregale-livecpu-"))
        print(f"Private receipts: {receipts}", flush=True)
        try:
            Drill(receipts).run()
        except (RuntimeError, OSError, KeyboardInterrupt) as error:
            print(f"Drill did not finish: {error}. See the private receipts.", file=sys.stderr)
            if (receipts / "intent.json").exists() and not (receipts / "app.json").exists():
                print("Creation was not confirmed. Inspect the exact slug in intent.json "
                      "in the recorded workspace before taking any cleanup action.", file=sys.stderr)
            sys.exit(1)
    else:
        sys.exit("Usage: python3 drill.py [cleanup RECEIPTS_DIR]")
