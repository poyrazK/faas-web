import copy
import importlib.util
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location(
    "verify_occurrences", Path(__file__).with_name("verify-occurrences.py")
)
verify = importlib.util.module_from_spec(spec)
spec.loader.exec_module(verify)


def page():
    common = {"schedule_revision": 1, "schedule_policy": {"version": 1, "overlap": "skip"}}
    return {
        "occurrences": [
            dict(common, id="third", scheduled_for="2026-12-05T14:02:00Z",
                 status="succeeded", app_task_id="second-task",
                 started_at="2026-12-05T14:02:02Z", finished_at="2026-12-05T14:03:17Z"),
            dict(common, id="second", scheduled_for="2026-12-05T14:01:00Z",
                 status="skipped_overlap", blocking_occurrence_id="first"),
            dict(common, id="first", scheduled_for="2026-12-05T14:00:00Z",
                 status="succeeded", app_task_id="first-task",
                 started_at="2026-12-05T14:00:02Z", finished_at="2026-12-05T14:01:17Z"),
        ]
    }


class OccurrenceTest(unittest.TestCase):
    def test_exact_consecutive_receipts(self):
        self.assertEqual(
            verify.match(page()),
            ["2026-12-05T14:00:00Z", "2026-12-05T14:01:00Z", "2026-12-05T14:02:00Z"],
        )

    def test_incomplete_or_unrelated_evidence_fails(self):
        for index, changes in [
            (0, {"status": "queued"}),
            (0, {"scheduled_for": "2026-12-05T14:03:00Z"}),
            (0, {"app_task_id": "first-task"}),
            (1, {"blocking_occurrence_id": "another-cron"}),
            (1, {"status": "coalesced"}),
            (1, {"app_task_id": "overlapping-task"}),
            (1, {"schedule_revision": 2}),
            (2, {"schedule_policy": {"version": 1, "overlap": "allow"}}),
            (2, {"finished_at": "2026-12-05T14:00:58Z"}),
            (0, {"started_at": None}),
        ]:
            with self.subTest(index=index, changes=changes):
                data = copy.deepcopy(page())
                data["occurrences"][index].update(changes)
                self.assertIsNone(verify.match(data))
