"""Read closed 5-minute windows twice. Keep only non-identifying meter fields."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
import json
from pathlib import Path
import sys
import time
from run import PERIOD, MODES, cli, stamp, wait

KEYS = ("from", "until", "window_seconds", "idle_timeout_seconds", "min_instances",
        "awake_seconds", "mb_seconds", "gb_hours", "wakes", "unattributed_seconds")
ROUTE_KEYS = ("method", "route", "requests", "wakes")


def read_one(slug, i, r, start):
    left = start + (r-1)*PERIOD
    right = left + PERIOD
    data = cli("api", "route", "activity", slug, "--since", stamp(left), "--until", stamp(right))
    if (data["from"], data["until"], data["slug"]) != (stamp(left), stamp(right), slug):
        raise ValueError("Unexpected meter window")
    result = {k: data[k] for k in KEYS}
    result["routes"] = sorted(({k: route[k] for k in ROUTE_KEYS} for route in data["routes"]),
                              key=lambda route: route["route"])
    if any(route["route"] not in ("/sample", "/probe") for route in result["routes"]):
        raise ValueError("Unexpected traffic")
    return dict(round=r, replica="ABC"[i], mode=MODES[(r+i-1) % 3], **result)


def main(slugs, out):
    if len(slugs) != 3 or len(set(slugs)) != 3:
        raise ValueError("Supply the same disposable names in the same order")
    start = datetime.fromisoformat((out/"start.txt").read_text().strip()).timestamp()
    for r in range(1, 4):
        readings = []
        for delay in [90, 150]:
            wait(start + r*PERIOD + delay)
            seen = time.time()
            if readings:
                wait(readings[0]["timestamp"]+60)
                seen = time.time()
            with ThreadPoolExecutor(3) as pool:
                tasks = [pool.submit(read_one, slug, i, r, start) for i, slug in enumerate(slugs)]
                results = [task.result() for task in tasks]
            readings.append(dict(timestamp=seen, windows=results))
            payload = [dict(at=stamp(t["timestamp"]), windows=t["windows"]) for t in readings]
            (out/f"ledger-{r}.json").write_text(json.dumps(payload, indent=2)+"\n")
            print("Round", r, "reading", len(readings),
                  [(t["mode"], t["mb_seconds"], sum(i["requests"] for i in t["routes"])) for t in results],
                  flush=True)


if __name__ == "__main__":
    main(sys.argv[1:], Path("capture"))
