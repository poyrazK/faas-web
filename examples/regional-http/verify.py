"""Offline consistency checks for the two-client HTTPS benchmark. Python 3.11+."""
from collections import Counter
import csv
from datetime import datetime
import json
from pathlib import Path
from statistics import median
import sys


def require(ok, message):
    if not ok:
        raise ValueError(message)


def delta_us(start, end):
    elapsed = datetime.fromisoformat(end) - datetime.fromisoformat(start)
    return (elapsed.days * 86400 + elapsed.seconds) * 1000000 + elapsed.microseconds


def validate(data, csv_rows):
    trials = data["trials"]
    expected = [(n, site) for n in range(1, 13)
                for site in (("CA", "TR") if n % 2 else ("TR", "CA"))]
    require([(t["round"], t["site"]) for t in trials[:24]] == expected, "Unexpected order")
    require([t["idleMinutes"] for t in trials[24:]] == [0, 1, 10, 60], "Missing idle trial")
    rows, seen = [], set()
    last_end = None
    for i, trial in enumerate(trials):
        site = trial["site"]
        first, follow = trial["first"], trial["next"]
        start, end = trial["beginUtc"], trial["endUtc"]
        require(delta_us(start, end) > 0, "Control window must be positive")
        if last_end is not None:
            gap = delta_us(last_end, start)
            require(gap >= 0, "Overlapping control windows")
            if i > 24:
                require(gap >= trial["idleMinutes"] * 60000000, "Gap too short")
                require(gap == trial["quietLowerUs"], "Quiet time disagrees with controller")
        last_end = end
        if i < 24:
            require(trial["group"] == "park" and trial["idleMinutes"] is None, "Wrong group")
            require(trial["before"] is None and trial["after"] not in seen, "Not a fresh instance")
        else:
            require(trial["group"] == "idle" and site == "CA", "Wrong idle client")
        for name in ("first", "next"):
            row = trial[name]
            require(row["status"] == 200 and row["correct"], "Response did not match the fixture")
            require(row["proto"] == "HTTP/1.1" and row["tls"] == "TLS 1.3", "Protocol mismatch")
            require(not row["reused"] and not row["resumed"], "Connection reuse")
            require(0 < row["sentAtUs"] <= row["firstByteUs"] <= row["headersUs"] <= row["totalUs"],
                    "Invalid timing sequence")
            for field in ("dnsUs", "tcpUs", "tlsUs"):
                require(0 <= row[field] <= row["sentAtUs"], "Invalid setup timing")
            fields = {k: trial[k] for k in ("group", "round", "site", "idleMinutes")}
            fields["phase"] = name
            fields.update(row)
            rows.append({k: "" if v is None else str(v) for k, v in fields.items()})
        require(follow["wake"] == "hot", "Expected a running follow-up")
        spacing = delta_us(first["startedUtc"], follow["startedUtc"]) - first["totalUs"]
        require(-1000 <= spacing < 1000000, "Non-immediate follow-up")
        wake = trial["newWake"]
        if wake is not None:
            require(trial["after"] not in seen, "Wake already counted")
            require(first["wake"] == "restored" and wake["method"] == "restore"
                    and wake["snapshotLoadRecorded"] and wake["trigger"] == "gateway",
                    "Restore evidence missing")
            require(0 < delta_us(wake["startUtc"], wake["completeUtc"]) == wake["restoreUs"],
                    "Inconsistent restore clock")
        else:
            require(i >= 24 and trial["after"] == trial["before"] and trial["after"] in seen,
                    "Missing platform evidence")
        seen.add(trial["after"])
    require(len(rows) == 56 and rows == csv_rows, "CSV and JSON do not agree")
    require(Counter(t["after"] for t in trials[:24]).most_common(1)[0][1] == 1,
            "Repeated parked instance")
    for site in ("CA", "TR"):
        group = [t for t in trials[:24] if t["site"] == site]
        print(site, len(group), "pairs, medians in milliseconds")
        for name, key in (("first", "firstByteUs"), ("next", "firstByteUs"),
                          ("first", "sentAtUs"), ("newWake", "restoreUs")):
            values = [t[name][key] for t in group]
            print(" ", name, key, median(values) / 1000)
    for t in trials[25:]:
        print(t["idleMinutes"], "min", t["first"]["firstByteUs"] / 1000,
              t["next"]["firstByteUs"] / 1000, "ms", t["first"]["wake"])


if __name__ == "__main__":
    folder = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent
    with (folder / "regional-http.csv").open(newline="") as f:
        validate(json.loads((folder / "regional-http.json").read_text()), list(csv.DictReader(f)))
    print("Verified all 56 observations.")
