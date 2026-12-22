**Pick Dagster when old data gets corrected often and you need to know which
tables are now out of date. In our test, one corrected day was flagged and fixed
in 3 steps instead of 61. Pick Airflow when your backfills are mostly "run these
dates again" and your team already has Airflow DAGs. With Dagster, check the
monthly totals yourself: it did not flag our month report.**

| One month, 10 November corrected later | Dagster                         | Airflow                               |
| -------------------------------------- | ------------------------------- | ------------------------------------- |
| What it tracks                         | Tables and their partitions     | Runs and tasks                        |
| Finds the affected day by itself       | Yes, "unsynced"                 | No, you name the date                 |
| Steps to fix the day and the month     | 3                               | A day's 3 tasks, plus the month's DAG |
| Flags the month report                 | **No**, in our test             | No                                    |
| Rerun only failed steps                | Yes                             | Yes                                   |
| Always-on services                     | Web server, daemon, code server | API server, scheduler, DAG processor  |

## What we tested

On 22 December 2026, on a laptop:

- **Dagster 1.13.35:** raw orders and daily sales, both split by day for
  November, and one month report over all days. We ran the month, then corrected
  the raw orders of 10 November.
- **Airflow 3.4.1** with Postgres 16: a daily DAG with three tasks, seven days,
  one failing day, then the two ways to repair it.

These are small made-up numbers and a run each. The Airflow test had no month
report, so that row comes from how Airflow works: a DAG run for one date knows
nothing about another DAG's totals, unless you connect them.

## Why the corrected day is easier in Dagster

### Dagster compares data versions

Each Dagster asset can report a version of the data it wrote. We used the value
itself. A hash of the rows works too:

```python
@dg.asset(partitions_def=days, deps=[raw_orders], code_version="1")
def daily_sales(context):
    day = context.partition_key
    rows = build_sales(day)
    return dg.Output(None, data_version=dg.DataVersion(hash_rows(rows)))
```

The first run took 61 steps: 30 days of two assets, and the report. After we
corrected the raw orders of 10 November, Dagster marked exactly one partition of
daily sales as unsynced, with the reason "has a new dependency data version".
The other 29 stayed in sync. When we wrote the same value again, nothing was
flagged.

Without your own data version, Dagster makes up a new one for each run. Then
every rerun looks like a change.

### The month report was not flagged

After daily sales for 10 November was rebuilt, the month report still showed as
in sync, with the old total of 6,930. The right total was 8,708. Dagster skips
this check when an asset depends on **all** partitions of a dated parent.

So the UI looked fine and the report was wrong. Two ways to handle it:

- Rebuild the report after each repair. That is one step.
- Use an automation rule. The ready-made `eager()` rule ignored our corrected
  day, because it looks only at the latest partition by default. This version
  requested the day and then the report:

```python
condition = dg.AutomationCondition.eager().without(
    dg.AutomationCondition.in_latest_time_window()
)
```

It has a price: the rule also asked for a rebuild when we wrote the same value
again. Test it before you use it on expensive tables.

### Airflow does what you ask

Airflow doesn't know that the raw data changed. Someone has to say so:

```bash
airflow backfill create --dag-id daily_sales \
  --from-date 2026-11-10 --to-date 2026-11-10 --reprocess-behavior completed
```

That reruns the whole day. To rerun only some tasks, clear them with their
downstream tasks. The monthly report is usually another DAG that you start
yourself, or connect with Airflow's asset schedules.

It's clear and predictable. It depends on a person who remembers what uses
10 November.

## Time and hosting

|                      | Dagster                                           | Airflow                                            |
| -------------------- | ------------------------------------------------- | -------------------------------------------------- |
| Repair in our test   | Look at the flags, start 2 rebuilds after the fix | Know the date, start 1 rerun, then the month's DAG |
| Hosted, one person   | $10 a month + $0.04 per step: 93 steps are $13.72 | Amazon MWAA from about $212 a month                |
| Hosted, a small team | $100 a month + $0.035 per step                    | Astronomer from about $256 a month, plus workers   |
| Self-hosted          | Free, three services and a database               | Free, 4 GB of memory recommended and a database    |

Hosted Dagster prices count each asset you build or operation you run as a
credit. The $13.72 is one pipeline with three steps a day for 31 days, without
compute. With thousands of steps a day, compare again: 100,000 steps on the
$100 plan are $3,500.

## Which to pick

| Your situation                                        | Pick    |
| ----------------------------------------------------- | ------- |
| Sources send corrections for old days                 | Dagster |
| People ask "which tables use this one?"               | Dagster |
| New Python and dbt project, small team                | Dagster |
| Many existing DAGs and ready-made Airflow operators   | Airflow |
| Backfills are "run last week again"                   | Airflow |
| You need a managed service inside AWS or Google Cloud | Airflow |

## Verify it

Take one table and its monthly total. Change one old day in the source, repair
it the way your team would, and compare the total with a full rebuild. Write
down how many steps ran and how you knew which ones to run.

## On Gregale

Neither tool belongs on Gregale (we run it): both keep a scheduler on, and
Gregale apps sleep between requests. A single daily job with one table and no
corrections doesn't need either one. A scheduled request to an app plus a table
of finished days is enough there. When corrected inputs reach several tables,
use Dagster.

Related: [Temporal vs Airflow for
backfills](/articles/temporal-vs-airflow-backfills), [cron vs
Airflow](/articles/cron-vs-airflow) and [retry only the failed inputs of a batch
job](/articles/batch-jobs-fan-out-retry-failed-inputs).

Sources: our test; Dagster on [data
versions](https://docs.dagster.io/guides/build/assets/asset-versioning-and-caching),
[automation
rules](https://docs.dagster.io/guides/automate/declarative-automation/customizing-automation-conditions/customizing-eager-condition),
[services](https://docs.dagster.io/deployment/oss/oss-deployment-architecture)
and [prices](https://dagster.io/pricing); Airflow on
[backfills](https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/backfill.html);
[Amazon
MWAA](https://aws.amazon.com/managed-workflows-for-apache-airflow/pricing/) and
[Astronomer](https://www.astronomer.io/pricing/) prices. Checked 22 December 2026.
