A finished background job should not have to run again just so you can read its output. Have it upload the files to a private bucket before it exits, then download them from the bucket using the object keys recorded by that run. This works for reports, CSV exports, and SQLite snapshots without keeping a worker alive.

This is **output retention, not disk recovery**. If a job already exited and never uploaded a file, Gregale does not provide a persistent worker volume to browse later.

## 1. Publish the files before the job exits

[Download the Python example](/examples/completed-job-outputs.zip). It writes a JSON summary, a CSV report, and a SQLite database with two rows. It uploads each file to [private Gregale object storage](/docs/object-storage), then writes its result manifest to `GREGALE_OUTPUT_MANIFEST_PATH`.

Give each submission its own object-key prefix, and give retries distinct attempt keys if retries are enabled. The visible artifact name can stay `report.csv`; its object key should not be overwritten by tomorrow’s run. The manifest records the artifact name, exact object URI, byte size, and SHA-256. Write it only after every upload succeeds.

The example uses a separate short-lived signed PUT for each object. Sign the upload after the Job image is ready, and leave enough time for the task to queue and finish. Do not print the signed URLs or pass a long-lived API key to the worker. Ordinary Job run environment overrides can be visible in account run metadata.

For an existing SQLite database with active writers or WAL enabled, produce a self-contained copy with SQLite’s backup API before upload. This example creates and commits a fresh database, so it does not copy a live database or its WAL files.

## 2. Download from the exact completed run

Start with the run ID returned when you submitted the job, not whichever run is currently latest. These two commands only read status and artifact metadata:

```sh
gregale job status "$JOB" "$RUN_ID" --check
gregale job artifacts "$JOB" "$RUN_ID" 0
```

Use the object keys from that task’s recorded manifest. For example, if the run wrote under `exports/batch-42/`:

```sh
mkdir -p ./reports
gregale bucket download "$APP" "$BUCKET_ID" \
  exports/batch-42/report.json ./reports/report.json
gregale bucket download "$APP" "$BUCKET_ID" \
  exports/batch-42/report.csv ./reports/report.csv
gregale bucket download "$APP" "$BUCKET_ID" \
  exports/batch-42/report.sqlite ./reports/report.sqlite
```

The bucket stays private, and collection requires read access. Compare each file’s byte size and SHA-256 with its manifest. A file at the expected key is not enough if a later process has replaced its contents. Bucket retention controls how long you can collect the bytes; a retained Job manifest alone does not keep them in storage.

## What passed on hosted Gregale

Using Gregale CLI `v0.1.18-rc.394`, one Job run reached `succeeded` before any file was retrieved. Separate bucket downloads returned 25-byte JSON, 25-byte CSV, and an 8,192-byte SQLite database. All three hashes matched the task manifest. The SQLite file passed a read-only integrity check and contained the two expected rows. The Job still showed exactly one run after collection.

The native `gregale job artifact download` command returned `object_storage_unsupported` on the test account. The verified path above uses the private bucket download command instead and checks the task manifest locally. See [Job results and artifacts](/docs/cli-job-results) for the native command where supported.

For the other direction, where an upload starts the work, see [how to turn PDF invoices into database rows](/articles/build-pdf-intake-extract-data-llm).
