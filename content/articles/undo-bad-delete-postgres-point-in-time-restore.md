**You can bring back rows that a wrong `DELETE` removed, and keep everything that was written
after it.** On Gregale you make a copy of the database from a moment before the mistake. Then
you put the missing rows back into the live database. The app stays online the whole time.

We did it in production on December 26, 2026, with a shop that had 1,000 orders:

| Step                                           | Time        | Orders in the shop |
| ---------------------------------------------- | ----------- | -----------------: |
| Somebody deletes every second order by mistake |             |                500 |
| Two customers order while nobody has noticed   |             |                502 |
| Make a copy from before the mistake            | 3.5 seconds |                502 |
| Let the app read the copy                      | 37 seconds  |                502 |
| Put the missing rows back                      | 1.7 seconds |              1,002 |

All 1,000 old orders were back, and the two new ones were still there. The total was right to
the cent.

## Why not restore the whole database

A restore gives you the database as it was at one moment. Everything written later is missing
from it: new orders, new accounts, changed addresses. After a bad migration that can be the
right choice. After a wrong `DELETE` it isn't. Some rows are gone and everything else is fine,
so bring back only those rows. [What happens to newer orders after a restore](/articles/rollback-code-and-database#what-happens-to-orders-after-a-postgresql-restore)
shows the other case.

## Recover the rows in four commands

First find a time shortly before the mistake. Your app's logs usually show it. Take it as
close as you can, because rows that were created between that time and the `DELETE` are not in
the copy.

```bash
# 1. Copy the database as it was, for two hours
gregale postgres branch shop-db shop-before --from 2026-12-26T16:24:43Z --ttl 2h

# 2. Let the app read the copy
gregale postgres attach shop-before my-api --env RESTORED_DATABASE_URL --access read_only

# 3. Look at it before you change anything
gregale postgres query shop-before --app my-api --env RESTORED_DATABASE_URL \
  "select count(*), sum(amount_cents) from orders"

# 4. Put back what is missing
gregale app exec my-api -- node -e "$(cat merge.js)"
```

Step 3 showed 1,000 orders and 5,388,500 cents, the numbers from before the mistake. If step 4
says that it can't log in, wait a few seconds. The login for the copy needed 37 seconds in our
run, and `gregale postgres bindings list shop-before` tells you when it is `ready`.

This is `merge.js`. It reads every row from the copy and adds the ones that the live database
doesn't have:

```js
const { Client } = require('pg');

async function main() {
  const past = new Client({ connectionString: process.env.RESTORED_DATABASE_URL });
  const live = new Client({ connectionString: process.env.DATABASE_URL });
  await past.connect();
  await live.connect();
  const { rows } = await past.query('select id, amount_cents, status, created_at from orders');
  const result = await live.query(
    `insert into orders (id, amount_cents, status, created_at)
     overriding system value
     select * from jsonb_to_recordset($1::jsonb)
       as r(id bigint, amount_cents int, status text, created_at timestamptz)
     on conflict (id) do nothing`,
    [JSON.stringify(rows)]
  );
  const now = await live.query('select count(*)::int as n from orders');
  console.log(`restored ${result.rowCount} rows; now ${now.rows[0].n}`);
  await past.end();
  await live.end();
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
```

It printed `restored 500 rows; now 1002`, and the shop answered
`{"orders":1002,"total_cents":5396984}`. That is the old total plus two orders of 4,242 cents.

The command runs in a separate VM with your app's code and settings. You don't deploy
anything, and no password ends up on your laptop. The copy is deleted after two hours by
itself.

## What to watch for when copying rows back

- **Rows that belong together.** If the `DELETE` also removed order lines, bring back the
  orders first and the lines second, from the same copy.
- **A wrong `UPDATE`.** `do nothing` keeps the live row. Use `do update set …` for the columns
  you want back, and only for the rows that were changed by mistake.
- **An emptied table.** After `TRUNCATE … RESTART IDENTITY`, new rows get old numbers again.
  Compare the numbers before you copy.
- **Big tables.** The script keeps all rows in memory. With more than a few hundred thousand,
  copy them in groups by `id`.

## A short copy or a full restore

|                      | `gregale postgres branch … --ttl 2h`      | `gregale postgres restore … --name`              |
| -------------------- | ----------------------------------------- | ------------------------------------------------ |
| Use it to            | Bring rows back, or see what changed      | Keep the copy, or move the app to it             |
| Counts as a database | No, if it lives 7 days or less            | Yes                                              |
| How many at once     | Hobby 2, Pro 5, Scale 20                  | As many as your plan has databases               |
| When it ends         | At its time limit, and it can't come back | When you delete it. You have 7 days to undo that |

Neither one changes the live database.

## What it costs

You can go back to any moment in the last 7 days, on every plan that has a managed database.
The Free plan has none.

| Plan  |       Price | Databases | Included restore history | Short copies at once |
| ----- | ----------: | --------: | -----------------------: | -------------------: |
| Hobby | $10 a month |         1 |                    1 GiB |                    2 |
| Pro   | $30 a month |         3 |                    5 GiB |                    5 |
| Scale | $99 a month |        10 |                   20 GiB |                   20 |

The history grows with how much your app writes, not with the size of the database. Above the
included amount it costs $0.21 per GB-month. With extra charges turned off there is a limit
instead: when a month's history passes twice the included amount, your databases keep only the
last 24 hours until the next month starts.

## How other hosts restore Postgres

| Host             | How far back                                                     | What you get                                                          |
| ---------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------- |
| **Gregale**      | 7 days                                                           | A new database, or a short copy                                       |
| **Supabase**     | 7 days or more with an add-on, from $100 a month on top of Pro   | The live project goes back and is offline meanwhile, or a new project |
| **Render**       | 3 days on a Hobby workspace, 7 on Pro                            | A new database                                                        |
| **Heroku**       | 4 days on Standard, 7 on Premium and Advanced, none on Essential | A new database                                                        |
| **DigitalOcean** | 7 days                                                           | A new cluster                                                         |
| **Railway**      | About 4 weeks, after you turn it on                              | A new service next to the old one                                     |

Checked on each host's own pages on December 26, 2026:
[Supabase backups](https://supabase.com/docs/guides/platform/backups) and
[pricing](https://supabase.com/pricing),
[Render](https://render.com/docs/postgresql-backups),
[Heroku plans](https://devcenter.heroku.com/articles/heroku-postgres-plans) and
[rollback](https://devcenter.heroku.com/articles/heroku-postgres-rollback),
[DigitalOcean](https://docs.digitalocean.com/products/databases/postgresql/how-to/restore-from-backups/),
[Railway](https://docs.railway.com/volumes/point-in-time-recovery).

The idea works on all of them: make a new database from before the mistake, then copy the
missing rows. Choose another host if you must go back further than 7 days, or if you need a
second database that takes over when the first one fails. A Gregale database runs in one place.

## Related

- [See who changed a row, and undo one change](/articles/postgres-row-history-who-changed-what)
- [Bring back a whole deleted database](/articles/recover-deleted-postgres-database)
- [Prove that your backups work](/articles/prove-postgres-backup-restores)
- [All database commands](/docs/postgres) and [plan limits](/docs/plans)
