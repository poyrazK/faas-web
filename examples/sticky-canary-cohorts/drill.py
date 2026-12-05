"""Disposable Gregale traffic-affinity drill. No real users or data."""

from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import sys
import tempfile
import time
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, Request, build_opener

API = "https://api.gregale.dev"
HERE = Path(__file__).resolve().parent
UUID = r"[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}"


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def identifier(value):
    require(isinstance(value, str) and re.fullmatch(UUID, value), "Invalid resource ID")
    return value


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def http(url, method="GET", data=None, token=None, key=None):
    headers = {"Content-Type": "application/json", "Cache-Control": "no-cache"}
    if token:
        require(url.startswith(API + "/v1/"), "Refusing to send the API token outside Gregale's API")
        headers["Authorization"] = "Bearer " + token
    if key:
        headers["Gregale-Version-Key"] = key
    req = Request(url, data=None if data is None else json.dumps(data).encode(),
                  method=method, headers=headers)
    try:
        response = build_opener(NoRedirect()).open(req, timeout=15)
    except HTTPError as error:
        response = error
    with response:
        raw = response.read(1_000_001)
        require(len(raw) <= 1_000_000, "Response exceeded the fixture limit")
        return response.code, json.loads(raw) if raw else None


def verify_cohorts(first, second):
    require(first.keys() == second.keys(), "Both phases must sample the same keys")
    require(set(first.values()) == set(second.values()) == {"v1", "v2"},
            "Each phase must observe both revisions")
    initial = {key for key, rev in first.items() if rev == "v2"}
    widened = {key for key, rev in second.items() if rev == "v2"}
    require(initial < widened, "Candidate cohort regressed or this sample showed no expansion")
    return len(initial), len(widened)


def stable_cohort(rounds):
    require(len(rounds) >= 2 and all(row == rounds[0] for row in rounds[1:]),
            "A key changed revision at a fixed traffic split")
    return rounds[0]


