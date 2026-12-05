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

    def test_no_cleanup_of_app_without_exact_creation_receipt(self):
        subject = self.ns["Drill"](self.state, "fake", "demo-cohort-1234567890abcd")
        with patch.object(subject, "api", return_value=(200, {"id": "foreign"})) as api:
            with self.assertRaisesRegex(RuntimeError, "nothing was deleted"):
                subject.cleanup()
            self.assertEqual([c.args[0] for c in api.call_args_list], ["GET"])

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
