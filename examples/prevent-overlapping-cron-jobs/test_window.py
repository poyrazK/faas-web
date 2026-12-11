from datetime import datetime
import importlib.util
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

spec = importlib.util.spec_from_file_location(
    "plan_window", Path(__file__).with_name("plan-window.py")
)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class WindowTest(unittest.TestCase):
    def plan(self, iso):
        return module.plan_window(datetime.fromisoformat(iso))

    def test_three_consecutive_calendar_minutes(self):
        result = self.plan("2026-12-05T15:20:59+00:00")
        self.assertEqual(result["schedule"], "22,23,24 15 5 12 *")
        self.assertEqual(result["timezone"], "UTC")
        self.assertEqual(result["ticks"][0], "2026-12-05T15:22:00+00:00")
        self.assertEqual(result["last_start_before"], "2026-12-05T15:24:45+00:00")

    def test_rolls_into_next_hour_instead_of_widening_window(self):
        self.assertEqual(
            self.plan("2026-12-05T15:56:40+00:00")["schedule"], "0,1,2 16 5 12 *"
        )

    def test_rolls_into_next_year_using_utc_date(self):
        self.assertEqual(
            self.plan("2027-01-01T02:57:50+03:00")["schedule"], "0,1,2 0 1 1 *"
        )

    def test_rejects_naive_clock(self):
        with self.assertRaises(ValueError):
            self.plan("2026-12-05T15:20:00")

    def test_command_works_only_inside_planned_window(self):
        plan = self.plan("2026-12-05T15:20:59+00:00")
        start = int(datetime.fromisoformat(plan["ticks"][0]).timestamp())
        close = int(datetime.fromisoformat(plan["last_start_before"]).timestamp())
        with tempfile.TemporaryDirectory() as tmp:
            for name, script in {
                "date": '#!/bin/sh\nprintf "%s\\n" "$TEST_EPOCH"\n',
                "sleep": '#!/bin/sh\n[ "$1" = 75 ] || exit 1\nprintf "did-work\\n"\n',
            }.items():
                path = Path(tmp, name)
                path.write_text(script)
                path.chmod(0o700)
            for timestamp, should_work in (
                (start - 1, False),
                (start, True),
                (close - 1, True),
                (close, False),
                (close + 365 * 86400, False),
            ):
                with self.subTest(timestamp=timestamp):
                    result = subprocess.run(
                        ["/bin/sh", "-c", plan["command"]],
                        env={**os.environ, "PATH": tmp, "TEST_EPOCH": str(timestamp)},
                        check=True,
                        capture_output=True,
                        text=True,
                    )
                    self.assertEqual(
                        result.stdout,
                        "did-work\noverlap-drill-finished\n"
                        if should_work
                        else "overlap-drill-outside-window\n",
                    )
