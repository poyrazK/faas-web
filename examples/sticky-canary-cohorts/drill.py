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
from urllib.error import HTTPError, URLError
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


class Inconclusive(Exception):
    """The drill could not collect enough evidence to judge affinity."""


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



def sample_response(url, key):
    # Retry transport failures once. A successful response, including an
    # unexpected revision or status, is never discarded and retried.
    for attempt in range(2):
        try:
            return http(url, key=key)
        except (TimeoutError, URLError) as error:
            if attempt:
                raise Inconclusive("A cohort request did not return a response after one reconnect") from error


def verify_cohorts(first, second):
    require(first.keys() == second.keys(), "Both phases must sample the same keys")
    if set(first.values()) != {"v1", "v2"} or set(second.values()) != {"v1", "v2"}:
        raise Inconclusive("The sample did not observe both revisions in both phases")
    initial = {key for key, rev in first.items() if rev == "v2"}
    widened = {key for key, rev in second.items() if rev == "v2"}
    require(initial <= widened, "Candidate cohort regressed: a v2 key moved back to v1")
    if initial == widened:
        raise Inconclusive("No additional sampled key moved to v2; no regression was observed")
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

    def account(self):
        _, row = self.api("GET", "/v1/account", {200})
        require(not any(row.get(k) for k in ("key_app", "key_org", "key_projects")),
                "Use an account-level token for the disposable workspace")
        return identifier(row["id"])

    def saved_account(self):
        receipt = self.state / "account.json"
        require(receipt.is_file(), "No workspace receipt; refusing cleanup")
        expected = identifier(json.loads(receipt.read_text(encoding="utf-8"))["account_id"])
        require(self.account() == expected, "Token belongs to a different workspace; nothing was deleted")
        return expected

    def policy(self, uid):
        code, row = http(API + self.route + "/policy/status", token=self.token)
        if code in {403, 404, 501}:
            raise Inconclusive(f"Serving-policy convergence is unavailable (HTTP {code})")
        require(code == 200 and row["app_id"] == uid, "Unexpected serving-policy response")
        if "deployment_traffic" not in row.get("coverage", []):
            raise Inconclusive("Serving-policy response does not cover deployment traffic")
        require(type(row.get("desired_revision")) is int, "Missing serving-policy revision")
        return row

    @staticmethod
    def active_policy(row):
        return (row["state"] == "active" and row["serving_gateways"] > 0
                and row["applied_gateways"] == row["serving_gateways"]
                and row["pending_gateways"] == row["stale_gateways"] == 0)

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
        before = self.policy(uid)["desired_revision"]
        self.g("release", "traffic", "set", "--app", self.slug, "--deployment", new,
               "--percent", str(percent))
        for _ in range(15):
            if self.weights(uid, old, new) == (100 - percent, percent):
                row = self.policy(uid)
                if row["desired_revision"] > before and self.active_policy(row):
                    self.save(f"convergence-{percent}", row)
                    return row["desired_revision"]
            time.sleep(3)
        raise Inconclusive("The new traffic split did not reach verified gateway policy convergence")

    def weights(self, uid, old, new):
        return (self.deployment(old, uid)["traffic_percent"],
                self.deployment(new, uid)["traffic_percent"])

    def sample(self, url, uid, old, new, percent, keys, revision):
        def GET(key):
            status, body = sample_response(url + "/checkout", key)
            require(status == 200 and body.get("revision") in {"v1", "v2"}, "Unexpected app-owned response")
            return body["revision"]
        def check_split():
            row = self.policy(uid)
            if (row["desired_revision"] != revision or not self.active_policy(row)
                    or self.weights(uid, old, new) != (100 - percent, percent)):
                raise Inconclusive("The verified split or serving-policy revision changed during sampling")

        rounds = []
        with ThreadPoolExecutor(max_workers=4) as pool:
            for _ in range(3):
                check_split()
                rounds.append(dict(zip(keys, pool.map(GET, keys))))
        check_split()
        self.save(f"sample-{percent}", rounds)
        return stable_cohort(rounds)

    def run(self):
        self.save("account", {"account_id": self.account()})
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
            revision = self.split(uid, old, new, percent)
            phase = self.sample(url, uid, old, new, percent, keys, revision)
            phases.append(phase)
            print(f"Observed stable assignments at the {percent}% split.", flush=True)
        a, b = verify_cohorts(*phases)
        print(f"Verified {len(keys)} synthetic keys, three requests each per split: "
              f"v2 cohort grew from {a} to {b}, with no members lost.", flush=True)

    def cleanup(self):
        self.saved_account()
        file = self.state / "app.json"
        code, _ = self.api("GET", self.route, {200, 404})
        if code == 404:
            print("Disposable app not found in the recorded workspace.", flush=True)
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
        if (state / "account.json").is_file():
            drill.cleanup()


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except Inconclusive as error:
        print(f"Inconclusive: {error}", file=sys.stderr)
        sys.exit(2)
    except (RuntimeError, ValueError, KeyError, OSError, subprocess.TimeoutExpired) as error:
        sys.exit(str(error))
