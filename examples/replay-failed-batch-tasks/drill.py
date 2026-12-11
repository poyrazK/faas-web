"""Run the disposable failed-input replay drill with Python 3 and the Gregale CLI."""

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
TERMINAL = {"succeeded", "failed", "dead_letter", "cancelled"}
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


HTTP = build_opener(NoRedirect())


def request(url, method="GET", body=None, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        require(url.startswith(API + "/v1/"), "Refusing to send credentials outside the Gregale API")
        headers["Authorization"] = f"Bearer {token}"
    req = Request(url, data=None if body is None else json.dumps(body).encode(),
                  method=method, headers=headers)
    try:
        response = HTTP.open(req, timeout=25)
    except HTTPError as error:
        response = error
    with response:
        raw = response.read(2_000_001)
        require(len(raw) <= 2_000_000, "Response exceeded the sample limit")
        body = json.loads(raw) if raw else None
        return response.code, body


def expect_run_source(run, tasks, job_id, digest):
    require(run["job_id"] == job_id and run["aggregate_status"] in {"failed", "dead_letter"},
            "Source run did not reach its expected terminal failure")
    require(run.get("image_resolved_digest_snapshot") == digest, "Source image digest changed")
    require(
        [(t.get("input_id"), t.get("status"), t["task_index"]) for t in tasks]
        == [("alpha", "succeeded", 0), ("bravo", "failed", 1), ("charlie", "succeeded", 2)],
        "Original run did not contain exactly two successes and the intended failed input",
    )


def saw_bravo_503(log):
    for line in log.get("log_content", "").splitlines():
        try:
            if json.loads(line) == {"input": "bravo", "status": 503}:
                return True
        except ValueError:
            continue
    return False


def expect_recovery(source, recovery, tasks, digest):
    require(
        recovery["id"] != source["id"] and recovery["source_run_id"] == source["id"]
        and recovery["job_id"] == source["job_id"] and recovery["aggregate_status"] == "succeeded"
        and recovery.get("image_resolved_digest_snapshot") == digest
        and source.get("image_resolved_digest_snapshot") == digest,
        "Recovery failed or its source identity or image digest changed",
    )
    require(
        [(t.get("input_id"), t.get("status"), t.get("source_task_index"), t["task_index"])
         for t in tasks] == [("bravo", "succeeded", 1, 0)],
        "Recovery did not contain exactly the failed source input",
    )


class Drill:
    def __init__(self, state, token, name):
        require(re.fullmatch(r"demo-replay-[a-f0-9]{14}", name), "Invalid demo resource name")
        self.name, self.state, self.token = name, state, token
        self.app = f"/v1/apps/{name}"
        self.job = f"/v1/jobs/{name}"
        self.runs = self.job + "/runs"
        self.env = {**os.environ, "GREGALE_TOKEN": token, "GREGALE_API_URL": API, "FAAS_API": API,
                    "XDG_CONFIG_HOME": str(state / "config"), "XDG_STATE_HOME": str(state / "cli-state")}
        # Don't let a previously selected local workspace/profile override the sample.
        self.env.pop("GREGALE_PROFILE", None)

    def save(self, label, value):
        tmp = self.state / (label + ".tmp")
        tmp.write_text(json.dumps(value, indent=2) + "\n", encoding="utf-8")
        tmp.replace(self.state / (label + ".json"))

    def load(self, label):
        return json.loads((self.state / (label + ".json")).read_text(encoding="utf-8"))

    def api(self, method, path, expected, data=None):
        code, body = request(API + path, method, data, self.token)
        problem = body.get("code", "") if isinstance(body, dict) else ""
        require(code in expected, f"{method} {path}: HTTP {code} {problem}")
        return code, body

    def create(self, label, path, name_field, data):
        self.save(label + "-intent", {"name": self.name})
        _, created = self.api("POST", path, {201}, data)
        require(created[name_field] == self.name, f"{label} creation receipt name differs")
        uid = identifier(created["id"])
        self.save(label, {"id": uid, "name": self.name})
        return uid

    def owned(self, label, path, name_field):
        saved = self.load(label)
        uid = identifier(saved["id"])
        _, row = self.api("GET", path, {200})
        require(saved["name"] == self.name and row["id"] == uid and row[name_field] == self.name,
                f"{label} identity differs; refusing to change it")
        return uid

    def cli(self, label, *args, timeout=90):
        result = subprocess.run(["gregale", "--non-interactive", "--json", *args],
                                cwd=self.state / "input-server", env=self.env,
                                text=True, capture_output=True, check=False, timeout=timeout)
        require(
            result.returncode == 0,
            f"{label}: CLI exited {result.returncode}; inspect receipts before submitting again",
        )
        return json.loads(result.stdout)

    def serve(self, mode, app_id):
        require(self.owned("app", self.app, "slug") == app_id, "App identity changed")
        (self.state / "input-server" / "mode.txt").write_text(mode + "\n", encoding="utf-8")
        dep = self.cli(mode + " deploy", "deploy", "--name", self.name, "--source=worktree",
                       "--yes", "--no-wait", "--rollout", "immediate", timeout=150)
        require(dep["app_id"] == app_id, "Deploy receipt points to a different app")
        dep_id = identifier(dep["id"])
        self.save(mode + "-deploy", {"app_id": app_id, "deployment_id": dep_id})
        live = self.cli(mode + " release wait", "release", "wait", dep_id,
                        "--app", self.name, "--timeout", "4m", timeout=260)
        require(live["app_id"] == app_id and live["id"] == dep_id and live["status"] == "live",
                "Release wait returned the wrong deployment")
        url = live["hosting_receipt"]["app_url"]
        require(url in {f"https://{self.name}.gregale.app", f"https://{self.name}.gregale.dev"},
                "Unexpected fixture hostname")
        for _ in range(20):
            _, row = self.api("GET", f"/v1/deployments/{dep_id}", {200})
            require(row["app_id"] == app_id and row["id"] == dep_id, "Serving deployment identity changed")
            if row.get("traffic_percent") == 100 and request(url + "/ready") == (200, {"mode": mode}):
                expected = 503 if mode == "blocked" else 200
                require(request(url + "/inputs/bravo")[0] == expected, "Unexpected bravo HTTP status")
                return url
            time.sleep(3)
        raise RuntimeError("Timed out waiting for the exact input app to serve the expected mode")

    def wait_run(self, rid, job_id):
        identifier(rid)
        for _ in range(60):
            _, row = self.api("GET", self.runs + "/" + rid, {200})
            require(row["id"] == rid and row["job_id"] == job_id, "Run identity changed")
            if row["aggregate_status"] in TERMINAL:
                return row
            time.sleep(3)
        raise RuntimeError(f"Wait timed out for run {rid}; inspect it without resubmitting")

    def tasks(self, rid):
        _, data = self.api("GET", self.runs + f"/{identifier(rid)}/tasks", {200})
        rows = data["tasks"]
        require(data.get("next_offset", -1) in {-1, None} and all(r["run_id"] == rid for r in rows),
                "Unexpected task history")
        return sorted(rows, key=lambda r: r["task_index"])

    def run(self):
        shutil.copytree(HERE / "input-server", self.state / "input-server")
        app_id = self.create("app", "/v1/apps", "slug",
                             {"slug": self.name, "type": "app", "visibility": "public"})
        require(self.owned("app", self.app, "slug") == app_id, "App identity changed")
        job_id = self.create(
            "job", "/v1/jobs", "name",
            {"name": self.name, "kind": "batch", "image_ref": "docker.io/library/python:3.12-alpine",
             "command": ["/usr/local/bin/python3", "-c", (HERE / "task.py").read_text(encoding="utf-8")],
             "ram_mb": 256, "task_timeout_sec": 60, "max_parallelism": 1},
        )
        require(self.owned("app", self.app, "slug") == app_id, "App identity changed before opening access")
        self.cli("open demo access", "app", "update", self.name, "--visibility", "public",
                 "--public-auth", "open", "--no-require-authn")
        url = self.serve("blocked", app_id)
        for _ in range(50):
            _, ready = self.api("GET", self.job, {200})
            require(ready["id"] == job_id, "Job identity changed during image preparation")
            if ready["image_materialization_status"] == "ready":
                break
            require(ready["image_materialization_status"] != "failed", "Job image preparation failed")
            time.sleep(3)
        else:
            raise RuntimeError("Timed out waiting for the Job image")
        digest = ready.get("image_resolved_digest")
        require(isinstance(digest, str) and re.fullmatch(r"sha256:[0-9a-f]{64}", digest),
                "Job image is not ready with a verified digest")
        self.save("source-intent", {"job_id": job_id, "image_digest": digest})
        _, accepted = self.api("POST", self.runs, {201},
                               {"parallelism": 1, "retry_max": 0, "task_timeout_sec": 60,
                                "env_overrides": {"DEMO_SOURCE": url},
                                "inputs": [{"input_id": x, "input_ref": x}
                                           for x in ("alpha", "bravo", "charlie")]})
        require(accepted["job_id"] == job_id, "Source acceptance points to a different Job")
        sid = identifier(accepted["id"])
        self.save("source-accepted", accepted)
        source = self.wait_run(sid, job_id)
        old = self.tasks(sid)
        expect_run_source(source, old, job_id, digest)
        _, logs = self.api("GET", self.runs + f"/{sid}/tasks/1/logs", {200})
        require(saw_bravo_503(logs), "Bravo did not record the intended HTTP 503; no replay submitted")
        self.save("source-finished", source)
        self.save("source-tasks", old)
        self.save("bravo-503", {"input": "bravo", "status": 503})
        print("Source verified: alpha and charlie succeeded; bravo recorded HTTP 503.", flush=True)

        require(self.serve("available", app_id) == url, "The original input URL changed")
        require(self.owned("job", self.job, "name") == job_id, "Job identity changed")
        _, j = self.api("GET", self.job, {200})
        require(j["id"] == job_id and j.get("image_resolved_digest") == digest,
                "The ready Job image no longer matches the original digest")
        preview = self.cli("replay preview", "job", "replay", self.name, sid, "--dry-run")
        require(preview.get("source_run_id") == sid and preview.get("unsuccessful_tasks") == 1
                and preview.get("observed_eligible") is True, "Unexpected replay preview")
        self.save("replay-intent", {"job_id": job_id, "source_run_id": sid})
        recovered = self.cli("replay submit", "job", "replay", self.name, sid)
        rid = identifier(recovered["id"])
        require(rid != sid and recovered["job_id"] == job_id and recovered["source_run_id"] == sid,
                "Invalid replay acceptance; inspect run history")
        self.save("replay-accepted", recovered)
        final = self.wait_run(rid, job_id)
        tasks = self.tasks(rid)
        expect_recovery(source, final, tasks, digest)
        require(self.tasks(sid) == old, "Original task records changed")
        self.save("replay-finished", final)
        self.save("replay-tasks", tasks)
        print(f"Verified replay {rid}: bravo (source index 1, replay index 0), same image {digest}.",
              flush=True)

    def cleanup(self):
        errors = []
        for label, path, field in (("job", self.job, "name"), ("app", self.app, "slug")):
            try:
                if not (self.state / f"{label}-intent.json").exists():
                    continue
                status, _ = self.api("GET", path, {200, 404})
                if status == 404:
                    continue
                uid = self.owned(label, path, field)
                if label == "job":
                    _, response = self.api("GET", self.runs, {200})
                    rows = response["runs"] if isinstance(response, dict) else response
                    for run in rows:
                        require(run["job_id"] == uid, "Unexpected Job in cleanup")
                        if run["aggregate_status"] not in TERMINAL:
                            rid = identifier(run["id"])
                            self.api("POST", self.runs + f"/{rid}/cancel", {200, 202})
                            self.wait_run(rid, uid)
                require(self.owned(label, path, field) == uid, f"{label} identity changed before cleanup")
                self.api("DELETE", path, {200, 202, 204})
                self.api("GET", path, {404})
                print(f"Disposable {label} removed and verified absent.", flush=True)
            except (RuntimeError, ValueError, KeyError, OSError) as error:
                errors.append(f"{label}: {error}")
        require(not errors, "Cleanup incomplete. Keep receipts and retry cleanup: " + "; ".join(errors))


def main(args):
    os.umask(0o077)
    token = os.environ.get("FAAS_TOKEN")
    require(token, "Set FAAS_TOKEN for your disposable workspace")
    if args:
        require(len(args) == 2 and args[0] == "cleanup", "Usage: python3 drill.py [cleanup RECEIPTS]")
        state = Path(args[1]).resolve(strict=True)
        name = (state / "name").read_text(encoding="utf-8").strip()
        Drill(state, token, name).cleanup()
        return
    require(shutil.which("gregale"), "Install the Gregale CLI first")
    state = Path(tempfile.mkdtemp(prefix="gregale-replay-", dir="/tmp"))
    name = "demo-replay-" + secrets.token_hex(7)
    (state / "name").write_text(name + "\n", encoding="utf-8")
    print(f"Private receipts: {state}", flush=True)
    drill = Drill(state, token, name)
    try:
        drill.run()
    finally:
        drill.cleanup()


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except (RuntimeError, ValueError, KeyError, OSError, subprocess.TimeoutExpired) as error:
        sys.exit(str(error))
