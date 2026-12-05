#!/usr/bin/env python3
"""Bounded single-message replay against a fresh disposable Gregale app."""

import argparse
from contextlib import closing
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import sqlite3
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener
from uuid import UUID

SLUG = re.compile(r"dlq-demo-[0-9a-f]{16}")
ROW_ID = re.compile(r"[0-9a-f]{32}")
API = "https://api.gregale.dev"


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


class NoRedirects(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


class HTTP:
    def __init__(self, token):
        self.token = token
        self.opener = build_opener(NoRedirects())

    def __call__(self, method, path, expected, body=None, key=None):
        headers = {"Authorization": f"Bearer {self.token}", "Accept": "application/json"}
        if key:
            headers["Idempotency-Key"] = key
        raw = None if body is None else json.dumps(body).encode()
        if raw is not None:
            headers["Content-Type"] = "application/json"
        request = Request(API + path, data=raw, headers=headers, method=method)
        try:
            with self.opener.open(request, timeout=12) as res:
                require(res.status == expected, f"{method} {path}: unexpected HTTP {res.status}")
                content = res.read(1_048_577)
                require(len(content) <= 1_048_576, f"{method} {path}: response too large")
                return json.loads(content) if content else None
        except HTTPError as exc:
            # Do not echo payloads, receipt tokens, response bodies, or credentials.
            raise RuntimeError(f"{method} {path}: HTTP {exc.code}") from None
        except (URLError, TimeoutError):
            raise RuntimeError(f"{method} {path}: network failure; inspect before retrying") from None


def record_export(db_path, export_id):
    csv = "export_id,status\n" + export_id + ",complete\n"
    sha = hashlib.sha256(csv.encode()).hexdigest()
    with closing(sqlite3.connect(db_path, timeout=3)) as db, db:
        db.execute("CREATE TABLE IF NOT EXISTS exports (id TEXT PRIMARY KEY, csv TEXT NOT NULL, sha256 TEXT NOT NULL)")
        cursor = db.execute(
            "INSERT INTO exports VALUES (?, ?, ?) ON CONFLICT(id) DO NOTHING",
            (export_id, csv, sha),
        )
        row = db.execute("SELECT csv, sha256 FROM exports WHERE id=?", (export_id,)).fetchone()
        require(row == (csv, sha), "stored export does not match the deterministic result")
        return {"created": cursor.rowcount == 1, "sha256": sha}


def wait_for(check, label, timeout=25):
    end = time.monotonic() + timeout
    while True:
        result = check()
        if result is not None:
            return result
        require(time.monotonic() < end, f"timed out waiting for {label}")
        time.sleep(0.5)


def run(api, slug, app_id, state, nonce):
    require(SLUG.fullmatch(slug), "expected a fresh dlq-demo-<16 lowercase hex> app")
    expected_id = UUID(app_id)
    base = f"/v1/apps/{slug}"
    queues = base + "/queues"

    def inspect_app():
        actual = api("GET", base, 200)
        require(
            actual.get("slug") == slug and UUID(actual["id"]) == expected_id
            and actual.get("visibility") == "internal" and not actual.get("project_id"),
            "app does not match the expected standalone internal disposable app",
        )

    def dead():
        page = api("GET", queues + "/dead_letter?limit=5", 200)
        require(page.get("app_slug") == slug and not page.get("next_before"), "unexpected dead-letter page")
        rows = page["messages"]
        result = {row["id"]: row for row in rows}
        require(len(result) == len(rows), "duplicate dead-letter IDs")
        return result

    inspect_app()
    require(api("GET", base + "/queue-bindings?include_retired=true", 200) == [], "app already has queue bindings")
    require(dead() == {}, "app already has dead letters")
    state.mkdir(mode=0o700)
    db = state / "exports.sqlite3"
    events = state / "receipts.ndjson"

    def log(item):
        with events.open("a", encoding="utf-8") as handle:
            handle.write(json.dumps(item, sort_keys=True) + "\n")
            handle.flush()
            os.fsync(handle.fileno())

    queue = f"exports-{nonce}"
    work_path = f"{queues}/{queue}/leases"
    expected_payloads = [
        {"export_id": f"export-{nonce}-target"},
        {"export_id": f"export-{nonce}-control"},
    ]
    log({"app": slug, "app_id": expected_id.hex, "queue": queue})
    binding = api("POST", base + "/queue-bindings", 201, {
        "name": queue,
        "queue_name": queue,
        "mode": "pull",
        "workload_class": "worker",
        "enabled": True,
        "max_concurrency": 1,
    }, key=f"dlq-{nonce}-binding")
    require(binding.get("queue_name") == queue and binding.get("mode") == "pull"
            and binding.get("enabled") is True and ROW_ID.fullmatch(binding.get("id", ""))
            and UUID(binding["app_id"]) == expected_id,
            "unexpected pull binding")
    log({"binding_id": binding["id"]})
    row_ids = []
    for payload in expected_payloads:
        row = api("POST", queues + "/send", 201, {
            "queue_name": queue,
            "payload": payload,
            "retry_policy": {"max_attempts": 1},
        }, key=f"dlq-{payload['export_id']}-send")
        rid = row["id"]
        require(ROW_ID.fullmatch(rid) and rid not in row_ids
                and row.get("queue_binding_id") == binding["id"], "unexpected enqueue receipt")
        row_ids.append(rid)
        log({"enqueued_id": rid, **payload})

    candidates = dict(zip(row_ids, expected_payloads))
    target, control = row_ids

    def lease(expected_rows):
        def lookup():
            items = api("POST", work_path, 200, {"max_messages": 1, "wait_seconds": 1})["messages"]
            if not items:
                return None
            require(len(items) == 1, "expected one lease")
            item = items[0]
            require(item["id"] in expected_rows and item["payload"] == candidates[item["id"]]
                    and item["attempt"] == 1 and item.get("receipt"), "unexpected lease; not settling it")
            return item
        return wait_for(lookup, "an expected lease")

    def settle(item, action, error=None):
        receipt = item["receipt"]
        body = {"receipts": [receipt]}
        if error:
            body["error"] = error
        result = api("POST", work_path + ":" + action, 200, body)
        require(result.get("succeeded") == [receipt] and result.get("failed") == [],
                f"{action} was not applied to the receipt")
        log({"settled_id": item["id"], "kind": action, "error": error})

    unhandled = set(candidates)
    error_by_row = {}
    for _ in row_ids:
        item = lease(unhandled)
        rid = item["id"]
        if rid == target:
            original_receipt = item["receipt"]
            first = record_export(db, candidates[target]["export_id"])
            require(first["created"], "target export was not new")
            error = "synthetic failure after durable export"
        else:
            error = "synthetic failure before export"
        settle(item, "nack", error)
        error_by_row[rid] = error
        unhandled.remove(rid)

    def both_dead():
        rows = dead()
        require(set(rows) <= set(candidates), "unexpected unrelated dead letter")
        if set(rows) != set(candidates):
            return None
        for rid, row in rows.items():
            require(row.get("attempts") == 1 and row.get("last_error") == error_by_row[rid]
                    and json.loads(row["payload"]) == candidates[rid], "wrong original dead letter")
        return rows

    observed = wait_for(both_dead, "both exact dead letters")
    inspect_app()
    api("POST", queues + f"/dead_letter/{target}/replay", 202, key=f"dlq-{nonce}-replay")
    log({"replay_accepted_id": target})
    item = lease({target})
    require(item["receipt"] != original_receipt, "replayed lease did not get a fresh receipt")
    again = record_export(db, candidates[target]["export_id"])
    require(again == {"created": False, "sha256": first["sha256"]}, "replay changed the export")
    settle(item, "ack")
    remaining = dead()
    require(remaining == {control: observed[control]}, "control dead letter changed or target remained")

    with closing(sqlite3.connect(db)) as conn:
        rows = conn.execute("SELECT id, sha256 FROM exports").fetchall()
    require(rows == [(candidates[target]["export_id"], first["sha256"])], "unexpected export rows")
    result = {"replayed_id": target, "acknowledged_id": target, "untouched_id": control,
              "durable_exports": len(rows), "sha256": first["sha256"]}
    log(result)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--app", required=True, help="fresh dlq-demo-<16 hex> standalone internal app")
    parser.add_argument("--app-id", required=True, help="exact app ID from creation")
    parser.add_argument("--state", required=True, type=Path, help="new private local directory")
    args = parser.parse_args()
    token = os.environ.get("GREGALE_TOKEN")
    if not token:
        parser.error("GREGALE_TOKEN is required")
    try:
        print(json.dumps(run(HTTP(token), args.app, args.app_id, args.state, secrets.token_hex(6)), sort_keys=True))
    except (RuntimeError, KeyError, ValueError, TypeError, OSError, sqlite3.Error) as exc:
        print(f"Drill stopped. Inspect the disposable app and local receipts before another attempt: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
