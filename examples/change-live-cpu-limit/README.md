# Change a live app's CPU limit

Extract this ZIP into a new directory. Use Python 3.9+, the Gregale CLI, and
`FAAS_TOKEN` set to an account-level token for a disposable workspace. Run
`python3 drill.py`. It creates one public synthetic app with one warm
instance, tests 500 → 250 → 500 millicores, and deletes the app.
The tool creates a separate random bearer for its bounded measurement endpoint.

If interrupted, use the same workspace token and run
`python3 drill.py cleanup /path/to/receipts` using the printed directory.
Cleanup checks both workspace and newly created app ID and confirms absence.
If creation was never confirmed, inspect the recorded intent before deleting
anything. Never run this example against an existing app.
