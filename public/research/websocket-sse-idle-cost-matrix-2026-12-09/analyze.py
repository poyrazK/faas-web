#!/usr/bin/env python3
"""Reproducible 30-day cost and protocol-offload model for quiet WebSocket & SSE connections.

Reads scenarios.json and vendors.json, computes exact Decimal monthly vendor bills
for holding concurrent quiet WebSocket or EventSource (SSE) connections across 8 platforms,
and verifies every vendor carries an HTTPS source_url and complete pricing inputs.
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent
EXPECTED_VENDORS = 8
EXPECTED_SCENARIOS = 4
CENT = Decimal("0.01")


def d(value: Any) -> Decimal:
    return Decimal(str(value))


def q_cent(value: Decimal) -> Decimal:
    return value.quantize(CENT, rounding=ROUND_HALF_UP)


def validate_inputs(vendors_doc: dict[str, Any], scenarios_doc: dict[str, Any]) -> None:
    vendors = vendors_doc.get("vendors", {})
    scenarios = scenarios_doc.get("scenarios", [])
    if len(vendors) != EXPECTED_VENDORS:
        raise SystemExit(f"Expected {EXPECTED_VENDORS} vendors, found {len(vendors)}")
    if len(scenarios) != EXPECTED_SCENARIOS:
        raise SystemExit(f"Expected {EXPECTED_SCENARIOS} scenarios, found {len(scenarios)}")

    for vid, v in vendors.items():
        for key in ("source_url", "pricing_url"):
            url = v.get(key, "")
            if not isinstance(url, str) or not url.startswith("https://"):
                raise SystemExit(f"Vendor {vid} has invalid {key}: {url!r}")


def cost_gregale(v: dict[str, Any], s: dict[str, Any], root: dict[str, Any]) -> dict[str, Any]:
    conns = int(s["concurrent_connections"])
    plan = next((p for p in v["plans"] if conns <= int(p["max_connections"])), None)
    if plan is None:
        return {
            "supported": False,
            "tier": "Exceeds Scale ceiling",
            "monthly_usd": None,
            "note": "Exceeds 5,000 Scale account connection ceiling.",
        }

    base = d(plan["monthly_usd"])
    callbacks = int(s["app_callbacks_per_month"])
    callback_hours = (Decimal(callbacks) * d(v["billed_seconds_per_isolated_callback"])) / Decimal(3600)
    gb_ram_h = callback_hours * (d(v["ram_with_overhead_mb"]) / Decimal(1024))
    included_gb_h = d(plan["included_gb_ram_hours"])
    compute_overage = max(Decimal(0), gb_ram_h - included_gb_h) * d(v["overage_per_gb_ram_hour"])
    total = q_cent(base + compute_overage)
    return {
        "supported": True,
        "tier": f"{plan['name']} (up to {plan['max_connections']} conns)",
        "monthly_usd": f"{total:.2f}",
        "callback_gb_ram_hours": f"{q_cent(gb_ram_h):.2f}",
        "idle_app_compute_billed": False,
        "includes_backend_app": True,
        "note": f"Includes {plan['included_gb_ram_hours']} GB-RAM-h and {plan['included_egress_gib']} GiB egress; app stays parked while sockets sit idle.",
    }


def cost_cloudflare_do(v: dict[str, Any], s: dict[str, Any], root: dict[str, Any]) -> dict[str, Any]:
    if s["protocol"] == "sse":
        return {
            "supported": False,
            "tier": "Hibernation WS-only",
            "monthly_usd": None,
            "idle_app_compute_billed": False,
            "includes_backend_app": True,
            "note": "Durable Objects WebSocket Hibernation covers WebSockets only; SSE connections do not hibernate.",
        }

    conns = int(s["concurrent_connections"])
    msgs = int(s["app_messages_per_month"])
    billed_msg_reqs = math.ceil(msgs / int(v["ws_incoming_message_billing_ratio"]))
    total_reqs = conns + billed_msg_reqs

    use_free = (not s["requires_always_on_tier"]) and (total_reqs <= int(v["workers_free_daily_request_limit"]) * 30)
    if use_free and conns == 1:
        return {
            "supported": True,
            "tier": "Workers Free",
            "monthly_usd": "0.00",
            "billed_do_requests": total_reqs,
            "idle_app_compute_billed": False,
            "includes_backend_app": True,
            "note": "Hibernated DO bills $0 duration; auto-response pings are free; fits in 100k req/day Free tier.",
        }

    base = d(v["workers_paid_monthly_usd"])
    extra_reqs = max(0, total_reqs - int(v["included_requests"]))
    overage = (Decimal(extra_reqs) / Decimal(1_000_000)) * d(v["extra_requests_per_million_usd"])
    total = q_cent(base + overage)
    return {
        "supported": True,
        "tier": "Workers Paid ($5 min)",
        "monthly_usd": f"{total:.2f}",
        "billed_do_requests": total_reqs,
        "idle_app_compute_billed": False,
        "includes_backend_app": True,
        "note": "Zero duration while hibernated; incoming WS messages billed at 20:1 inside 1M included DO requests.",
    }


def cost_aws_api_gateway(v: dict[str, Any], s: dict[str, Any], root: dict[str, Any]) -> dict[str, Any]:
    if s["protocol"] == "sse":
        return {
            "supported": False,
            "tier": "WebSocket-only service",
            "monthly_usd": None,
            "idle_app_compute_billed": False,
            "includes_backend_app": False,
            "note": "API Gateway WebSocket APIs do not terminate browser EventSource SSE streams.",
        }

    conns = int(s["concurrent_connections"])
    minutes = conns * int(root["minutes_per_month"])
    conn_min_cost = (Decimal(minutes) / Decimal(1_000_000)) * d(v["per_million_connection_minutes_usd"])

    pings = conns * int(root["hours_per_month"]) * int(s["aws_heartbeat_pings_per_hour"])
    msgs = int(s["app_messages_per_month"]) + pings
    msg_cost = (Decimal(msgs) / Decimal(1_000_000)) * d(v["per_million_messages_usd"])

    total = q_cent(conn_min_cost + msg_cost)
    return {
        "supported": True,
        "tier": "Pay-per-use gateway",
        "monthly_usd": f"{total:.2f}",
        "billed_connection_minutes": minutes,
        "billed_messages_with_heartbeats": msgs,
        "idle_app_compute_billed": False,
        "includes_backend_app": False,
        "note": "Gateway-only fee (excludes Lambda/DynamoDB state); clients must ping <=10m and reconnect every 2h.",
    }


def cost_ably(v: dict[str, Any], s: dict[str, Any], root: dict[str, Any]) -> dict[str, Any]:
    conns = int(s["concurrent_connections"])
    msgs = int(s["app_messages_per_month"])
    if conns <= int(v["free_max_connections"]) and msgs <= int(v["free_max_messages_per_month"]):
        return {
            "supported": True,
            "tier": "Free (up to 500 MAU/conns)",
            "monthly_usd": "0.00",
            "idle_app_compute_billed": False,
            "includes_backend_app": False,
            "note": "Pub/sub only (backend app hosted separately); Free allows up to 500 MAUs and 500 concurrent conns.",
        }

    extra_maus = max(0, conns - int(v["pro_included_maus"]))
    total = q_cent(d(v["pro_monthly_usd"]) + (Decimal(extra_maus) * d(v["pro_overage_per_mau_usd"])))
    return {
        "supported": True,
        "tier": "Pro ($35/mo monthly; $29 annual)",
        "monthly_usd": f"{total:.2f}",
        "idle_app_compute_billed": False,
        "includes_backend_app": False,
        "note": "Pub/sub only (backend app hosted separately); modeled at $35/mo Pro (1k MAU) + $0.05/extra MAU.",
    }


def cost_pusher(v: dict[str, Any], s: dict[str, Any], root: dict[str, Any]) -> dict[str, Any]:
    if s["protocol"] == "sse":
        return {
            "supported": False,
            "tier": "Channels protocol only",
            "monthly_usd": None,
            "idle_app_compute_billed": False,
            "includes_backend_app": False,
            "note": "Pusher Channels uses its WebSocket client protocol rather than raw EventSource SSE.",
        }

    conns = int(s["concurrent_connections"])
    msgs_per_day = math.ceil((int(s["app_messages_per_month"]) * 2) / int(root["days_per_month"]))
    plan = next(
        (
            p
            for p in v["plans"]
            if conns <= int(p["max_connections"]) and msgs_per_day <= int(p["max_messages_per_day"])
        ),
        None,
    )
    if plan is None:
        return {
            "supported": False,
            "tier": "Above Business",
            "monthly_usd": None,
            "note": "Exceeds Business 5,000 connections.",
        }
    return {
        "supported": True,
        "tier": f"{plan['name']} (up to {plan['max_connections']} conns)",
        "monthly_usd": f"{q_cent(d(plan['monthly_usd'])):.2f}",
        "idle_app_compute_billed": False,
        "includes_backend_app": False,
        "note": "Pub/sub only (backend app hosted separately); billed by fixed connection + daily message tiers.",
    }


def cost_fly(v: dict[str, Any], s: dict[str, Any], root: dict[str, Any]) -> dict[str, Any]:
    conns = int(s["concurrent_connections"])
    instances = max(1, math.ceil(conns / int(v["sockets_per_instance"])))
    ram_mb = int(s["container_ram_mb"])
    unit = d(v["machine_256mb_monthly_usd"] if ram_mb <= 256 else v["machine_512mb_monthly_usd"])
    total = q_cent(unit * Decimal(instances))
    return {
        "supported": True,
        "tier": f"{instances} x shared-cpu-1x {ram_mb} MB (24/7)",
        "monthly_usd": f"{total:.2f}",
        "idle_app_compute_billed": True,
        "includes_backend_app": True,
        "note": f"Open sockets prevent Fly Proxy autostop, billing {instances} running Machine(s) 24/7.",
    }


def cost_railway(v: dict[str, Any], s: dict[str, Any], root: dict[str, Any]) -> dict[str, Any]:
    conns = int(s["concurrent_connections"])
    instances = max(1, math.ceil(conns / int(v["sockets_per_instance"])))
    ram_gb = (Decimal(int(s["container_ram_mb"])) / Decimal(1024)) * Decimal(instances)
    vcpu = d(s["railway_avg_vcpu"]) * Decimal(instances)
    usage = (ram_gb * d(v["ram_per_gb_month_usd"])) + (vcpu * d(v["cpu_per_vcpu_month_usd"]))
    total = q_cent(max(d(v["hobby_minimum_monthly_usd"]), usage))
    return {
        "supported": True,
        "tier": f"{instances} x {s['container_ram_mb']} MB + {s['railway_avg_vcpu']} vCPU (24/7)",
        "monthly_usd": f"{total:.2f}",
        "idle_app_compute_billed": True,
        "includes_backend_app": True,
        "note": "Open sockets prevent Serverless sleeping; subject to $5/mo Hobby plan minimum.",
    }


def cost_cloud_run(v: dict[str, Any], s: dict[str, Any], root: dict[str, Any]) -> dict[str, Any]:
    conns = int(s["concurrent_connections"])
    instances = max(1, math.ceil(conns / int(v["max_sockets_per_container"])))
    secs = Decimal(int(root["seconds_per_month"])) * Decimal(instances)
    vcpu_s = secs * d(s["cloud_run_vcpu"])
    gib_s = secs * d(s["cloud_run_gib"])

    billable_vcpu_s = max(Decimal(0), vcpu_s - Decimal(int(v["free_vcpu_seconds"])))
    billable_gib_s = max(Decimal(0), gib_s - Decimal(int(v["free_gib_seconds"])))
    total = q_cent(
        (billable_vcpu_s * d(v["vcpu_second_usd"])) + (billable_gib_s * d(v["gib_second_usd"]))
    )
    return {
        "supported": True,
        "tier": f"{instances} x 1 vCPU / 0.5 GiB instance-based",
        "monthly_usd": f"{total:.2f}",
        "idle_app_compute_billed": True,
        "includes_backend_app": True,
        "note": f"Open sockets bill continuous instance time (after free tier) and drop at {v['max_request_timeout_minutes']}m max timeout.",
    }


CALCULATORS = {
    "gregale": cost_gregale,
    "cloudflare_do": cost_cloudflare_do,
    "aws_api_gateway": cost_aws_api_gateway,
    "ably": cost_ably,
    "pusher": cost_pusher,
    "fly": cost_fly,
    "railway": cost_railway,
    "cloud_run": cost_cloud_run,
}


def compute_summary(vendors_doc: dict[str, Any], scenarios_doc: dict[str, Any]) -> dict[str, Any]:
    validate_inputs(vendors_doc, scenarios_doc)
    vendors = vendors_doc["vendors"]
    scenarios_out: list[dict[str, Any]] = []

    for s in scenarios_doc["scenarios"]:
        results: dict[str, Any] = {}
        for vid, v in vendors.items():
            if vid not in CALCULATORS:
                raise SystemExit(f"Missing calculator for vendor: {vid}")
            results[vid] = CALCULATORS[vid](v, s, vendors_doc)

        supported_entries = [
            (vid, Decimal(r["monthly_usd"]))
            for vid, r in results.items()
            if r["supported"] and r["monthly_usd"] is not None
        ]
        supported_entries.sort(key=lambda item: (item[1], item[0]))

        scenarios_out.append(
            {
                "id": s["id"],
                "label": s["label"],
                "protocol": s["protocol"],
                "concurrent_connections": s["concurrent_connections"],
                "results": results,
                "cheapest_standalone": [
                    {"vendor": vid, "monthly_usd": f"{cost:.2f}"}
                    for vid, cost in supported_entries
                ],
            }
        )

    vendor_summaries = {
        vid: {
            "label": v["label"],
            "architecture": v["architecture"],
            "supports_ws": v["supports_ws"],
            "supports_sse": v["supports_sse"],
            "idle_app_compute_billed": v["idle_app_compute_billed"],
            "source_url": v["source_url"],
            "pricing_url": v["pricing_url"],
        }
        for vid, v in vendors.items()
    }

    return {
        "checked_on": vendors_doc["checked_on"],
        "currency": vendors_doc["currency"],
        "month_hours": vendors_doc["hours_per_month"],
        "vendor_count": len(vendors),
        "scenario_count": len(scenarios_out),
        "vendors": vendor_summaries,
        "scenarios": scenarios_out,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--write", action="store_true", help="Write summary.json")
    mode.add_argument("--verify", action="store_true", help="Verify summary.json matches model")
    args = parser.parse_args()

    vendors_doc = json.loads((HERE / "vendors.json").read_text(encoding="utf-8"))
    scenarios_doc = json.loads((HERE / "scenarios.json").read_text(encoding="utf-8"))
    computed = compute_summary(vendors_doc, scenarios_doc)
    computed_text = json.dumps(computed, indent=2) + "\n"
    summary_path = HERE / "summary.json"

    if args.write:
        summary_path.write_text(computed_text, encoding="utf-8")
        print(
            f"Wrote {summary_path.name}: {computed['vendor_count']} vendors x "
            f"{computed['scenario_count']} scenarios ({computed['month_hours']}h month)"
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
        f"{computed['scenario_count']} scenarios"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
