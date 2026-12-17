"""Collect a three-way crossover on three disposable Gregale FastAPI fixtures."""
import csv
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import json
from pathlib import Path
import subprocess
import sys
import time
from urllib.request import HTTPRedirectHandler, build_opener, Request

MODES = ("off", "300s", "30s")
PERIOD = 300
USER = (20, 79, 142, 198, 262)
PROBES = {"off": (), "300s": (5,), "30s": tuple(range(5, 300, 30))}
FIELDS = "round replica mode path offset sent_utc late_ms status elapsed_ms wake valid".split()


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def cli(*args):
    result = subprocess.run(["gregale", "--non-interactive", "--json", *args],
                            check=True, capture_output=True, text=True, timeout=45)
    return json.loads(result.stdout)


def stamp(t):
    return datetime.fromtimestamp(t, timezone.utc).isoformat().replace("+00:00", "Z")


def wait(t):
    time.sleep(max(0, t-time.time()))


def lookup(slug):
    app = cli("app", "get", slug)
    if not (app["slug"] == slug and app["ram_mb"] == 512 and app["cpu_millicores"] == 1000
            and app["deployment_availability"] == "live" and app["max_concurrency"] == 1
            and app["min_instances"] == 0 and not app.get("require_authn")
            and app["manifest"]["pause"] == "between_requests"):
        raise ValueError("Check app readiness and fixture settings")
    url = app["canonical_url"].rstrip("/")
    if url != f"https://{slug}.gregale.app":
        raise ValueError("Expected the default HTTPS host")
    return url


def hit(url, scheduled):
    req = Request(url, headers={"User-Agent": "Gregale-Uptime-Study/1"})
    opener = build_opener(NoRedirect)
    wait(scheduled)
    start = time.time()
    tick = time.monotonic()
    status, wake, valid = 0, "", False
    try:
        with opener.open(req, timeout=10) as response:
            status = response.status
            wake = response.headers.get("x-faas-wake", "")
            valid = json.load(response) == {"fixture": "uptime-study"}
    except Exception as exc:
        status = getattr(exc, "code", 0)
    return (stamp(start), round(1000*(start-scheduled), 2), status,
            round(1000*(time.monotonic()-tick), 2), wake, int(valid))


def plan():
    for r in range(3):
        for i, label in enumerate("ABC"):
            mode = MODES[(r+i) % 3]
            for path, offsets in (("sample", USER), ("probe", PROBES[mode])):
                for offset in offsets:
                    yield (r+1, label, mode, path, offset)


def collect(slugs, out):
    if len(slugs) != 3 or len(set(slugs)) != 3:
        raise ValueError("Pass three distinct disposable fixture names")
    with ThreadPoolExecutor(3) as pool:
        hosts = dict(zip("ABC", pool.map(lookup, slugs)))
    out.mkdir()
    start = (int(time.time()+7)//60+1)*60
    (out/"start.txt").write_text(stamp(start)+"\n")
    print("Start", stamp(start), "end", stamp(start+900), flush=True)
    with (out/"traffic.csv").open("w", newline="") as f, ThreadPoolExecutor(9) as pool:
        writer = csv.writer(f)
        writer.writerow(FIELDS)
        for r in range(1, 4):
            tasks = {}
            for row in sorted(plan(), key=lambda p: p[-1]):
                n, replica, mode, path, offset = row
                if n == r:
                    t = start+(r-1)*PERIOD+offset
                    tasks[pool.submit(hit, hosts[replica]+"/"+path, t)] = row
            for task in as_completed(tasks):
                writer.writerow((*tasks[task], *task.result()))
                f.flush()
            print("Finished round", r, flush=True)
    wait(start+900)


if __name__ == "__main__":
    collect(sys.argv[1:], Path("capture"))
