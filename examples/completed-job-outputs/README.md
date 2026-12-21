# Completed Job outputs

This example writes three synthetic reports (JSON, CSV, and a standalone SQLite
database), uploads them to three signed PUT URLs, and writes an output manifest
only after all three uploads succeed. It needs Python 3.12 with SQLite support.
The hosted proof ran the worker as `/usr/local/bin/python3` in a Python
3.12 Alpine image.

Use a fresh private bucket for this single-run demo. Call `outputs` from
`report.py` in a temporary directory to determine the exact content lengths.
In the hosted example they were 25, 25, and 8,192 bytes, respectively. Use
`gregale bucket sign APP BUCKET_ID KEY --method PUT --expires 5m --size-bytes SIZE --content-type application/octet-stream`
with JSON output. Sign shortly before dispatch, after the Job image is ready.
Connect signing and dispatch in the same trusted controller.

The Job receives a `REPORT_UPLOADS` environment override as a JSON string.
Its keys are exactly `report.json`, `report.csv`, and `report.sqlite`. Each value
contains `url`, `headers` from the signing response, and `uri` in the form
`obj://APP_UUID/BUCKET_UUID/KEY`. Use a distinct object-key prefix per
submission. Do not print the signed URLs or put them into a repo. A signed PUT
permits writing its specific object until it expires and may appear in the
account's Job run metadata; do not pass a long-lived API key as a Job override.

Use the [Jobs API](https://gregale.dev/docs/api/jobs) to start one run with
`env_overrides.REPORT_UPLOADS`. Use `['/usr/local/bin/python3', '-c', SOURCE]`
as the Job's argv in the official Python image, where SOURCE is the contents of
`report.py`, or package the file in your own image. The Job runtime provides
`GREGALE_OUTPUT_MANIFEST_PATH`; do not set it yourself.

After success, record the exact run ID and read its task manifest. Download from
the private bucket by the keys in that manifest using
`gregale bucket download APP BUCKET_ID KEY LOCAL_FILE`. Compare each local size
and SHA-256 with that exact task's manifest. Jobs do not need to be restarted.
