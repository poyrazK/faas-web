"""Run the downloaded shell entry point against a fake Gregale API, without network."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
FAKE = r'''#!/usr/bin/env python3
import json, os, sys
from pathlib import Path
name = Path(sys.argv[0]).name
args = sys.argv[1:]
root = Path(os.environ["FAKE_ROOT"])
state_path = root / "fake.json"
s = json.loads(state_path.read_text()) if state_path.exists() else {
    "slug": "", "calls": [], "app": False, "rule": False,
    "evaluations": 0, "errors": 0, "delivery_reads": 0,
}
case = os.environ["FAKE_CASE"]
app_id = "app-one"
s["calls"].append([name, *[arg for arg in args if not arg.startswith("Authorization:")]])
def done(obj=None, status=None, exit_code=0):
    state_path.write_text(json.dumps(s))
    if status is None:
        if obj is not None:
            print(json.dumps(obj))
    else:
        if "-o" in args:
            Path(args[args.index("-o") + 1]).write_text(json.dumps(obj))
            print(status, end="")
        elif "-f" in next((x for x in args if x.startswith("-fs")), "") and status >= 400:
            exit_code = 22
        elif obj is not None:
            print(json.dumps(obj))
    sys.exit(exit_code)
if name == "sleep":
    done()
if name == "gregale":
    a = args[2:]
    if a[:2] == ["alert", "create"]:
        s["rule"] = True
        if case == "lost_rule_receipt":
            done(exit_code=1)
        done({"id": "rule-one", "app_id": app_id, "name": "Synthetic report errors: " + s["slug"], "metric": "log_error_lines"})
    if a[0] == "deploy":
        done({"id": "deploy-one", "app_id": app_id})
    if a[:2] == ["release", "wait"]:
        done({"id": "deploy-one", "status": "live", "hosting_receipt": {
            "app_url": "https://" + s["slug"] + ".gregale.app"}})
    if a[:2] in (["env", "set"], ["app", "update"]):
        done({})
    done(exit_code=91)
url = next(v for v in args if v.startswith("https://"))
path = "/" + url.split("/", 3)[3]
method = args[args.index("--request") + 1] if "--request" in args else "GET"
slug = s["slug"]
if path == "/v1/apps":
    s["slug"] = json.loads(args[args.index("--data-binary") + 1])["slug"]
    s["app"] = True
    if case == "unconfirmed_create":
        done({"error": "temporary"}, 500)
    done({"id": app_id, "slug": s["slug"], "visibility": "public"}, 201)
if path == "/v1/apps/" + slug:
    if method == "DELETE":
        s["app"] = False
        done(None, 204)
    found_id = "replacement" if case == "replaced_app" else app_id
    done({"id": found_id, "slug": slug} if s["app"] else {}, 200 if s["app"] else 404)
if path.endswith("/alerts/rule-one/deliveries"):
    if not s["errors"]:
        done([], 200)
    s["delivery_reads"] += 1
    if s["delivery_reads"] < 3:
        done([], 200)
    done([{"id": "delivery-one", "rule_id": "rule-one", "app_id": app_id,
           "observed_value": 4, "last_status_code": 200, "status": "delivered",
           "is_test": case == "test_delivery"}], 200)
if path.endswith("/alerts/rule-one"):
    if method == "DELETE":
        if case == "delete_rule_error":
            done({"error": "temporary"}, 503)
        s["rule"] = False
        done(None, 204)
    if case == "poll_read_error":
        done({"error": "temporary"}, 503)
    s["evaluations"] += 1
    done({"id": "rule-one", "state": "ok",
          "last_evaluated_at": "9999-01-01T00:00:00Z" if s["evaluations"] >= 2 and case != "timeout" else None}, 200)
if path.endswith("/alerts"):
    done([{"id": "rule-one", "app_id": app_id, "name": "Synthetic report errors: " + slug,
           "webhook_url": "https://" + slug + ".gregale.app/alerts",
           "metric": "log_error_lines", "action": "webhook", "comparison": "gte",
           "threshold": 3, "window_spec": "5m"}] if s["rule"] else [], 200)
if path == "/ready":
    done({"ok": True}, 200)
if path == "/receipts":
    done({"receipts": [{"id": "delivery-one", "event": "alert.fired",
                        "rule_id": "rule-one", "observed": 4}] if s["delivery_reads"] else []}, 200)
if path.startswith("/emit/"):
    level = path.split("/")[-1]
    if level == "error":
        s["errors"] += 1
    done({"emitted": 1 if level == "warn" else 4, "level": level}, 200)
done({"path": path}, 404)
'''


class DrillTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        fixtures = self.root / "bin"
        fixtures.mkdir()
        for name in ("gregale", "curl", "sleep"):
            command = fixtures / name
            command.write_text(FAKE)
            command.chmod(0o700)
        self.env = {**os.environ, "PATH": f"{fixtures}{os.pathsep}{os.environ['PATH']}",
                    "TMPDIR": str(self.root), "FAKE_ROOT": str(self.root), "FAAS_TOKEN": "fake-token"}
        starter = self.root / "starter"
        starter.mkdir()
        self.script = starter / "drill.sh"
        shutil.copyfile(HERE / "drill.sh", self.script)

    def run_case(self, case, *args):
        return subprocess.run(["bash", self.script, *args], capture_output=True, text=True,
                              env={**self.env, "FAKE_CASE": case}, timeout=45)

    def state(self):
        return json.loads((self.root / "fake.json").read_text())

    def receipt(self):
        return next(self.root.glob("gregale-log-alert.*"))

    def test_download_matches_reviewed_starter(self):
        archive = HERE.parents[1] / "public" / "examples" / "alert-on-application-error-logs.zip"
        with ZipFile(archive) as zip_file:
            self.assertEqual(sorted(zip_file.namelist()), ["Dockerfile", "README.md", "drill.sh", "server.mjs"])
            for name in zip_file.namelist():
                self.assertEqual(zip_file.read(name), (HERE / name).read_bytes())

    def test_waits_for_real_delivery_and_cleans_up(self):
        r = self.run_case("normal")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("Verified automatic delivery:", r.stdout)
        self.assertEqual(self.state()["errors"], 1)
        self.assertGreaterEqual(self.state()["delivery_reads"], 3)
        self.assertFalse(self.state()["app"] or self.state()["rule"])
        again = self.run_case("normal", "cleanup", self.receipt())
        self.assertEqual(again.returncode, 0, again.stderr)

    def test_control_timeout_and_api_error_are_distinct(self):
        for case, message in [("timeout", "Timed out waiting"), ("poll_read_error", "HTTP 503")]:
            with self.subTest(case=case):
                (self.root / "fake.json").unlink(missing_ok=True)
                r = self.run_case(case)
                self.assertNotEqual(r.returncode, 0)
                self.assertIn(message, r.stderr)
                self.assertEqual(self.state()["errors"], 0)
                self.assertFalse(self.state()["app"] or self.state()["rule"])

    def test_does_not_count_test_deliveries(self):
        r = self.run_case("test_delivery")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("matching signed receipt", r.stderr)
        self.assertEqual(self.state()["errors"], 1)
        self.assertFalse(self.state()["app"] or self.state()["rule"])

    def test_rule_cleanup_error_still_removes_app(self):
        r = self.run_case("delete_rule_error")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("Rule removal unconfirmed", r.stderr)
        self.assertFalse(self.state()["app"])
        self.assertTrue(self.state()["rule"])
        r = self.run_case("delete_rule_error", "cleanup", self.receipt())
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("exact rule removal was not confirmed", r.stderr)

    def test_lost_rule_response_can_be_recovered_by_exact_intent(self):
        r = self.run_case("lost_rule_receipt")
        self.assertNotEqual(r.returncode, 0)  # The drill failed, but cleanup succeeded.
        self.assertNotIn("Cleanup not fully verified", r.stderr)
        self.assertFalse(self.state()["app"] or self.state()["rule"])
        self.assertEqual((self.receipt() / "rule-id").read_text().strip(), "rule-one")

    def test_never_deletes_without_exact_app_receipt(self):
        for case in ["unconfirmed_create", "replaced_app"]:
            with self.subTest(case=case):
                (self.root / "fake.json").unlink(missing_ok=True)
                r = self.run_case(case)
                self.assertNotEqual(r.returncode, 0)
                self.assertIn("No matching HTTP 201 app receipt", r.stderr)
                self.assertTrue(self.state()["app"])
                self.assertFalse(any("DELETE" in call for call in self.state()["calls"]))


if __name__ == "__main__":
    unittest.main()