class Drill:
    def __init__(self, state, token, slug):
        require(re.fullmatch(r"demo-cohort-[a-f0-9]{14}", slug), "Invalid disposable app name")
        self.state, self.token, self.slug = state, token, slug
        self.route = f"/v1/apps/{slug}"
        self.env = {**os.environ, "GREGALE_TOKEN": token, "GREGALE_API_URL": API, "FAAS_API": API,
                    "XDG_CONFIG_HOME": str(state / "config"), "XDG_STATE_HOME": str(state / "cli-state")}
        self.env.pop("GREGALE_PROFILE", None)

    def save(self, name, item):
        temp = self.state / f"{name}.tmp"
        temp.write_text(json.dumps(item, indent=2) + "\n", encoding="utf-8")
        temp.replace(self.state / f"{name}.json")

    def api(self, method, path, expected, data=None):
        code, row = http(API + path, method, data, self.token)
        description = row.get("code", "") if isinstance(row, dict) else ""
        require(code in expected, f"{method} {path}: HTTP {code} {description}")
        return code, row

    def owned(self, uid):
        _, row = self.api("GET", self.route, {200})
        require(row["slug"] == self.slug and row["id"] == uid, "App ownership receipt no longer matches")

    def g(self, *args, timeout=90):
        result = subprocess.run(["gregale", "--non-interactive", "--json", *args],
                                cwd=self.state / "app", env=self.env, capture_output=True,
                                text=True, timeout=timeout, check=False)
        if result.returncode:
            m = re.search(r'"code"\s*:\s*"([a-z_0-9]+)"', result.stderr)
            detail = " (" + m.group(1) + ")" if m else ""
            raise RuntimeError(f"Gregale CLI exited {result.returncode}{detail}; inspect the exact app before repeating")
        return json.loads(result.stdout)

    def deployment(self, deployment_id, uid):
        _, row = self.api("GET", f"/v1/deployments/{identifier(deployment_id)}", {200})
        require(row["id"] == deployment_id and row["app_id"] == uid, "Deployment identity changed")
        return row

    def deploy(self, version, uid):
        self.owned(uid)
        (self.state / "app" / "version.txt").write_text(version + "\n", encoding="utf-8")
        flag = ["--rollout", "immediate"] if version == "v1" else ["--no-traffic"]
        row = self.g("deploy", "--name", self.slug, "--source=worktree", "--no-wait", "--yes",
                     *flag, timeout=160)
        require(row["app_id"] == uid, "Deployment wrote to a different app")
        did = identifier(row["id"])
        self.save(version + "-deployment", {"id": did, "app_id": uid})
        live = self.g("release", "wait", did, "--app", self.slug, "--timeout", "4m", timeout=260)
        require(live["id"] == did and live["app_id"] == uid and live["status"] == "live",
                "Wrong release wait receipt")
        return did, live["hosting_receipt"]["app_url"]

    def split(self, uid, old, new, percent):
        self.owned(uid)
        require(self.deployment(old, uid)["status"] == "live" and
                self.deployment(new, uid)["status"] == "live", "Both fixture revisions must be live")
        self.g("release", "traffic", "set", "--app", self.slug, "--deployment", new,
               "--percent", str(percent))
        for _ in range(10):
            if self.weights(uid, old, new) == (100 - percent, percent):
                return
            time.sleep(2)
        raise RuntimeError("The exact two deployment weights did not match the intended split")

    def weights(self, uid, old, new):
        return (self.deployment(old, uid)["traffic_percent"],
                self.deployment(new, uid)["traffic_percent"])

    def sample(self, url, uid, old, new, percent, keys):
        def GET(key):
            status, body = http(url + "/checkout", key=key)
            require(status == 200 and body.get("revision") in {"v1", "v2"}, "Unexpected app-owned response")
            return body["revision"]
        rounds = []
        with ThreadPoolExecutor(max_workers=4) as pool:
            for _ in range(3):
                require(self.weights(uid, old, new) == (100 - percent, percent),
                        "Traffic weights changed during sampling")
                rounds.append(dict(zip(keys, pool.map(GET, keys))))
        require(self.weights(uid, old, new) == (100 - percent, percent), "Traffic weights changed after sampling")
        self.save(f"sample-{percent}", rounds)
        return stable_cohort(rounds)

    def run(self):
        shutil.copytree(HERE / "app", self.state / "app")
        _, row = self.api("POST", "/v1/apps", {201},
                          {"slug": self.slug, "type": "app", "visibility": "public"})
        require(row["slug"] == self.slug and row["visibility"] == "public",
                "Unexpected app creation receipt")
        uid = identifier(row["id"])
        self.save("app", {"id": uid, "slug": self.slug})
        self.owned(uid)
        self.g("app", "update", self.slug, "--visibility", "public", "--public-auth", "open",
               "--no-require-authn")
        old, url = self.deploy("v1", uid)
        require(url in {f"https://{self.slug}.gregale.app", f"https://{self.slug}.gregale.dev"},
                "Unexpected disposable app URL")
        require(http(url + "/ready") == (200, {"revision": "v1"}), "Baseline app marker not found")
        new, _ = self.deploy("v2", uid)
        require(self.weights(uid, old, new) == (100, 0), "Candidate was not staged at zero traffic")
        keys = [f"demo-user-{i:02}" for i in range(1, 33)]
        phases = []
        for percent in (25, 60):
            self.split(uid, old, new, percent)
            # Allow a short propagation interval before taking the recorded sample.
            time.sleep(5)
            phases.append(self.sample(url, uid, old, new, percent, keys))
        a, b = verify_cohorts(*phases)
        print(f"Verified {len(keys)} synthetic keys, three requests each per split: "
              f"v2 cohort grew from {a} to {b}, with no members lost.", flush=True)

    def cleanup(self):
        file = self.state / "app.json"
        code, _ = self.api("GET", self.route, {200, 404})
        if code == 404:
            print("Disposable app absent.", flush=True)
            return
        require(file.exists(), "No HTTP 201 app receipt. Retain the printed name; nothing was deleted.")
        row = json.loads(file.read_text(encoding="utf-8"))
        require(row["slug"] == self.slug, "Saved cleanup slug differs")
        self.owned(identifier(row["id"]))
        self.api("DELETE", self.route, {200, 204})
        self.api("GET", self.route, {404})
        print("Disposable app removed and verified absent.", flush=True)


def main(args):
    os.umask(0o077)
    token = os.environ.get("FAAS_TOKEN")
    require(token, "Set FAAS_TOKEN for a disposable Gregale workspace")
    if args:
        require(len(args) == 2 and args[0] == "cleanup", "Usage: python3 drill.py [cleanup RECEIPTS]")
        state = Path(args[1]).resolve(strict=True)
        Drill(state, token, (state / "slug").read_text(encoding="utf-8").strip()).cleanup()
        return
    require(shutil.which("gregale"), "Install the Gregale CLI first")
    state = Path(tempfile.mkdtemp(prefix="gregale-cohort-", dir="/tmp"))
    slug = "demo-cohort-" + secrets.token_hex(7)
    (state / "slug").write_text(slug + "\n", encoding="utf-8")
    print(f"Private receipts: {state}", flush=True)
    drill = Drill(state, token, slug)
    try:
        drill.run()
    finally:
        drill.cleanup()


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except (RuntimeError, ValueError, KeyError, OSError, subprocess.TimeoutExpired) as error:
        sys.exit(str(error))
