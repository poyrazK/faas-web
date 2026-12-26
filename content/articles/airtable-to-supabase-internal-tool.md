**Move an internal tool from Airtable to Supabase when it hits one of
Airtable's hard limits or when its records start carrying money: a base
past 50,000 records on Team, a sync that needs more than 5 API requests a
second, or two people editing the same record at once. In our Postgres test
of a purchase-request workflow, two editors saving the same record lost one
edit in 200 of 200 trials when each wrote back what it had read; a version
column turned all 200 into reported conflicts and lost none. Keep Airtable
while the team mostly edits a grid and none of those applies.**

```sql
-- Linked records become foreign keys; statuses become a CHECK
CREATE TABLE requests (
  id           serial PRIMARY KEY,
  vendor_id    int NOT NULL REFERENCES vendors(id),
  amount_cents int NOT NULL,
  status       text NOT NULL DEFAULT 'draft'
               CHECK (status IN ('draft', 'approved', 'paid')),
  note         text,
  version      int NOT NULL DEFAULT 1
);

-- Save only if nobody else saved since this editor loaded the record
UPDATE requests SET note = $1, version = version + 1
WHERE id = $2 AND version = $3;   -- 0 rows updated = conflict, reload and retry
```

## What we saw

PostgreSQL 17.12 on one machine, 20 December 2026. A purchase-request tool
with 50 vendors and 1,000 requests, each request linked to a vendor. In each
of 200 trials, two editors opened the same request and each appended to its
note.

| Save strategy                                 | Trials | Edits lost | Conflicts reported |
| --------------------------------------------- | ------ | ---------- | ------------------ |
| Write back the field as read, last write wins | 200    | 200        | 0                  |
| Version check on save                         | 200    | 0          | 200                |

Calculated from Airtable's documented limits, a full write pass at 10
records per request and 5 requests a second takes:

| Records synced | Write requests | Time at 5 requests a second |
| -------------- | -------------- | --------------------------- |
| 5,000          | 500            | 100 s                       |
| 30,000         | 3,000          | 600 s                       |
| 100,000        | 10,000         | 2,000 s, about 33 minutes   |

## Why these are the thresholds

### Record and call limits are per base and per month

Airtable's Team plan allows 50,000 records per base and 100,000 API calls
per workspace a month; Business allows 125,000 records and unlimited calls.
A nightly full sync of 30,000 records is 3,000 calls, about 90,000 a month,
which alone nearly uses Team's allowance.

### The rate limit is per base

Airtable allows 5 requests a second per base, and a client that exceeds it
gets a 429 and must wait 30 seconds. With batches of 10 records, that caps
writes at 50 records a second, however many workers you run.

### Concurrent edits need a rule

When two people or scripts save a record they each loaded, the second save
replaces the first unless something checks. In Postgres, a version column
or a conditional `UPDATE` makes the second save fail, so the app can reload
and ask. Our 200 conflicts were 200 edits that would otherwise have
disappeared.

### Linked records become constraints

A link field becomes a foreign key and a single-select becomes a `CHECK`,
so a request can't point at a deleted vendor or hold an unknown status, and
an approval and its payment can commit in one transaction.

## Cost side by side

Checked 20 December 2026, against [Airtable's
plans](https://support.airtable.com/docs/airtable-plans), its [API
limits](https://support.airtable.com/docs/managing-api-call-limits-in-airtable)
and [Supabase pricing](https://supabase.com/pricing), for a team of 12
editors:

| Item         | Airtable Team                             | Airtable Business                 | Supabase Pro                                      |
| ------------ | ----------------------------------------- | --------------------------------- | ------------------------------------------------- |
| Price        | $20 per user a month, annual; $240 for 12 | $45 per user, annual; $540 for 12 | From $25 a month; $10 compute credit covers Micro |
| Records      | 50,000 per base                           | 125,000 per base                  | Limited by disk; 8 GB included                    |
| API calls    | 100,000 a month                           | Unlimited                         | No call quota; egress past 250 GB                 |
| Automations  | 25,000 runs a month                       | 100,000 runs a month              | Your code, triggers or Edge Functions             |
| Editing grid | Built in                                  | Built in                          | Dashboard table editor, or build one              |

The Supabase column leaves out what it costs to build the screens your team
edits in. That is the real price of moving: if three people still want a
grid, keeping Airtable for them on Team costs $60 a month plus the sync. The
[Supabase Airtable wrapper](https://supabase.com/docs/guides/database/extensions/wrappers/airtable)
lets Postgres read Airtable tables during the move.

## Verify it

Count records per base, API calls last month and how often two people
edited the same record within a few minutes, from Airtable's revision
history. If all three are low, the grid is worth more than the move.

## On Gregale

On Gregale (we run it), the Postgres side of this works the same: a
[managed database](/articles/managed-postgres-pricing-compared) with foreign
keys, `CHECK` constraints and the version check above, attached to the app
that serves your tool. Hobby at $10 a month includes the database and app
hosting; Gregale has no spreadsheet-style editor, so the screens are yours
to build.

Related: [Firestore rules to Postgres row-level security](/articles/firestore-rules-to-postgres-row-level-security),
[Supabase vs MongoDB for a catalog](/articles/supabase-vs-mongodb-product-catalog) and
[SQLite to Postgres with pgloader](/articles/sqlite-to-postgres-pgloader-migration).
Still deciding: [Supabase vs Postgres](/articles/supabase-vs-postgres).

Sources: measurements with PostgreSQL 17.12 and psycopg 3.3 on one machine,
20 December 2026; the Airtable and Supabase documentation linked above.

If you host the tool yourself, see [how to close an internal tool without writing a login](/features/internal-tools).
