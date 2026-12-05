# Replay only the failed tasks in a batch job

This fixture imports exactly one synthetic record per task. The small input
server initially returns HTTP 503 for `bravo`; `alpha` and `charlie` are
available. After the first Job run, set `input-server/mode.txt` to
`available` and redeploy only the input server. Replay the original run by
its ID; the Job image, command and input references stay unchanged.

Run `python3 drill.py` with the Gregale CLI on PATH and a deploy-capable
`FAAS_TOKEN` for a disposable workspace. Python 3.9 or later is required.
The drill owns its disposable Job and synthetic public input app, and
checks that only the failed input is replayed. It attempts verified cleanup.
After an interruption, use the printed directory to retry cleanup:
`python3 drill.py cleanup /path/to/receipts`. Keep receipts private.
