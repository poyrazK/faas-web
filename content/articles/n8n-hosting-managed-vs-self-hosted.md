**Pay for n8n Cloud when you run up to about 10,000 executions a month: 20 or 50
euros costs less than one hour of maintenance. Host n8n yourself when you need
more executions, your data must stay in your network, or flows must reach
private systems. A managed host such as Render or Railway sits in between: it
runs the server and the database, and you still own upgrades, the encryption key
and failed executions.**

| 10,000 executions a month     | n8n Cloud Pro            | Managed host (Render)  | Your own server with Docker |
| ----------------------------- | ------------------------ | ---------------------- | --------------------------- |
| Service                       | 50 euros                 | $25, 1 CPU and 2 GB    | About $14, 2 GB on AWS      |
| Postgres                      | Included                 | From $6                | On the same server          |
| Your time, our estimate       | 0 to 1 hour              | 1 to 2 hours           | 3 to 5 hours                |
| **Total at $90 an hour**      | **50 euros + up to $90** | **$121 to $211**       | **$284 to $464**            |
| Upgrades                      | n8n                      | You start them         | You                         |
| Backups                       | n8n; export flows too    | Host's Postgres backup | You                         |
| Encryption key                | n8n                      | **You**                | **You**                     |
| Failed and crashed executions | You                      | You                    | You                         |
| Execution limit               | 10,000                   | The server's size      | The server's size           |

## What we checked

Prices, licenses and documentation on 22 December 2026. The hours are our
estimate for one instance that a team depends on, so replace them with yours. We
also ran n8n 2.50.18 with Postgres and Redis on a laptop to see what a crash
leaves behind. We didn't rent any of these hosts or run n8n 3, which needs
Docker.

## Why the server is the small part

### Upgrades changed this year

n8n 3 became stable on 26 November 2026. Self-hosted n8n 3 runs **only in
Docker**. The npm package stays on version 2 and gets security fixes. If you run
`npx n8n` on a server, the move to Docker comes first. n8n has a migration
report in its settings that lists the flows to fix.

For any upgrade, copy the database, start the new version on the copy and run
your five most important flows. That's an hour or two each time, and n8n
releases often. Skipping them for a year makes the next one harder.

### A backup without the key is no backup

n8n encrypts saved credentials with `N8N_ENCRYPTION_KEY`. If you restore the
database on a new server without the same key, your flows are there and every
login in them is unusable. Keep three things, in two places:

- the Postgres dump
- the encryption key
- files, if you store binary data on disk

```bash
pg_dump "$N8N_DATABASE_URL" -Fc -f "n8n-$(date +%F).dump"
```

Then practice: restore the dump on another machine with the key, turn off all
schedules, and open one credential.

### Someone must look at failed executions

No option does this for you. In our test, a worker that was killed during a run
left the execution as **crashed**, and n8n didn't run it again. Add an error
workflow that sends a message, and check the list once a week.

## The license

The Community Edition is free under n8n's Sustainable Use License. You may use
it for your **own internal business purposes**. That covers your company's own
automations. Selling hosted n8n to customers, or building it into your product,
needs an agreement with n8n.

The free edition has no single sign-on, no environments or Git, no sharing of
flows between users and no log streaming. The self-hosted Business plan adds
single sign-on, sharing and Git at 667 euros a month for 40,000 executions. Log
streaming needs Enterprise. If you need single sign-on, compare that price, not
the free one.

## n8n hosting options

- **n8n Cloud:** Starter is 20 euros for 2,500 executions and 5 at once. Pro is
  50 euros for 10,000 and up to 50 at once. Both are billed yearly. An execution
  counts once, however many steps it has.
- **Render:** recommends 1 CPU and 2 GB at $25 and Postgres from $6. The free
  tier sleeps after 15 minutes, and then schedules don't run.
- **Railway:** bills used memory and CPU. Render's comparison puts a busy 2 GB
  service there at up to $40 a month. An idle one costs less.
- **Northflank:** starts at about $5 to $10 a month for a small setup, by its
  own guide. Costs grow with CPU and memory.
- **Your own server:** any Linux machine with 2 GB and Docker. n8n's one-line
  setup uses SQLite and suits a trial. For production, use Docker Compose with
  Postgres.

If your data must stay in the United States or the EU, ask each provider for the
region in writing. For n8n Cloud, that includes backups.

## Which to pick

| Your situation                              | Pick                       |
| ------------------------------------------- | -------------------------- |
| Up to 10,000 executions, public APIs        | n8n Cloud                  |
| 10,000 to 100,000 short executions          | Managed host               |
| Private databases, or data that can't leave | Your own server            |
| Single sign-on and Git are required         | Business or Enterprise     |
| Nobody will do upgrades                     | n8n Cloud                  |
| Hundreds of runs at the same time           | Self-hosted, in queue mode |

## Verify it

Before you decide, export your flows and count last month's executions. After
you decide, do one restore on a new machine and write down the minutes. If the
person who knows the key is on vacation, can someone else do it?

## On Gregale

We don't recommend hosting n8n on Gregale (we run it). n8n's schedules need a
process that stays on, and Gregale apps sleep between requests. It works well
next to n8n: move a slow or custom Python step into a small app and call it from
a flow over HTTP. The app starts for the call and sleeps after it.

Related: [when to move n8n to queue
mode](/articles/n8n-queue-mode-when-to-switch), [use any Python library with n8n
Cloud](/articles/n8n-cloud-python-libraries-fastapi) and [Trigger.dev vs
n8n](/articles/trigger-dev-vs-n8n).

Sources: n8n on [prices](https://n8n.io/pricing/), [hosting
options](https://docs.n8n.io/deploy/host-n8n), [version 3
changes](https://docs.n8n.io/changelog/v30-breaking-changes), its
[license](https://docs.n8n.io/n8n-community-license) and [Community
Edition](https://docs.n8n.io/deploy/host-n8n/community-edition-features); [Render on
n8n](https://render.com/hosting/n8n); [Railway
prices](https://railway.com/pricing); [Northflank's
guide](https://northflank.com/blog/how-to-self-host-n8n-setup-architecture-and-pricing-guide).
Checked 22 December 2026.
