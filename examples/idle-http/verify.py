"""Check published idle-http files or your own default measurement run."""
import argparse
import csv
from datetime import datetime
import json
import math
from pathlib import Path


def require(condition, message):
    if not condition:
        raise ValueError(message)


def verify_client(rows):
    expected = [(0, 'prime')] + [(gap, phase) for gap in (1, 10, 60)
                                 for phase in ('first', 'follow-up')]
    require([(r['gapMinutes'], r['phase']) for r in rows] == expected,
            'Expected prime plus three first/follow-up pairs')
    previous = None
    for row in rows:
        started = datetime.fromisoformat(row['startedUtc']).timestamp()
        elapsed = row['cliElapsedMs']
        delay = row['quietSeconds']
        require(math.isfinite(elapsed) and elapsed > 0, 'Invalid elapsed time')
        if previous is None:
            require(delay is None, 'Prime has no predecessor')
        else:
            require(abs(started - previous - delay) < 0.25,
                    'UTC and monotonic clocks disagree')
            if row['phase'] == 'first':
                require(delay >= row['gapMinutes'] * 60, 'Idle window was too short')
            else:
                require(0 <= delay < 1, 'Follow-up did not start immediately')
        previous = started + elapsed / 1000
        print(row['gapMinutes'], row['phase'], round(elapsed), 'ms')


def verify_archive(directory):
    run = json.loads((directory / 'idle-http.json').read_text())
    rows = run['samples']
    verify_client(rows)
    with (directory / 'idle-http.csv').open(newline='') as f:
        records = list(csv.DictReader(f))
    expected = [{key: '' if value is None else str(value) for key, value in row.items()}
                for row in rows]
    require(records == expected, 'CSV and JSON differ')
    counts = {}
    for row in rows:
        key = row['gapMinutes'], datetime.fromisoformat(row['startedUtc']).replace(second=0, microsecond=0)
        counts[key] = counts.get(key, 0) + 1
    for group in run['httpGroups']:
        key = group['gapMinutes'], datetime.fromisoformat(group['minuteUtc'])
        require(key in counts, 'HTTP record outside test window')
        counts[key] -= group['count']
        require(group['status'] == 200, 'Unexpected HTTP result')
        bound = group['latencyUpperMs']
        require(group['count'] > 0 and (bound is None or (math.isfinite(bound) and bound >= 0)),
                'Invalid telemetry bucket')
    require(all(count == 0 for count in counts.values()), 'Unexpected request count')
    early = {g['instance'] for g in run['httpGroups'] if g['gapMinutes'] in (0, 1, 10)}
    require(len(early) == 1, 'The early pairs must match the priming instance')
    for wake in run['wakes']:
        instances = {g['instance'] for g in run['httpGroups'] if g['gapMinutes'] == wake['gapMinutes']}
        require(instances == {wake['instance']} and instances != early, 'Wake instance mismatch')
        events = wake['eventsUtc']
        start, ready, first = (datetime.fromisoformat(events[name])
                               for name in ('bootStarted', 'bootCompleted', 'proxyFirstByte'))
        require(start < ready <= first, 'Unexpected wake chronology')
        require(round((ready - start).total_seconds() * 1000, 3) == wake['bootMs'],
                'Boot interval mismatch')
        require(round((first - start).total_seconds() * 1000, 3) == wake['bootToFirstByteMs'],
                'First-byte interval mismatch')
        sample = next(r for r in rows if r['phase'] == 'first'
                      and r['gapMinutes'] == wake['gapMinutes'])
        offset = (start - datetime.fromisoformat(sample['startedUtc'])).total_seconds()
        require(0 <= offset <= sample['cliElapsedMs'] / 1000, 'Wake outside invocation')
    print('CSV, JSON, platform telemetry and client timings agree.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', nargs='?', type=Path, default=Path(__file__).parent)
    parser.add_argument('--run', type=Path, help='Validate a local JSONL run instead')
    args = parser.parse_args()
    if args.run:
        verify_client([json.loads(line) for line in args.run.read_text().splitlines()])
    else:
        verify_archive(args.directory)
