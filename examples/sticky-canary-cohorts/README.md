# Verify sticky canary cohorts

Run `python3 drill.py` with Python 3.9+, Gregale CLI on PATH, and
`FAAS_TOKEN` for a disposable workspace. This uses a synthetic public app,
two app revisions, and fixed 25% and 60% test splits. It does not use real
user IDs or test automatic canary advancement.

The script prints a private receipt directory. If interrupted, use the same
test token and `python3 drill.py cleanup /path/to/receipts`. Never reuse
this fixture on a serving application.
