import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import demo

IDS = [f"00000000-0000-4000-8000-{i:012d}" for i in range(1, 6)]
SLUG = "phoenix-demo-0123456789abcdef"

class FakeAPI:
    def __init__(self):
        self.calls = []
        self.binding_reads = {key: 0 for key in demo.BINDINGS}
        self.app_present = True
        self.db_present = True
        self.collision = False
        self.wrong_app = False
        self.wrong_scope = False
        self.wrong_db = False
        self.stuck = False

    def binding(self, key, state):
        id_ = IDS[2+list(demo.BINDINGS).index(key)]
        return {"id":id_, "app_id":IDS[0], "database_id":IDS[1], "scope":"other" if self.wrong_scope else "default",
                "environment_key":key, "access":demo.BINDINGS[key], "state":state}

    def __call__(self, method, path, body=None, *, expected=(200,)):
        self.calls.append((method, path, body, expected))
        app = {"id":IDS[4] if self.wrong_app else IDS[0], "slug":SLUG, "max_concurrency":1,
               "websocket_enabled":True, "url":f"https://{SLUG}.gregale.dev"}
        db = {"id":IDS[4] if self.wrong_db else IDS[1], "name":SLUG+"-db", "state":"ready"}
        if method == "POST" and path == "/v1/apps":
            if self.collision:
                self.assert_created_only(expected)
                raise RuntimeError("HTTP 409 conflict")
            assert body["slug"] == SLUG and expected == (201,)
            assert body["require_authn"] is True
            return 201, app
        if method == "POST" and path == "/v1/postgres/databases":
            assert body["name"] == SLUG+"-db" and expected == (201,)
            return 201, db
        if method == "POST" and path == "/v1/postgres/databases/"+IDS[1]+"/bindings":
            return 201, self.binding(body["environment_key"], "pending")
        if method == "GET" and path == "/v1/apps/"+SLUG:
            return (200, app) if self.app_present else (404, {})
        if method == "GET" and path == "/v1/postgres/databases/"+IDS[1]:
            return (200, db) if self.db_present else (404, {})
        if method == "GET" and path.startswith("/v1/postgres/bindings/"):
            key = list(demo.BINDINGS)[IDS[2:4].index(path.rsplit("/",1)[-1])]
            self.binding_reads[key] += 1
            return 200, self.binding(key, "pending" if self.stuck or self.binding_reads[key]<2 else "ready")
        if method == "DELETE" and path == "/v1/apps/"+SLUG:
            self.app_present = False
            return 204, {}
        if method == "DELETE" and path == "/v1/postgres/databases/"+IDS[1]:
            self.db_present = False
            return 200, {**db,"state":"deleted"}
        raise AssertionError((method, path))

    @staticmethod
    def assert_created_only(expected):
        if expected != (201,):
            raise AssertionError("Existing app must never be accepted as freshly created.")

def fast_wait(read, label):
    time = [0]
    def sleep(n):
        time[0] += n
    return demo.wait_ready(read, label, timeout=6, now=lambda: time[0], sleep=sleep)

class DemoTests(unittest.TestCase):
    def prepare(self, api, save=lambda v: None):
        with patch.object(demo.secrets, "token_hex", return_value=SLUG.removeprefix("phoenix-demo-")):
            return demo.prepare(api, save, fast_wait)

    def test_create_conflict_stops_before_binding_or_public_deploy(self):
        api = FakeAPI()
        api.collision = True
        writes = []
        with self.assertRaisesRegex(RuntimeError, "409"):
            self.prepare(api, lambda v: writes.append(dict(v)))
        self.assertEqual(len(api.calls), 1)
        self.assertNotIn("app_id", writes[-1])

    def test_prepare_polls_both_exact_pending_bindings_until_ready(self):
        api = FakeAPI()
        record = self.prepare(api)
        self.assertEqual(record["bindings"], dict(zip(demo.BINDINGS,IDS[2:4])))
        self.assertEqual(list(api.binding_reads.values()), [2,2])
        self.assertEqual(demo.deploy_guard(api, record, fast_wait), f"{SLUG}.gregale.dev")

    def test_deploy_guard_refuses_to_continue_with_pending_or_wrong_binding(self):
        for cause in ("stuck", "wrong_scope"):
            with self.subTest(cause=cause):
                api = FakeAPI()
                record = self.prepare(api)
                setattr(api, cause, True)
                with self.assertRaisesRegex(RuntimeError, "never became ready|binding identity"):
                    demo.deploy_guard(api, record, fast_wait)

    def test_app_replacement_prevents_deploy_and_cleanup(self):
        api = FakeAPI()
        record = self.prepare(api)
        api.wrong_app = True
        with self.assertRaisesRegex(RuntimeError, "App identity changed"):
            demo.deploy_guard(api, record, fast_wait)
        with self.assertRaisesRegex(RuntimeError, "App identity changed"):
            demo.cleanup(api, record, authorized=True)
        self.assertFalse(any(method == "DELETE" for method, *_ in api.calls))

    def test_wrong_database_stops_teardown_before_deleting_app(self):
        api = FakeAPI()
        record = self.prepare(api)
        api.wrong_db = True
        with self.assertRaisesRegex(RuntimeError, "Database identity"):
            demo.cleanup(api, record, authorized=True)
        self.assertFalse(any(method == "DELETE" for method, *_ in api.calls))

    def test_cleanup_requires_yes_and_never_purges(self):
        api = FakeAPI()
        record = self.prepare(api)
        with self.assertRaisesRegex(RuntimeError, "Pass --yes"):
            demo.cleanup(api, record)
        demo.cleanup(api, record, authorized=True)
        deleted = [path for method, path, *_ in api.calls if method=="DELETE"]
        self.assertEqual(deleted, ["/v1/apps/"+SLUG,"/v1/postgres/databases/"+IDS[1]])

    def test_receipt_is_private_and_retains_confirmed_ids_when_quota_blocks_setup(self):
        api = FakeAPI()
        def call(method,path,body=None,**kw):
            if method == "POST" and path == "/v1/postgres/databases":
                raise RuntimeError("HTTP 403 managed_postgres_quota_exceeded")
            return api(method,path,body,**kw)
        with tempfile.TemporaryDirectory() as d:
            path = Path(d)/"receipt.json"
            with self.assertRaisesRegex(RuntimeError, "quota_exceeded"):
                self.prepare(call, lambda v: demo.write_receipt(path,v))
            saved = json.loads(path.read_text())
            self.assertEqual(saved["app_id"],IDS[0])
            self.assertNotIn("database_id",saved)
            self.assertEqual(path.stat().st_mode & 0o777,0o600)
            demo.cleanup(api,saved,authorized=True)
            self.assertEqual([x[1] for x in api.calls if x[0]=="DELETE"],["/v1/apps/"+SLUG])

if __name__ == "__main__":
    unittest.main()
