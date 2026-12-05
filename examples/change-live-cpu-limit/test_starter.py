"""Check the exact downloadable API with no hosted credentials."""

import json
import os
from pathlib import Path
from unittest.mock import patch
from drill import Drill, fully_applied
from socket import socket
import subprocess
import sys
import tempfile
import time
import unittest
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent
ZIP = ROOT.parents[1] / "public" / "examples" / "change-live-cpu-limit.zip"


class StarterTest(unittest.TestCase):
    def test_exact_archive_and_runtime_marker(self):
        with tempfile.TemporaryDirectory() as tmp, ZipFile(ZIP) as z:
            dest = Path(tmp)
            self.assertEqual(sorted(z.namelist()), ["Dockerfile", "README.md", "drill.py", "server.py"])
            for name in z.namelist():
                self.assertEqual(z.read(name), (ROOT / name).read_bytes())
            z.extractall(dest)
            with socket() as listener:
                listener.bind(("127.0.0.1", 0))
                port = listener.getsockname()[1]
            # Keep the archive bytes intact; change only the listener address in this local test.
            script = (dest / "server.py").read_text()
            child = subprocess.Popen([sys.executable, "-c",
                                      script.replace('("0.0.0.0", 8080)', f'("127.0.0.1", {port})')],
                                     env={**os.environ, "MEASURE_TOKEN": "synthetic-test-token"},
                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            try:
                base = f"http://127.0.0.1:{port}"
                for _ in range(30):
                    try:
                        with urlopen(base + "/ready", timeout=1) as r:
                            marker = json.load(r)["process_marker"]
                        break
                    except OSError:
                        time.sleep(.05)
                else:
                    self.fail("fixture did not start")
                with self.assertRaises(HTTPError) as error:
                    urlopen(base + "/measure", timeout=1)
                self.assertEqual(error.exception.code, 401)
                for auth in ("Basic some-value", "Bearer wrong-token", "Bearer"):
                    req = Request(base + "/measure", headers={"Authorization": auth})
                    with self.assertRaises(HTTPError) as denied:
                        urlopen(req, timeout=1)
                    self.assertEqual(denied.exception.code, 401)
                req = Request(base + "/measure", headers={"Authorization": "Bearer synthetic-test-token"})
                with urlopen(req, timeout=6) as r:
                    result = json.load(r)
                self.assertEqual(result["process_marker"], marker)
                self.assertGreaterEqual(result["cpu_seconds"], .245)
                self.assertLess(result["wall_seconds"], 4.1)
            finally:
                child.terminate()
                child.wait(timeout=5)

    def test_invalid_configuration_does_not_start(self):
        for token in (None, "", "two words", "mér"):
            with self.subTest(token=token):
                env = dict(os.environ)
                env.pop("MEASURE_TOKEN", None)
                if token is not None:
                    env["MEASURE_TOKEN"] = token
                run = subprocess.run([sys.executable, str(ROOT / "server.py")],
                                     env=env, capture_output=True, text=True, timeout=2)
                self.assertNotEqual(run.returncode, 0)
                self.assertIn("Set MEASURE_TOKEN", run.stderr)

    def test_policy_requires_a_new_fully_applied_revision(self):
        policy = {"desired_revision": 4, "state": "active", "serving_nodes": 1,
                  "applied_nodes": 1, "pending_nodes": 0, "stale_nodes": 0}
        self.assertTrue(fully_applied(policy, 3))
        self.assertFalse(fully_applied(policy, 4))
        for override in ({"serving_nodes": 0, "applied_nodes": 0},
                         {"applied_nodes": 0}, {"pending_nodes": 1},
                         {"stale_nodes": 1}, {"state": "pending"}):
            self.assertFalse(fully_applied({**policy, **override}, 3))

    def test_cleanup_refuses_a_mismatched_workspace_or_app(self):
        with tempfile.TemporaryDirectory() as temporary, patch.dict(os.environ, {"FAAS_TOKEN": "test"}):
            receipts = Path(temporary)
            slug = "demo-livecpu-1234567890abcd"
            (receipts / "app.json").write_text(json.dumps(
                {"slug": slug, "id": "app-original", "account_id": "workspace-original"}))
            drill = Drill(receipts)
            for account, info, error in [
                ("other", {}, "Token workspace"),
                ("workspace-original", {"id": "app-other", "slug": slug}, "App identity"),
            ]:
                with patch.object(drill, "account", return_value=account), \
                     patch.object(drill, "api", return_value=(200, info)) as api:
                    with self.assertRaisesRegex(RuntimeError, error):
                        drill.cleanup()
                    self.assertFalse(any(len(args.args) > 1 for args in api.call_args_list))
            with patch.object(drill, "account", return_value="workspace-original"), \
                 patch.object(drill, "api", side_effect=[
                     (200, {"id": "app-original", "slug": slug}), (204, {}), (404, {})
                 ]) as api:
                drill.cleanup()
                self.assertEqual(api.call_args_list[1].args, ("/v1/apps/" + slug, "DELETE"))
                self.assertTrue(json.loads((receipts / "cleanup.json").read_text())["verified_absent"])


if __name__ == "__main__":
    unittest.main()
