"""Reproduce the monitoring study offline with Python 3.11 or later."""
from argparse import ArgumentParser
from collections import Counter
import csv
from datetime import datetime
import json
import math
from pathlib import Path
from statistics import median
from run import MODES, PERIOD, plan, stamp

HERE = Path(__file__).resolve().parent
UNIT = 1024 * 3600


def check(value, message):
    if not value:
        raise ValueError(message)


def when(text):
    return datetime.fromisoformat(text).timestamp()


def analyze(folder):
    start = when((folder / "start.txt").read_text().strip())
    with (folder / "traffic.csv").open(newline="") as f:
        events = list(csv.DictReader(f))
    keys = Counter((int(x["round"]), x["replica"], x["mode"], x["path"], int(x["offset"]))
                   for x in events)
    check(keys == Counter(plan()), "Missing, duplicate or misplaced observation")
    for x in events:
        target = start + (int(x["round"])-1)*PERIOD + int(x["offset"])
        late = 1000*(when(x["sent_utc"])-target)
        check(abs(late-float(x["late_ms"])) < 0.02 and abs(late) < 1000, "Check timing")
        check(0 < float(x["elapsed_ms"]) < 10000, "Invalid response time")
        check(x["valid"] == "1" and x["status"] == "200", "Failed response in sample")
    windows = []
    for r in (1, 2, 3):
        a, b = json.loads((folder/f"ledger-{r}.json").read_text())
        left = start + (r-1)*PERIOD
        check(when(a["at"]) >= left+PERIOD+89 and when(b["at"])-when(a["at"]) >= 59,
              "Reread too early")
        check(a["windows"] == b["windows"], "Meter still changing")
        check([w["replica"] for w in a["windows"]] == list("ABC"), "Replica mismatch")
        for w in a["windows"]:
            check(w["round"] == r and w["from"] == stamp(left) and
                  w["until"] == stamp(left+PERIOD) and w["window_seconds"] == PERIOD,
                  "Incorrect meter boundary")
            check(w["idle_timeout_seconds"] == 600 and w["min_instances"] == 0,
                  "Configuration mismatch")
            expected = Counter(("GET", "/"+e["path"]) for e in events
                               if int(e["round"]) == r and e["replica"] == w["replica"]
                               and e["mode"] == w["mode"])
            actual = {(d["method"], d["route"]): d["requests"] for d in w["routes"]}
            check(expected and expected == actual and len(actual) == len(w["routes"]),
                  "Unexpected traffic or incomplete ledger")
            check(w["mb_seconds"] >= 0 and abs(w["gb_hours"]-w["mb_seconds"]/UNIT) < 1e-8,
                  "Inconsistent units")
            windows.append(w)
    result = {}
    for mode in MODES:
        ws = [w for w in windows if w["mode"] == mode]
        traffic = [x for x in events if x["mode"] == mode]
        times = sorted(float(x["elapsed_ms"]) for x in traffic if x["path"] == "sample")
        check(len(ws) == 3 and len(times) == 15, "Incomplete treatment")
        total = sum(w["mb_seconds"] for w in ws)
        baseline = result.get("off", {}).get("mb_seconds", total)
        result[mode] = dict(users=len(times), probes=len(traffic)-len(times),
                            errors=0, wakes=sum(w["wakes"] for w in ws),
                            awake_seconds=sum(w["awake_seconds"] for w in ws),
                            by_round=[w["mb_seconds"] for w in ws], mb_seconds=total,
                            increase_pct=round(100*(total/baseline-1), 1),
                            gb_ram_hours=round(total/UNIT, 7),
                            repeated_30d_gb_ram_hours=round(total/UNIT*30*86400/(3*PERIOD), 3),
                            user_median_ms=median(times),
                            user_p95_nearest_rank_ms=times[math.ceil(.95*len(times))-1])
    return result


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true")
    parser.add_argument("--input", type=Path, default=HERE/"capture")
    args = parser.parse_args()
    results = analyze(args.input)
    if args.verify:
        check(results == json.loads((HERE/"summary.json").read_text()), "Summary differs")
        print("Verified 78 responses against nine windows and two meter reads per window.")
    else:
        print(json.dumps(results, indent=2))
