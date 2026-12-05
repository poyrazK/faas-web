"""Check the downloaded fixture and reject inconsistent cohort receipts."""

import os
from pathlib import Path
import runpy
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
ZIP = HERE.parents[1] / "public" / "examples" / "sticky-canary-cohorts.zip"


class StarterTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.state = Path(tmp.name)
        with ZipFile(ZIP) as z:
            self.assertEqual(sorted(z.namelist()), ["README.md", "app/Dockerfile", "app/server.py",
                                                   "app/version.txt", "drill.py"])
            for name in z.namelist():
                self.assertEqual(z.read(name), (HERE / name).read_bytes())
            z.extractall(self.state)
        source = self.state / "drill.py"
        self.ns = runpy.run_path(str(source))

    def test_a_wider_cohort_retains_every_original_candidate_key(self):
        first = {"a": "v2", "b": "v1", "c": "v1"}
        widened = {"a": "v2", "b": "v2", "c": "v1"}
        self.assertEqual(self.ns["verify_cohorts"](first, widened), (1, 2))
        with self.assertRaisesRegex(RuntimeError, "regressed"):
            self.ns["verify_cohorts"](first, {"a": "v1", "b": "v2", "c": "v2"})
        with self.assertRaisesRegex(RuntimeError, "changed revision"):
            self.ns["stable_cohort"]([first, widened])
        with self.assertRaisesRegex(self.ns["Inconclusive"], "No additional"):
            self.ns["verify_cohorts"](first, first)
        with self.assertRaisesRegex(self.ns["Inconclusive"], "both revisions"):
            self.ns["verify_cohorts"]({k: "v1" for k in first}, widened)

    def test_no_cleanup_of_app_without_exact_creation_receipt(self):
        subject = self.ns["Drill"](self.state, "fake", "demo-cohort-1234567890abcd")
        subject.save("account", {"account_id": "11111111-1111-1111-1111-111111111111"})
        with patch.object(subject, "account", return_value="11111111-1111-1111-1111-111111111111"), \
                patch.object(subject, "api", return_value=(200, {"id": "foreign"})) as api:
            with self.assertRaisesRegex(RuntimeError, "nothing was deleted"):
                subject.cleanup()
            self.assertEqual([c.args[0] for c in api.call_args_list], ["GET"])

    def test_wrong_account_cannot_turn_a_404_into_verified_cleanup(self):
        subject = self.ns["Drill"](self.state, "fake", "demo-cohort-1234567890abcd")
        subject.save("account", {"account_id": "11111111-1111-1111-1111-111111111111"})
        with patch.object(subject, "account", return_value="22222222-2222-2222-2222-222222222222"), \
                patch.object(subject, "api", return_value=(404, {})) as api:
            with self.assertRaisesRegex(RuntimeError, "different workspace"):
                subject.cleanup()
            api.assert_not_called()

    def test_split_waits_for_a_new_fully_applied_traffic_revision(self):
        subject = self.ns["Drill"](self.state, "fake", "demo-cohort-1234567890abcd")
        active = {"state": "active", "serving_gateways": 2, "applied_gateways": 2,
                  "pending_gateways": 0, "stale_gateways": 0, "desired_revision": 7}
        waiting = {**active, "desired_revision": 8, "state": "pending",
                   "applied_gateways": 1, "pending_gateways": 1}
        final = {**active, "desired_revision": 8}
        with patch.object(subject, "owned"), patch.object(subject, "g"), \
                patch.object(subject, "deployment", return_value={"status": "live"}), \
                patch.object(subject, "weights", return_value=(75, 25)), \
                patch.object(subject, "policy", side_effect=[active, active, waiting, final]), \
                patch("time.sleep"):
            self.assertEqual(subject.split("app", "old", "new", 25), 8)
        self.assertTrue((self.state / "convergence-25.json").is_file())

    def test_sample_retries_only_a_missing_response(self):
        from urllib.error import URLError
        probe = self.ns["sample_response"]
        with patch.dict(probe.__globals__, {"http": unittest.mock.Mock(side_effect=[
            URLError("timeout"), (200, {"revision": "v2"})
        ])}):
            self.assertEqual(probe("https://fixture.invalid/checkout", "test-key"), (200, {"revision": "v2"}))
            self.assertEqual(probe.__globals__["http"].call_count, 2)
        with patch.dict(probe.__globals__, {"http": unittest.mock.Mock(return_value=(503, {}))}):
            self.assertEqual(probe("https://fixture.invalid/checkout", "test-key"), (503, {}))
            self.assertEqual(probe.__globals__["http"].call_count, 1)
        with patch.dict(probe.__globals__, {"http": unittest.mock.Mock(side_effect=URLError("timeout"))}):
            with self.assertRaises(self.ns["Inconclusive"]):
                probe("https://fixture.invalid/checkout", "test-key")
            self.assertEqual(probe.__globals__["http"].call_count, 2)

    def test_token_is_not_sent_to_the_public_fixture(self):
        with self.assertRaisesRegex(RuntimeError, "outside Gregale"):
            self.ns["http"]("https://demo-cohort-1234567890abcd.gregale.app/checkout", token="fake")

    def test_guest_marker_comes_from_the_app(self):
        source = self.state / "app" / "server.py"
        for version in ("v1", "v2"):
            (source.parent / "version.txt").write_text(version + "\n", encoding="utf-8")
            app = runpy.run_path(str(source))
            self.assertEqual(app["VERSION"], version)


if __name__ == "__main__":
    unittest.main()
