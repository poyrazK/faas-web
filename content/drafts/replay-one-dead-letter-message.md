# Replay one failed queue message without duplicating work

> **Draft. Not for publication.** The runnable drill passed against a local queue contract stub with real SQLite writes. The test workspace reported that the queue and dead-letter capabilities were disabled, so the hosted replay was not run. Keep this guide unpublished until the exact drill passes in an enabled workspace.

To recover one failed message, replay its exact dead-letter ID and make the worker recognize the business operation it already completed. On Gregale, replaying a queue dead letter moves that same message back to pending. An HTTP `202 Accepted` confirms the reset, not a successful export. Verify the worker settled the message and stored the expected output.

## Check whether the original attempt already did the work

A worker might store a CSV and then lose its acknowledgment. From the queue's point of view the delivery failed; from the user's point of view the export already exists. Treat delivery attempts as repeatable and use a stable application key such as `export_id` to protect the actual write. Don't use a lease receipt as that key: it changes with every new lease.

The example stores the CSV bytes and a checksum in the same SQLite row, with `export_id` as the primary key. A second insert for that key does nothing and returns the original result. The example also checks that those bytes match what it intended to write. In a real distributed worker pool, use a shared durable database or an external system with a supported idempotency key. A local SQLite file in this drill is only for one workstation worker. Recording a row alone can't deduplicate a separate external write that happened before the row was saved.

## Replay the exact queue row

List the dead letters for the app, then match the source queue row ID against the enqueue receipt and payload. Fix the underlying worker or dependency before replaying real messages.

```sh
curl -fsS "https://api.gregale.dev/v1/apps/$APP/queues/dead_letter?limit=20" \
  -H "Authorization: Bearer $GREGALE_TOKEN"
```

After reviewing the correct record, request one replay. Use a unique `REPLAY_KEY` for this recovery action and reuse that key if you retry the same request after an uncertain response.

```sh
curl -fsS -X POST "https://api.gregale.dev/v1/apps/$APP/queues/dead_letter/$ROW_ID/replay" \
  -H "Authorization: Bearer $GREGALE_TOKEN" \
  -H "Idempotency-Key: $REPLAY_KEY"
```

Use the right ID for the API you're calling:

| Where you found the record                     | Single-message replay path under `/v1/apps/{slug}` |
| ---------------------------------------------- | -------------------------------------------------- |
| Queue-specific list: `GET /queues/dead_letter` | `POST /queues/dead_letter/{row_id}/replay`         |
| Unified ledger: `GET /dlq`                     | `POST /dlq/{ledger_id}/replay`                     |

A unified ledger entry has its own ID and a separate source ID. Don't swap them. Don't use bulk replay to repair one message. Generic invocation replay is a different operation and is not the recovery path for queue-bound messages. For the exact request and status codes, see the [Queues API](/docs/api/queues).

## Prove the replay repaired one message

The included `examples/replay-one-dead-letter-message` drill uses two synthetic export messages and one pull consumer on your machine. Use a disposable app on an account where pull queues and dead-letter replay are enabled. It makes no public HTTP app or database. See the starter README for setup and cleanup.

1. Give each message one delivery attempt. The target stores its CSV before reporting a simulated failure; the control fails before storing anything. Verify that both exact IDs appear in the dead-letter list.
2. Replay only the target. Check that the consumer leases the same message ID again with a fresh receipt, detects the existing export, and acknowledges that receipt.
3. Read the database again. It should have one row with the original checksum. The control should still have its original dead-letter record.

If the replay fails admission because the queue is full, inspect the queue depth and wait for it to drain before retrying the exact action. If the worker fails again, inspect its new failure and stop rather than automatically looping the dead letter back into the queue. See [pull queue leases](/docs/queue-pull-leases) for visibility timeouts and per-receipt acknowledgment results.
