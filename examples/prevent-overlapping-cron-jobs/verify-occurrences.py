#!/usr/bin/env python3
"""Check one command cron's occurrence page for run -> overlap skip -> run."""

import json
import sys
from datetime import datetime, timedelta, timezone


def instant(value):
    if not isinstance(value, str):
        raise ValueError("Missing timestamp")
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        raise ValueError("Expected a timezone in timestamp")
    return parsed.astimezone(timezone.utc)


def match(page):
    ticks = sorted(page["occurrences"], key=lambda row: instant(row["scheduled_for"]))
    for first, skip, last in zip(ticks, ticks[1:], ticks[2:]):
        a, b, c = (instant(row["scheduled_for"]) for row in (first, skip, last))
        if b - a != timedelta(minutes=1) or c - b != timedelta(minutes=1):
            continue
        if len({row.get("id") for row in (first, skip, last)}) != 3 or not all(
            row.get("id") for row in (first, skip, last)
        ):
            continue
        if not all(
            row.get("schedule_revision") == first.get("schedule_revision")
            and isinstance(row.get("schedule_revision"), int)
            and (row.get("schedule_policy") or {}).get("version") == 1
            and row["schedule_policy"].get("overlap") == "skip"
            for row in (first, skip, last)
        ):
            continue
        if not (
            first.get("status") == last.get("status") == "succeeded"
            and skip.get("status") == "skipped_overlap"
            and skip.get("blocking_occurrence_id") == first["id"]
            and not any(skip.get(key) for key in ("app_task_id", "job_run_id", "invocation_id"))
            and first.get("app_task_id")
            and last.get("app_task_id")
            and first["app_task_id"] != last["app_task_id"]
        ):
            continue
        try:
            began, finished = (instant(first.get(key)) for key in ("started_at", "finished_at"))
            next_began, next_finished = (instant(last.get(key)) for key in ("started_at", "finished_at"))
        except ValueError:
            continue
        if not a <= began <= b < finished <= next_began <= next_finished or next_began < c:
            continue
        return [row["scheduled_for"] for row in (first, skip, last)]
    return None


def main():
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python3 verify-occurrences.py OCCURRENCES_JSON")
    try:
        with open(sys.argv[1], encoding="utf-8") as handle:
            result = match(json.load(handle))
    except (OSError, ValueError, TypeError, AttributeError, KeyError) as exc:
        raise SystemExit(f"Invalid occurrence evidence: {exc}") from None
    if not result:
        raise SystemExit("No successful run -> blocked overlap -> successful run found")
    print(json.dumps(dict(first=result[0], skipped=result[1], next=result[2])))


if __name__ == "__main__":
    main()
