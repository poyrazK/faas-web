#!/usr/bin/env python3
"""Deterministic scorer for the remote MCP server hosting matrix.

Reads criteria.json and vendors.json, enforces complete citations and valid
scoring values (full=2, partial=1, none=0), computes leaderboard and
criterion breakdowns, and writes or verifies summary.json.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent
EXPECTED_CRITERIA_COUNT = 8
EXPECTED_VENDOR_COUNT = 8


def compute_summary(criteria_doc: dict[str, Any], vendors_doc: dict[str, Any]) -> dict[str, Any]:
    scoring: dict[str, int] = criteria_doc["scoring"]
    criteria: list[dict[str, str]] = criteria_doc["criteria"]
    vendors: dict[str, dict[str, Any]] = vendors_doc["vendors"]

    if len(criteria) != EXPECTED_CRITERIA_COUNT:
        raise SystemExit(
            f"Expected {EXPECTED_CRITERIA_COUNT} criteria, found {len(criteria)}"
        )
    if len(vendors) != EXPECTED_VENDOR_COUNT:
        raise SystemExit(
            f"Expected {EXPECTED_VENDOR_COUNT} vendors, found {len(vendors)}"
        )

    criterion_ids = [c["id"] for c in criteria]
    max_score = len(criteria) * scoring["full"]

    leaderboard: list[dict[str, Any]] = []
    criterion_counts: dict[str, dict[str, int]] = {
        cid: {"full": 0, "partial": 0, "none": 0} for cid in criterion_ids
    }

    for slug, vendor in vendors.items():
        source_url = vendor.get("source_url", "")
        if not isinstance(source_url, str) or not source_url.startswith("https://"):
            raise SystemExit(f"Vendor {slug} has invalid source_url: {source_url!r}")
        scores = vendor["scores"]
        missing = set(criterion_ids) - set(scores.keys())
        extra = set(scores.keys()) - set(criterion_ids)
        if missing or extra:
            raise SystemExit(f"Vendor {slug} criteria mismatch: missing={missing}, extra={extra}")

        total = 0
        counts = {"full": 0, "partial": 0, "none": 0}
        for cid in criterion_ids:
            entry = scores[cid]
            status = entry["status"]
            if status not in scoring:
                raise SystemExit(f"Vendor {slug} criterion {cid} has invalid status {status!r}")
            if not isinstance(entry.get("note"), str) or not entry["note"].strip():
                raise SystemExit(f"Vendor {slug} criterion {cid} is missing a note")
            total += scoring[status]
            counts[status] += 1
            criterion_counts[cid][status] += 1

        leaderboard.append(
            {
                "slug": slug,
                "name": vendor["name"],
                "hosting_unit": vendor["hosting_unit"],
                "plan_minimum": vendor["plan_minimum"],
                "score": total,
                "max_score": max_score,
                "full_count": counts["full"],
                "partial_count": counts["partial"],
                "none_count": counts["none"],
                "source_url": source_url,
            }
        )

    leaderboard.sort(key=lambda row: (-row["score"], -row["full_count"], row["name"]))

    criteria_breakdown = [
        {
            "id": c["id"],
            "label": c["label"],
            **criterion_counts[c["id"]],
        }
        for c in criteria
    ]

    return {
        "checked_on": vendors_doc["checked_on"],
        "criteria_count": len(criteria),
        "vendor_count": len(vendors),
        "max_score": max_score,
        "scoring": scoring,
        "leaderboard": leaderboard,
        "criteria_breakdown": criteria_breakdown,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--write", action="store_true", help="Write summary.json")
    mode.add_argument("--verify", action="store_true", help="Verify summary.json matches inputs")
    args = parser.parse_args()

    criteria_doc = json.loads((HERE / "criteria.json").read_text(encoding="utf-8"))
    vendors_doc = json.loads((HERE / "vendors.json").read_text(encoding="utf-8"))
    computed = compute_summary(criteria_doc, vendors_doc)
    computed_text = json.dumps(computed, indent=2) + "\n"

    summary_path = HERE / "summary.json"
    if args.write:
        summary_path.write_text(computed_text, encoding="utf-8")
        print(
            f"Wrote {summary_path.name}: {computed['vendor_count']} vendors x "
            f"{computed['criteria_count']} criteria (max {computed['max_score']})"
        )
        return 0

    if not summary_path.exists():
        print(f"Missing {summary_path}", file=sys.stderr)
        return 1
    existing_text = summary_path.read_text(encoding="utf-8")
    if existing_text != computed_text:
        print("summary.json does not match deterministic calculation", file=sys.stderr)
        return 1
    print(
        f"Verified {summary_path.name}: {computed['vendor_count']} vendors x "
        f"{computed['criteria_count']} criteria"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
