import json
from pathlib import Path
import sqlite3
import tempfile
import unittest

from drill import record_export, run

SLUG = "dlq-demo-0011223344556677"
APP = "a" * 32
BINDING = "b" * 32
BASE = f"/v1/apps/{SLUG}"


class FakeQueue:
    """Only a local contract stub; it is not Gregale's queue implementation."""

    def __init__(self):
        self.app = {"id": APP, "slug": SLUG, "visibility": "internal"}
        self.rows = {}
        self.calls = []
        self.replayed = []
        self.leases = {}
        self.binding = None

    def __call__(self, method, path, expected, body=None, key=None):
        self.calls.append((method, path))
        if method == "GET":
            if path == BASE:
                return self.app
            if path == BASE + "/queue-bindings?include_retired=true":
                return [self.binding] if self.binding else []
            if path == BASE + "/queues/dead_letter?limit=5":
                return {
                    "app_slug": SLUG,
                    "messages": [
                        {"id": rid, "payload": json.dumps(row["payload"]), "attempts": row["attempt"],
                         "last_error": row["error"], "failed_at": "2026-12-04T00:00:00Z"}
                        for rid, row in self.rows.items() if row["status"] == "dead"
                    ],
                }
        if method == "POST" and path == BASE + "/queue-bindings":
            self.binding = {**body, "id": BINDING, "app_id": APP}
            return self.binding
        if method == "POST" and path == BASE + "/queues/send":
            if body["retry_policy"] != {"max_attempts": 1} or body["queue_name"] != self.binding["queue_name"]:
                raise AssertionError("unexpected send configuration")
            rid = f"{len(self.rows) + 1:032x}"
            self.rows[rid] = {"payload": body["payload"], "status": "pending", "attempt": 0}
            return {"id": rid, "queue_binding_id": BINDING}
        if method == "POST" and path.endswith("/leases"):
            pending = [(rid, row) for rid, row in self.rows.items() if row["status"] == "pending"]
            if not pending:
                return {"messages": []}
            rid, row = pending[0]
            token = f"synthetic-receipt-{rid}-{len(self.calls)}"
            self.leases[token] = rid
            row["status"] = "leased"
            row["attempt"] += 1
            return {"messages": [{"id": rid, "receipt": token, **row}]}
        if method == "POST" and (path.endswith(":nack") or path.endswith(":ack")):
            token, = body["receipts"]
            rid = self.leases.pop(token)
            row = self.rows[rid]
            if path.endswith(":nack"):
                row.update(status="dead", error=body["error"])
            else:
                row.update(status="completed")
            return {"succeeded": [token], "failed": []}
        if method == "POST" and path.endswith("/replay"):
            prefix = BASE + "/queues/dead_letter/"
            if not path.startswith(prefix) or expected != 202 or not key:
                raise AssertionError("unexpected replay API")
            rid = path.removeprefix(prefix).removesuffix("/replay")
            row = self.rows[rid]
            if row["status"] != "dead" or sum(r["status"] == "dead" for r in self.rows.values()) != 2:
                raise AssertionError("expected two dead letters before exact one-message replay")
            row.update(status="pending", attempt=0, error=None)
            self.replayed.append(rid)
            return None
        raise AssertionError(f"unexpected call: {method} {path}")


class DrillTest(unittest.TestCase):
    def test_replays_one_row_then_proves_durable_output(self):
        with tempfile.TemporaryDirectory() as tmp:
            state = Path(tmp) / "receipt"
            api = FakeQueue()
            result = run(api, SLUG, APP, state, "test")
            self.assertEqual(result["durable_exports"], 1)
            self.assertEqual(result["replayed_id"], result["acknowledged_id"])
            self.assertEqual(api.replayed, [result["replayed_id"]])
            self.assertEqual(api.rows[result["untouched_id"]]["status"], "dead")
            with sqlite3.connect(state / "exports.sqlite3") as db:
                self.assertEqual(db.execute("SELECT count(*) FROM exports").fetchone(), (1,))
            receipts = (state / "receipts.ndjson").read_text()
            self.assertNotIn("synthetic-receipt", receipts)
            self.assertEqual(len([x for x in receipts.splitlines() if "replay_accepted_id" in x]), 1)

    def test_mismatched_app_fails_without_writing(self):
        with tempfile.TemporaryDirectory() as tmp:
            state = Path(tmp) / "receipt"
            api = FakeQueue()
            with self.assertRaisesRegex(RuntimeError, "disposable app"):
                run(api, SLUG, "b" * 32, state, "test")
            self.assertEqual(api.calls, [("GET", BASE)])
            self.assertFalse(state.exists())

    def test_public_app_fails_without_mutating(self):
        with tempfile.TemporaryDirectory() as tmp:
            api = FakeQueue()
            api.app["visibility"] = "public"
            with self.assertRaisesRegex(RuntimeError, "disposable app"):
                run(api, SLUG, APP, Path(tmp) / "receipt", "test")
            self.assertEqual(api.calls, [("GET", BASE)])

    def test_existing_binding_fails_without_mutating(self):
        with tempfile.TemporaryDirectory() as tmp:
            api = FakeQueue()
            api.binding = {"id": BINDING}
            with self.assertRaisesRegex(RuntimeError, "already has queue bindings"):
                run(api, SLUG, APP, Path(tmp) / "receipt", "test")
            self.assertEqual(len(api.calls), 2)
            self.assertTrue(all(method == "GET" for method, _ in api.calls))

    def test_nack_response_with_failed_receipt_stops_before_replay(self):
        class FailedSettlement(FakeQueue):
            def __call__(self, method, path, expected, body=None, key=None):
                if path.endswith(":nack"):
                    return {"succeeded": [], "failed": [{"receipt": body["receipts"][0], "reason": "lease_expired"}]}
                return super().__call__(method, path, expected, body, key)

        with tempfile.TemporaryDirectory() as tmp:
            api = FailedSettlement()
            with self.assertRaisesRegex(RuntimeError, "nack was not applied"):
                run(api, SLUG, APP, Path(tmp) / "receipt", "test")
            self.assertEqual(api.replayed, [])

    def test_same_business_key_dedupes_after_connections_close(self):
        with tempfile.TemporaryDirectory() as tmp:
            db = Path(tmp) / "exports.sqlite3"
            initial = record_export(db, "stable")
            retried = record_export(db, "stable")
            self.assertTrue(initial["created"])
            self.assertFalse(retried["created"])
            self.assertEqual(initial["sha256"], retried["sha256"])

    def test_unexpected_existing_output_is_not_overwritten(self):
        with tempfile.TemporaryDirectory() as tmp:
            db = Path(tmp) / "exports.sqlite3"
            record_export(db, "stable")
            with sqlite3.connect(db) as conn:
                conn.execute("UPDATE exports SET csv='unexpected' WHERE id='stable'")
            with self.assertRaisesRegex(RuntimeError, "does not match"):
                record_export(db, "stable")
            with sqlite3.connect(db) as conn:
                row = conn.execute("SELECT csv FROM exports").fetchone()
            self.assertEqual(row, ("unexpected",))


if __name__ == "__main__":
    unittest.main()
