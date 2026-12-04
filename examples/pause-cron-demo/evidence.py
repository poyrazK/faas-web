"""Check one exact pause/resume drill against cron and app-owned receipts."""
import datetime as dt
import json
import sys


def timestamp(value):
    parsed = dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.utcoffset() is None:
        raise ValueError("expected a timestamp with a UTC offset")
    return parsed.timestamp()


def verify(before, after, pause_sent, pause_ack, resume_sent, resume_ack, paused, resumed):
    first = before["result"]
    second = after["result"]
    for invocation, result in ((before, first), (after, second)):
        if (
            invocation["source"] != "cron"
            or invocation["path"] != "/reconcile"
            or invocation["method"] != "POST"
            or invocation["state"] != "completed"
            or result["fixture"] != "pause-cron-demo"
            or invocation["id"] != result["invocation_id"]
        ):
            raise ValueError("expected the exact app-owned scheduler receipt")
    if before["id"] == after["id"] or before["app_id"] != after["app_id"]:
        raise ValueError("expected two distinct invocations on the same app")
    if not (
        timestamp(first["started_at"])
        < pause_sent <= pause_ack
        < timestamp(first["finished_at"])
    ):
        raise ValueError("did not prove the handler was running throughout the disable request")
    if not timestamp(first["finished_at"]) <= timestamp(before["completed_at"]):
        raise ValueError("first receipt completed before the handler finished")
    if resume_sent <= (int(pause_ack) // 60 + 2) * 60:
        raise ValueError("pause did not cover two whole scheduled ticks")
    if paused != [before["id"]]:
        raise ValueError("expected only the first run throughout the pause")
    if len(resumed) != 2 or set(resumed) != {before["id"], after["id"]}:
        raise ValueError("unexpected runs or missing history through resume")
    expected = (int(resume_ack) // 60 + 1) * 60
    if int(resume_sent) // 60 != int(resume_ack) // 60 or expected - resume_ack < 5:
        raise ValueError("resume timing is ambiguous near a schedule boundary")
    nominal = timestamp(after["scheduled_at"])
    observed = timestamp(second["started_at"])
    if nominal != expected or observed < nominal:
        raise ValueError("resumed invocation was not from the first new tick")


if __name__ == "__main__":
    if len(sys.argv) != 9:
        raise SystemExit("usage: evidence.py BEFORE AFTER PAUSE_SENT PAUSE_ACK RESUME_SENT RESUME_ACK PAUSED_RUNS RESUMED_RUNS")
    before, after, ps, pa, rs, ra, ph, rh = sys.argv[1:]
    def load(path):
        with open(path, encoding="utf-8") as file:
            return json.load(file)

    def ids(path):
        return [r["id"] for r in load(path)["runs"]]

    try:
        verify(load(before), load(after), float(ps), float(pa), float(rs), float(ra), ids(ph), ids(rh))
    except (KeyError, TypeError, ValueError) as error:
        raise SystemExit(f"not verified: {error}") from error
    print("PASS: in-flight completion, two paused ticks and first fresh schedule tick")
