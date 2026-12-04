from collections import deque
import os
from pathlib import Path
import signal
import stat
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

import resources as r

ACCOUNT = "1" * 32
APP = "2" * 32
CRON = "3" * 32
OTHER = "4" * 32
SLUG = "dot-pause-cron-" + "a" * 14
APP_ROUTE = "/v1/apps/" + SLUG
CRON_ROUTE = "/v1/crons/" + CRON
ABSENT = (404, {"code": "not_found"})


def mkrow(phase):
    return {"version": 1, "account_id": ACCOUNT, "slug": SLUG,
            "app_id": None if phase == "app_pending" else APP,
            "cron_id": CRON if phase == "cron_owned" else None, "phase": phase,
            "app_delete_accepted": False, "cron_delete_accepted": False}


class API:
    def __init__(self, **changes):
        self.calls = []
        self.account = ACCOUNT
        self.app = {"id": APP, "slug": SLUG, "type": "app", "require_authn": True,
                    "public_auth": {"mode": "internal_only"}}
        self.cron = dict(r.CRON, id=CRON, app_id=APP, enabled=True)
        self.overrides = {option: deque(value) for option, value in changes.items()}

    def __call__(self, method, route, payload=None):
        self.calls.append((method, route))
        key = method + " " + route
        if key in self.overrides and self.overrides[key]:
            value = self.overrides[key].popleft()
            if isinstance(value, Exception):
                raise value
            return value
        if key == "GET /v1/account":
            return 200, {"id": self.account}
        if key == "GET " + APP_ROUTE:
            return (200, self.app) if self.app else ABSENT
        if key == "GET " + CRON_ROUTE:
            return (200, self.cron) if self.cron else ABSENT
        if key == "DELETE " + CRON_ROUTE:
            self.cron = None
            return 204, {}
        if key == "DELETE " + APP_ROUTE:
            self.app = None
            return 204, {}
        raise AssertionError(key)

    def deletes(self):
        return [route for method, route in self.calls if method == "DELETE"]


class ResourceTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name) / "receipt"
        self.path.mkdir(mode=0o700)

    def place(self, phase):
        r.save(self.path, mkrow(phase))

    def test_app_intent_exists_privately_before_create(self):
        def call(method, route, payload):
            self.assertEqual((method, route), ("POST", "/v1/apps"))
            row = r.read(self.path)
            self.assertEqual(row["phase"], "app_pending")
            self.assertIsNone(row["app_id"])
            self.assertEqual(payload["slug"], row["slug"])
            self.assertEqual(stat.S_IMODE((self.path / "receipt.json").stat().st_mode), 0o600)
            return 201, dict(API().app, slug=row["slug"])
        row = r.reserve_app(self.path, ACCOUNT, call)
        self.assertEqual(r.read(self.path), row)
        self.assertEqual(row["phase"], "app_owned")
        self.assertNotIn("require_authn", row)

    def test_lost_app_response_leaves_pending_and_no_mutation(self):
        with self.assertRaises(TimeoutError):
            r.reserve_app(self.path, ACCOUNT, lambda *_: (_ for _ in ()).throw(TimeoutError()))
        api = API()
        with self.assertRaisesRegex(r.Unsafe, "app_pending"):
            r.clean(self.path, api)
        self.assertEqual(api.calls, [])

    def test_cron_create_response_lost_removes_only_the_confirmed_app(self):
        self.place("app_owned")
        original = API()
        def call(method, route, payload):
            if (method, route) == ("POST", "/v1/crons"):
                row = r.read(self.path)
                self.assertEqual(row["phase"], "cron_pending")
                self.assertIsNone(row["cron_id"])
                self.assertEqual(payload["app_id"], APP)
                raise TimeoutError()
            return original(method, route, payload)
        with self.assertRaises(TimeoutError):
            r.reserve_cron(self.path, call)
        api = API()
        with self.assertRaisesRegex(r.Unsafe, "Exact app removal verified"):
            r.clean(self.path, api)
        self.assertEqual(api.deletes(), [APP_ROUTE])
        self.assertFalse(any(route.startswith("/v1/crons") for _, route in api.calls))
        row = r.read(self.path)
        self.assertTrue(row["app_delete_accepted"])
        self.assertFalse(row["cron_delete_accepted"])
        self.assertEqual(row["phase"], "cron_pending")
        api.calls.clear()
        with self.assertRaisesRegex(r.Unsafe, "Cron deletion remains unverified"):
            r.clean(self.path, api)
        self.assertEqual(api.deletes(), [])

    def test_pending_cron_never_bypasses_app_identity_check(self):
        self.place("cron_pending")
        api = API()
        api.app["id"] = OTHER
        with self.assertRaisesRegex(r.Unsafe, "identity mismatch"):
            r.clean(self.path, api)
        self.assertEqual(api.deletes(), [])

    def test_matching_cron_ack_records_exact_id(self):
        self.place("app_owned")
        api = API(**{"POST /v1/crons": [(201, API().cron)]})
        self.assertEqual(r.reserve_cron(self.path, api), CRON)
        self.assertEqual(r.read(self.path), mkrow("cron_owned"))

    def test_cleanup_app_owned_before_cron(self):
        self.place("app_owned")
        api = API()
        r.clean(self.path, api)
        self.assertEqual(api.deletes(), [APP_ROUTE])
        self.assertIsNotNone(api.cron)  # not attached or addressed by this receipt
        self.assertEqual(r.read(self.path)["phase"], "closed")

    def test_exact_cleanup_then_noop(self):
        self.place("cron_owned")
        api = API()
        r.clean(self.path, api)
        self.assertEqual(api.deletes(), [CRON_ROUTE, APP_ROUTE])
        api.calls.clear()
        r.clean(self.path, api)
        self.assertEqual(api.calls, [])

    def test_account_app_and_cron_mismatch_never_delete(self):
        self.place("cron_owned")
        for field in ("account", "app", "cron"):
            with self.subTest(field=field):
                api = API()
                if field == "account":
                    api.account = OTHER
                elif field == "app":
                    api.app["id"] = OTHER
                else:
                    api.cron["app_id"] = OTHER
                with self.assertRaisesRegex(r.Unsafe, "identity"):
                    r.clean(self.path, api)
                self.assertEqual(api.deletes(), [])

    def test_unconfirmed_cron_absence_never_delete_app(self):
        self.place("cron_owned")
        api = API(**{"GET " + CRON_ROUTE: [(404, {"code": "other"})]})
        with self.assertRaisesRegex(r.Unsafe, "could not verify"):
            r.clean(self.path, api)
        self.assertEqual(api.deletes(), [])

    def test_masked_app_404_blocks_all_deletes(self):
        self.place("cron_owned")
        api = API(**{"GET " + APP_ROUTE: [ABSENT]})
        with self.assertRaisesRegex(r.Unsafe, "absence is inconclusive"):
            r.clean(self.path, api)
        self.assertEqual(api.deletes(), [])

    def test_unacknowledged_cron_404_does_not_prevent_exact_app_removal(self):
        for method in ("GET", "DELETE"):
            with self.subTest(method=method):
                self.place("cron_owned")
                api = API(**{method + " " + CRON_ROUTE: [ABSENT]})
                with self.assertRaisesRegex(r.Unsafe, "Cron deletion remains unverified"):
                    r.clean(self.path, api)
                self.assertEqual(api.deletes(),
                                 [APP_ROUTE] if method == "GET" else [CRON_ROUTE, APP_ROUTE])
                row = r.read(self.path)
                self.assertTrue(row["app_delete_accepted"])
                self.assertFalse(row["cron_delete_accepted"])
                self.assertEqual(row["phase"], "cron_owned")

    def test_rerun_after_cron_delete_committed_but_response_was_lost(self):
        self.place("cron_owned")
        api = API()

        def lost_ack(method, route, payload=None):
            result = api(method, route, payload)
            if (method, route) == ("DELETE", CRON_ROUTE):
                raise r.Unsafe("response lost after delete committed")
            return result

        with self.assertRaisesRegex(r.Unsafe, "response lost"):
            r.clean(self.path, lost_ack)
        self.assertIsNone(api.cron)
        self.assertIsNotNone(api.app)
        with self.assertRaisesRegex(r.Unsafe, "Cron deletion remains unverified"):
            r.clean(self.path, api)
        self.assertIsNone(api.app)
        self.assertEqual(api.deletes(), [CRON_ROUTE, APP_ROUTE])
        api.calls.clear()
        with self.assertRaisesRegex(r.Unsafe, "Cron deletion remains unverified"):
            r.clean(self.path, api)
        self.assertEqual(api.deletes(), [])

    def test_cleanup_retries_partial_resources(self):
        self.place("cron_owned")
        api = API(**{"DELETE " + APP_ROUTE: [(503, {})]})
        with self.assertRaisesRegex(r.Unsafe, "HTTP 503"):
            r.clean(self.path, api)
        self.assertIsNone(api.cron)
        self.assertIsNotNone(api.app)
        self.assertEqual(r.read(self.path)["phase"], "cron_owned")
        r.clean(self.path, api)
        self.assertEqual(api.deletes(), [CRON_ROUTE, APP_ROUTE, APP_ROUTE])
        self.assertEqual(r.read(self.path)["phase"], "closed")

    def test_create_refuses_existing_and_private_lock(self):
        with self.assertRaises(FileExistsError):
            r.directory(self.path, create=True)
        with r.lock(self.path, create=True):
            with self.assertRaisesRegex(r.Unsafe, "still running"):
                with r.lock(self.path):
                    self.fail("acquired competing lock")

    def test_refuses_loose_permissions_and_symlinks(self):
        self.path.chmod(0o755)
        with self.assertRaisesRegex(r.Unsafe, "private"):
            r.directory(self.path)
        self.path.chmod(0o700)
        alias = Path(self.tmp.name) / "alias"
        alias.symlink_to(self.path)
        with self.assertRaisesRegex(r.Unsafe, "symlink"):
            r.directory(alias)

    def test_signal_during_cli_stops_worker_and_cleans_exact_app(self):
        # A subprocess isolates signal handlers from the unittest runner.
        source = """import os, signal, subprocess, sys, threading
from pathlib import Path
import resources as r
from test_resources import ACCOUNT, API, APP_ROUTE
path = Path(sys.argv[1])
api = API()
def fake(method, route, payload=None):
    if (method, route) == ('POST', '/v1/apps'):
        from test_resources import SLUG
        assert payload['slug'] == SLUG
        return 201, api.app
    return api(method, route, payload)
r.request = fake
r.secrets.token_hex = lambda n: 'a' * 14
actual = subprocess.Popen
def worker(*_args, **kwargs):
    proc = actual([sys.executable, '-c', 'import time; time.sleep(60)'], **kwargs)
    threading.Timer(.2, os.kill, args=(os.getpid(), signal.SIGINT)).start()
    return proc
r.subprocess.Popen = worker
with r.lock(path, create=True) as descriptor:
    result = r.run(path, descriptor)
assert result == 130, result
assert api.deletes() == [APP_ROUTE], api.deletes()
assert r.read(path)['phase'] == 'closed'
"""
        result = subprocess.run([sys.executable, "-c", source, str(self.path)],
                                env=dict(os.environ, PYTHONDONTWRITEBYTECODE="1"),
                                timeout=12, capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)
