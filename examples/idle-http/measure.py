"""Time fresh authenticated GET invocations of a private Gregale test app."""
import argparse
from datetime import datetime, timezone
import json
import re
import subprocess
import time


def request(slug, gap, phase, previous):
    cmd = ['gregale', '--non-interactive', '--json',
           'invoke', slug, '--method', 'GET', '--path', '/']
    started = datetime.now(timezone.utc)
    start = time.monotonic()
    raw = subprocess.check_output(cmd, timeout=90)
    end = time.monotonic()
    result = json.loads(raw)
    if result.get('status') != 'completed' or result.get('result') != {'fixture': 'idle-http-v1'}:
        raise RuntimeError('The fixture did not return the expected result')
    data = dict(gapMinutes=gap, phase=phase, startedUtc=started.isoformat(timespec='milliseconds'),
                quietSeconds=round(start - previous, 3) if previous is not None else None,
                cliElapsedMs=round((end - start) * 1000, 3))
    print(json.dumps(data), flush=True)
    return end


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('slug', help='Name of your temporary Gregale fixture')
    parser.add_argument('--gaps', type=int, nargs='+', default=[1, 10, 60], help='Idle minutes')
    args = parser.parse_args()
    if not re.fullmatch('[a-z0-9][a-z0-9-]{0,61}[a-z0-9]', args.slug) or min(args.gaps) < 1:
        parser.error('Supply a valid app slug and positive idle intervals')
    end = request(args.slug, 0, 'prime', None)
    for gap in args.gaps:
        target = end + gap * 60
        while time.monotonic() < target:
            time.sleep(max(0, target - time.monotonic()))
        end = request(args.slug, gap, 'first', end)
        end = request(args.slug, gap, 'follow-up', end)
