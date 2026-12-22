**Pick Airflow for a scheduled import that needs backfills. It knows which day
each run belongs to, limits how many days run at once, and can rerun only the
failed step of one day. Pick Temporal when the import is part of a longer
process with outside events and waits. Temporal can backfill a schedule too, but
in our test its default setting ran one of seven missed days.**

| Seven missed days, 4 December fails | Airflow                             | Temporal                             |
| ----------------------------------- | ----------------------------------- | ------------------------------------ |
| Start the backfill                  | One command, or a form in the UI    | One command on the schedule          |
| Days run, default settings          | 7                                   | 1, the other 6 were skipped          |
| Days run at once                    | You set it, 3 in our test           | One after another, or all together   |
| What a failed day stops             | Nothing else                        | Nothing else                         |
| Rerun the failed day                | Whole day, or only the failed steps | Whole day, from the first step       |
| Late data for a finished day        | Rerun it as "completed"             | Start that day again under a new run |
| Processes in our test               | 14, about 337 MB                    | 1 server at 111 MB, plus your worker |

## What we tested

On 22 December 2026 we ran a daily import with three steps (extract, load,
report) for 1 to 7 December on a laptop. The load step failed on 4 December,
until we fixed it. One run per case:

- **Airflow 3.4.1** with the local executor and Postgres 16.
- **Temporal** with the Python SDK 1.38.0, its development server and a schedule
  at 02:00 each day.

The steps did almost nothing, so the times below show scheduling overhead only.
We didn't test workers on several machines.

## Why backfills suit Airflow

### The date is part of each run

Every Airflow run has a logical date. The code asks for it and loads that day,
whether it runs on time or a month later:

```bash
airflow backfill create --dag-id daily_import \
  --from-date 2026-12-01 --to-date 2026-12-07 \
  --reprocess-behavior none --max-active-runs 3
```

Six days succeeded and one failed, in 88 seconds. After the fix, there were two
ways to repair the failed day:

- The same command with `--reprocess-behavior failed` ran only 4 December, all
  three steps.
- `airflow tasks clear daily_import --only-failed --downstream` with that date
  ran only load and report. The extract wasn't repeated.

The second is the one you want when the extract takes an hour or calls a paid
API.

Two things surprised us. An Airflow DAG can have only one running backfill, so
the second was refused until the first had finished. And with `catchup=True`, a
new DAG at once creates every day since its start date.

### Temporal needs the right overlap setting

A Temporal schedule can backfill a time range:

```bash
temporal schedule backfill --schedule-id daily-import \
  --start-time 2026-12-01T00:00:00Z --end-time 2026-12-07T23:00:00Z \
  --overlap-policy BufferAll
```

The overlap policy decides what happens when a day is due and another one is
still running. `Skip` is the default: seven days were due at once, so one ran
and six were skipped, without an error. `BufferAll` ran all seven in order, in
3.6 seconds. `AllowAll` starts them all together, and then only your worker's
own limits protect the source system. There is no "three at a time" for a
backfill.

The workflow also has to read its day from the scheduled start time. If the code
uses the current date, all seven runs load today.

Rerunning the failed day started a new workflow that repeated its extract. You
can reset a workflow to an earlier point instead, but you do that per workflow.

## When a worker dies

**Temporal** restarts the interrupted step after its timeout. In a separate
test, that took 11 seconds with a 10-second timeout.

**Airflow** looks for tasks that stopped sending heartbeats, marks them failed
and retries them if the task has retries left. We didn't time this. Set
`retries` on every task: our test tasks had none, so any failure was final.

A repeated load must not double the rows in either system. Delete and insert the
day in one transaction, or merge on a key.

## What it costs to keep on

|                     | Airflow                                                                      | Temporal                                |
| ------------------- | ---------------------------------------------------------------------------- | --------------------------------------- |
| Self-hosted minimum | 4 GB of memory recommended, plus a database                                  | One server and a small Postgres         |
| Hosted              | Amazon MWAA from about $212 a month; Astronomer from about $256 plus workers | $50 per million actions                 |
| A daily import      | Pays for the always-on scheduler                                             | About 190 actions a month, about a cent |

For one import a day, Temporal's hosted bill is almost nothing, while hosted
Airflow has a floor. That changes when you have forty pipelines and people who
need to see them.

## Which to pick

| Your work                                         | Pick                         |
| ------------------------------------------------- | ---------------------------- |
| Daily or hourly loads with backfills              | Airflow                      |
| Analysts need to see and rerun days               | Airflow                      |
| An import that waits for a partner's approval     | Temporal                     |
| Imports started by customers, thousands a day     | Temporal                     |
| Temporal already runs your orders, and one import | Temporal, with `BufferAll`   |
| One script, one table                             | Cron and a list of done days |

## Verify it

Pause your schedule for three days, make the middle day fail, then backfill.
Count the runs, count how often each day was extracted, and check that the table
has each row once.

## On Gregale

Gregale (we run it) isn't an Airflow host: the scheduler has to stay on. For a
small import, a scheduled HTTP request can call an app that sleeps the rest of
the day, with a table of finished days for backfills. Requests can run for up to
15 minutes on Scale, so longer loads don't fit. If you have many dated
pipelines, use Airflow.

Related: [cron vs Airflow](/articles/cron-vs-airflow), [Dagster vs
Airflow](/articles/dagster-vs-airflow-backfill) and [Temporal
alternatives](/articles/temporal-alternatives).

Sources: our test; Airflow on
[backfills](https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/backfill.html),
[task
heartbeats](https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/tasks.html)
and
[requirements](https://airflow.apache.org/docs/apache-airflow/stable/installation/prerequisites.html);
Temporal on [schedules](https://docs.temporal.io/schedule) and
[prices](https://temporal.io/pricing); [Amazon
MWAA](https://aws.amazon.com/managed-workflows-for-apache-airflow/pricing/) and
[Astronomer](https://www.astronomer.io/pricing/) prices. Checked 22 December 2026.
