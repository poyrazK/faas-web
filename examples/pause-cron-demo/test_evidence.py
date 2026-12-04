import contextlib
import datetime as dt
import importlib.util
import io
import json
import pathlib
import threading
import unittest
import urllib.error
import urllib.request
from unittest.mock import patch

from evidence import verify

SOURCE = pathlib.Path(__file__).parent / "app/app.py"
spec = importlib.util.spec_from_file_location("cron_fixture", SOURCE)
fixture = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fixture)


def moment(seconds):
    return dt.datetime.fromtimestamp(seconds, dt.timezone.utc).isoformat()


def receipt(i, start, finish, scheduled=None):
    return {
        "id": i,
        "source": "cron",
        "app_id": "app",
        "method": "POST",
        "path": "/reconcile",
        "state": "completed",
        "completed_at": moment(finish + 1),
        "scheduled_at": moment(scheduled) if scheduled is not None else None,
        "result": {"fixture": "pause-cron-demo", "invocation_id": i,
                   "started_at": moment(start), "finished_at": moment(finish)},
    }


class EvidenceTests(unittest.TestCase):
    def setUp(self):
        self.before = receipt("first", 62, 84)
        self.after = receipt("second", 246, 268, 240)

    def proof(self, ps=65, pa=68, rs=188, ra=192, old=None, new=None):
        verify(self.before, self.after, ps, pa, rs, ra,
               old if old is not None else ["first"],
               new if new is not None else ["first", "second"])

    def test_pass(self):
        self.proof()

    def test_reject_finish_before_ack(self):
        self.before["result"]["finished_at"] = moment(66)
        with self.assertRaisesRegex(ValueError, "throughout"):
            self.proof()

    def test_reject_not_observed_at_start(self):
        self.before["result"]["started_at"] = moment(66)
        with self.assertRaisesRegex(ValueError, "throughout"):
            self.proof()

    def test_reject_no_two_ticks(self):
        with self.assertRaisesRegex(ValueError, "whole scheduled ticks"):
            self.proof(rs=179, ra=179.5)

    def test_reject_replayed_tick(self):
        self.after["scheduled_at"] = moment(120)
        with self.assertRaisesRegex(ValueError, "first new tick"):
            self.proof()

    def test_reject_second_run_already_in_paused_snapshot(self):
        with self.assertRaisesRegex(ValueError, "first run throughout"):
            self.proof(old=["first", "unexpected"], new=["second", "unexpected", "first"])

    def test_reject_another_run(self):
        with self.assertRaisesRegex(ValueError, "unexpected runs"):
            self.proof(new=["second", "sneaky-replay", "first"])

    def test_reject_ambiguous_enable(self):
        with self.assertRaisesRegex(ValueError, "ambiguous"):
            self.proof(rs=238, ra=239)

    def test_reject_wrong_receipt(self):
        self.after["source"] = "replay"
        with self.assertRaisesRegex(ValueError, "app-owned"):
            self.proof()


class HandlerTests(unittest.TestCase):
    def setUp(self):
        self.server = fixture.ThreadingHTTPServer(("127.0.0.1", 0), fixture.Handler)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.url = f"http://127.0.0.1:{self.server.server_port}"
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.thread.join, 2)
        self.addCleanup(self.server.shutdown)

    def test_health(self):
        with urllib.request.urlopen(self.url + "/healthz", timeout=3) as response:
            self.assertEqual((response.status, json.load(response)),
                             (200, {"fixture": "pause-cron-demo", "ready": True}))

    def test_noncron_refused(self):
        request = urllib.request.Request(self.url + "/reconcile", method="POST")
        with self.assertRaises(urllib.error.HTTPError) as error:
            urllib.request.urlopen(request, timeout=3)
        self.assertEqual(error.exception.code, 403)
        error.exception.close()

    def test_valid_scheduler_fixture(self):
        marker = "1" * 32
        request = urllib.request.Request(self.url + "/reconcile", method="POST", headers={
            "X-Faas-Invocation-Id": marker, "X-Faas-Invocation-Source": "cron",
        })
        stdout = io.StringIO()
        # Test exact response and marker, not the wait semantics of a real scheduler.
        with patch.object(fixture, "DURATION_SECONDS", 0), contextlib.redirect_stdout(stdout):
            with urllib.request.urlopen(request, timeout=3) as response:
                self.assertEqual(response.status, 200)
                payload = json.load(response)
        self.assertEqual(payload["invocation_id"], marker)
        self.assertLessEqual(payload["started_at"], payload["finished_at"])
        self.assertEqual(stdout.getvalue(), f"pause-cron-start id={marker}\n")
