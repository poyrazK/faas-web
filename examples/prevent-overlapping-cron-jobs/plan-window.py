"""Plan three UTC ticks on one calendar date, with a command-side cutoff."""

from datetime import datetime, timedelta, timezone
import json


def plan_window(now):
    if now.tzinfo is None or now.utcoffset() is None:
        raise ValueError("expected a timezone-aware clock")
    now = now.astimezone(timezone.utc)
    first = now.replace(second=0, microsecond=0) + timedelta(minutes=2)
    if first.minute > 57:
        first = first.replace(minute=0) + timedelta(hours=1)
    ticks = [first + timedelta(minutes=i) for i in range(3)]
    minutes = ",".join(str(tick.minute) for tick in ticks)
    close = ticks[-1] + timedelta(seconds=45)
    start_epoch = int(first.timestamp())
    close_epoch = int(close.timestamp())
    command = (
        'now=$(date -u +%s) || exit 1; '
        f'if [ "$now" -lt {start_epoch} ] || [ "$now" -ge {close_epoch} ]; then '
        'printf "overlap-drill-outside-window\\n"; exit 0; fi; '
        'sleep 75 && printf "overlap-drill-finished\\n"'
    )
    return {
        "schedule": f"{minutes} {first.hour} {first.day} {first.month} *",
        "timezone": "UTC",
        "ticks": [tick.isoformat() for tick in ticks],
        "last_start_before": close.isoformat(),
        "command": command,
    }


if __name__ == "__main__":
    print(json.dumps(plan_window(datetime.now(timezone.utc)), indent=2))
