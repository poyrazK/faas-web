**For a mobile app that must work without a connection, Firebase is the
simpler choice: Cloud Firestore keeps a local copy and queues writes on
Android and iOS by default. Supabase's client has no offline store or write
queue; teams add a sync layer such as PowerSync. Neither resolves a real
conflict for you. In our model, when two people edited the same field
offline, whoever reconnected last won, and nobody was told.**

| Two phones offline, then reconnecting   | Phone A last         | Phone B last         | Was anyone told? |
| --------------------------------------- | -------------------- | -------------------- | ---------------- |
| Same field, last write wins             | A's value kept       | B's value kept       | No               |
| Same field, version check on server     | B's value kept       | A's value kept       | Yes, the second  |
| Different fields, update by field       | Both kept            | Both kept            | Not needed       |
| Different fields, whole record replaced | Only A's change kept | Only B's change kept | No               |

## What we tested

On 22 December 2026 we applied two queued edits to one job record in both
orders, under the three merge rules above, plus a control where the edits
touched different fields. That is a model of the documented rules, not a run
of the mobile SDKs. We also ran `@supabase/supabase-js` 2.121.0 against a
local server and stopped the server. The insert failed at once with a network
error, a read returned no data, and nothing was sent after the server came
back.

Current versions on that day: Firebase JavaScript SDK 13.5.1, PowerSync React
Native 2.4.4. Behavior for both comes from their documentation.

## Why the products differ offline

### Firestore

Reads come from the cache and writes show on screen immediately. When the
phone reconnects, queued writes are sent and the last one to arrive wins.
Three details matter:

- On Android and Apple devices persistence is on by default. On the web you
  have to enable it.
- `update()` changes only the named fields. `set()` without merge replaces
  the document, which is the fourth row of our table.
- Transactions fail offline, so "read the stock, then subtract" can't be
  queued.

### Supabase

The client calls an API, so without a network there is no read and no write.
Realtime doesn't change that. A live subscription shows changes while
connected; it doesn't store them on the phone or send yours later.

PowerSync adds a SQLite database on the device, an upload queue and sync
rules. Your backend applies the queue, so you decide what a conflict means.
Its documentation describes last write per field as the simple default. The
backend must accept the same operation twice without repeating it.

## Why "last write wins" is a product decision

For a note or a checklist, it is usually fine. For a delivery status, a
meter reading or stock, it silently discards someone's work. The version
check costs one column:

```sql
update jobs
   set status = $2, version = version + 1
 where id = $1 and version = $3
returning version;
```

No returned row means someone else changed the job first. The app then shows
both values and asks. With Supabase and PowerSync you put this in your write
endpoint. With Firestore you compare a version in Security Rules, and the app
handles the rejected write.

Permissions also change offline. A person removed from a team can keep
editing until they reconnect, and the server must refuse those writes then,
in Security Rules or in row-level security policies.

## What it costs for one workload

2,000 people a day, 22 days a month, each reading 200 records and writing 20:

| Monthly    | Firebase, `us-central1`    | Supabase Pro and PowerSync Pro |
| ---------- | -------------------------- | ------------------------------ |
| Fixed fees | $0                         | $25 + $49                      |
| Reads      | 7.7 million billed: $2.31  | Included                       |
| Writes     | 0.44 million billed: $0.40 | Included                       |
| **Total**  | **$2.71**                  | **$74.00**                     |

Firestore's first 50,000 reads and 20,000 writes each day aren't billed. The
PowerSync plan includes 30 GB synced and 1,000 devices connected at once. We
left out storage, network traffic, login by phone and support on both sides.

The Firestore figure grows with how the app reads. At 2,000 records per
person per day, reads cost $26.07. A phone that is offline for more than 30
minutes pays for its listeners' records again when it returns, and Security
Rules that look up other documents add reads.

## Which to pick

- **Firebase** when offline is the main requirement, the data fits documents,
  and reports can go to BigQuery.
- **Supabase with PowerSync** when you need SQL, joins and constraints on the
  server, or an existing Postgres database, and can fund the sync layer.
- **Supabase alone** when "offline" means reading the last screen again.
  Cache that response in the app and disable the save button.

## Verify it

Put two real phones in airplane mode. Change the same record on both, then
reconnect A first and B second. Repeat in the other order. Write down what
each screen shows, what the database holds, and whether either person could
tell. Do it once more with different fields.

## On Gregale

Gregale (we run it) covers the server side only: the write endpoint with the
version check, on managed Postgres. Its [Data API live
reads](/docs/data-api-live-reads), in beta, resend current rows after a
reconnect, but there is no on-device store or write queue. For an app that
must work offline, choose the sync layer first and the host second. A sync
service can write through an API hosted anywhere.

Related: [Supabase alternatives by service](/articles/supabase-alternatives),
[an API idempotency key](/articles/api-idempotency-key) and
[Convex or Supabase for the last booking slot](/articles/convex-vs-supabase-last-booking-slot).

Sources: our model and client test; [Firestore offline
data](https://firebase.google.com/docs/firestore/manage-data/enable-offline)
and [pricing](https://cloud.google.com/firestore/pricing); [PowerSync
conflicts](https://docs.powersync.com/handling-writes/handling-update-conflicts)
and [pricing](https://powersync.com/pricing); [Supabase
pricing](https://supabase.com/pricing).
