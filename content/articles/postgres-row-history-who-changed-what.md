**To see who changed a row, record each change inside the database, in the same
transaction as the change.** Logs in your app miss edits made by a script or an
admin. On Gregale (we run it) one command adds this to a table. Each entry
holds the old value, the new value, the person and the time, and you can undo a
single change. In our test we put back a wrong address without touching
anything else, and a second user couldn't see the history at all.

```json
{
  "op": "update",
  "changed": ["address"],
  "old_values": { "address": "1 Old Street" },
  "new_values": { "address": "9 Wrong Road" },
  "actor_access": "user",
  "actor_sub": "alice",
  "request_id": "3fa62c5c-6d87-444f-9ce5-b303360b4ebf",
  "changed_at": "2026-12-22T15:05:52.274635+00:00"
}
```

Row history is part of the Data API, which is in beta on Hobby, Pro and Scale.

## Add it to a table

```sh
gregale data-api history add api.orders --exclude card_last4 --keep 365d
gregale data-api deploy shop-data
```

The first command writes a migration you can read and commit. The second
applies it. From then on, every insert, update and delete of the table is
recorded.

- **`--exclude`** leaves a column out of the history for good. Use it for card
  digits, password hashes and anything you would have to delete on request.
- **`--keep 365d`** removes entries older than a year. Without it they stay
  forever, and the table grows.

An update stores only the columns that changed, so the history of a wide table
stays small.

## Read it

Your app can show the history to the person who owns the row:

```js
const { data } = await db.rpc('history_orders', {
  row_key: { id: 42 },
  max_entries: 20,
});
```

The rule for who may read is simple: whoever can read the row can read its
history. Row-level security decides, the same as for the table. In our test
Alice saw all three entries for her order, and Bob got an empty list.

One detail surprised us. After Alice deleted the order, she couldn't read its
history either, because there was no row left that she could read. The history
of deleted rows is only for your own backend, with a server key.

## Undo one change

Ask first what would happen, then do it:

```js
await db.rpc('history_restore', { entry_id: 10, dry_run: true });
await db.rpc('history_restore', { entry_id: 10 });
```

Undoing an update puts back the old values of the columns it changed. The undo
is recorded too, with a link to the entry it reversed, so you can undo the undo.

**It refuses when someone has changed the same column since.** We tried to undo
an address that had been edited again later. The answer said
`"refused": true`, listed `address` as the conflict and changed nothing. You can
force it, but look at the newer value first.

The person who undoes a change needs permission to make that change. Bob's
attempt on Alice's order failed.

For a whole table lost to a wrong `DELETE`, a
[restore to an earlier moment](/articles/undo-bad-delete-postgres-point-in-time-restore)
is the better tool.

## Who counts as "who"

| Change made by                    | What the entry says                |
| --------------------------------- | ---------------------------------- |
| A signed-in user, through the API | `user` and their ID from the token |
| Your backend, with a server key   | `server`                           |
| A scheduled job                   | `cron` and the job's name          |
| Someone with SQL access           | `sql` and the database user        |

The last row shows a limit. If five people share one database login, the
history shows only that login. Give each person their own.

## Is this an audit log?

It helps with one, but it isn't tamper-proof. Someone with full access to the
database can change the history as well. If an auditor needs proof that nobody
could edit the records, copy them to storage where nobody can delete them.

It also doesn't record who **looked** at a row, only who changed it. For that,
use an extension such as pgAudit, which logs statements.

## What we tested

We ran this in production on December 22, 2026, with a small orders table, a
Data API and two signed-in test users.

- An insert, an address change and a status change gave three entries, each
  with the right person and time.
- The excluded card digits were in none of them.
- An undo with a dry run first put the address back.
- An undo of an older change was refused because of a newer one.
- The other user could neither read nor undo.

We didn't test entries from SQL or scheduled jobs, how much the extra write
slows a busy table, or cleanup after 365 days.

## How the options compare

| Option              | Who can use it                 | Good to know                                              |
| ------------------- | ------------------------------ | --------------------------------------------------------- |
| Gregale row history | Data API on a Gregale database | Beta; includes undo; follows row-level security           |
| supa_audit          | Any Postgres you can extend    | Its authors advise against it above 3,000 writes a second |
| Your own trigger    | Any Postgres                   | About 30 lines; you write the reading, undo and cleanup   |
| pgAudit             | Any Postgres you can extend    | Logs statements, reads too; not old and new values        |
| Code in your app    | Anyone                         | Misses changes made outside the app                       |

Checked on December 22, 2026.

**Choose another option when:**

- **Your database is somewhere else.** Use supa_audit or your own trigger.
- **A table gets thousands of writes a second.** Every recorded change is one
  more write. Read changes from the database log instead.

## Check it yourself

1. Add history to one table, with sensitive columns excluded.
2. Change a row as one user. Read the history as that user and as another.
3. Look for the excluded columns in every entry.
4. Undo a change with `dry_run`, then for real.
5. Change the same column twice and try to undo the first one. It should
   refuse.

## Sources

Gregale facts come from the run above and the
[row history guide](/docs/data-api-row-history). Others, checked December 22,
2026:
[supa_audit](https://github.com/supabase/supa_audit),
[pgAudit](https://github.com/pgaudit/pgaudit).

## Related

- [Row history on Gregale](/features/row-history)
- [Undo a bad DELETE with a point-in-time restore](/articles/undo-bad-delete-postgres-point-in-time-restore)
- [Firestore rules to Postgres row-level security](/articles/firestore-rules-to-postgres-row-level-security)
- [See who started a deployment](/articles/immutable-paas-audit-log-ai-coding-agents#who-started-this-deployment)
- [Build an internal admin tool with rules in Postgres](/articles/build-internal-admin-tool-postgres-api)
