**Stay with cron while you have one pipeline and can say in one sentence how to
rerun a missed day. A marker file for each finished step gives you most of a
backfill. Move to Airflow when several pipelines depend on each other, when
missed days are common, or when people other than the author need to see and
rerun them. Airflow costs an always-on service: 14 processes and about 337 MB
in our test.**

| Three steps a day, one failed and one skipped day | Plain cron script     | Cron with step markers | Airflow                        |
| ------------------------------------------------- | --------------------- | ---------------------- | ------------------------------ |
| Notices the skipped day                           | No                    | Yes, a loop over dates | Yes, with catch-up or backfill |
| Reruns for the failed day                         | All 3 steps           | Load and report        | Load and report, or all 3      |
| Reruns for the skipped day                        | All 3, if you know it | All 3                  | All 3                          |
| Several days at once, with a limit                | No                    | No                     | Yes                            |
| Shows which day failed                            | Log file or email     | Missing marker         | Dashboard                      |
| Runs all the time                                 | Nothing               | Nothing                | Scheduler, API, database       |

## What we tested

On 22 December 2026 we ran a daily report with three steps (extract, load,
report). The load failed on 4 December. On 5 December the machine was "off", so
nothing ran. We then repaired both days with a plain script, with the script
below and, for the failed day, with Airflow 3.4.1 on Postgres 16. One laptop, one
run each.

## Why a small change to cron goes a long way

### The script that only runs what's missing

```bash
#!/bin/bash
set -euo pipefail
DAY=${1:-$(date -u -d yesterday +%F)}
mkdir -p done

step() {
  [ -e "done/$1-$DAY.ok" ] && return
  "./$1.sh" "$DAY"
  touch "done/$1-$DAY.ok"
}

step extract; step load; step report
```

Two ideas do the work. The **day is an argument**, so any day can run again
later. And each step leaves a marker **after** it succeeds. (On macOS, write the
default day as `date -u -v-1d +%F`.)

On our failed day, the second run skipped the extract and ran load and report.
The plain script extracted again as well.

### The loop that finds missed days

Cron doesn't run anything for the time a machine was off. Let the job look back
instead of only running yesterday:

```bash
for i in 7 6 5 4 3 2 1; do
  day=$(date -u -d "$i days ago" +%F)
  [ -e "done/report-$day.ok" ] || ./daily.sh "$day" || echo "failed: $day" >&2
done
```

It found both 4 and 5 December. Put `flock` in front so two runs never overlap,
and send an alert when the job hasn't finished by a certain time. Without that
alert, a machine that stays off tells nobody.

Keep the markers where the data is. If the disk is replaced, a marker table in
your database survives, and a file doesn't.

### What Airflow adds

Airflow stores the state of every step for every day. The same repairs are
commands or buttons:

```bash
airflow tasks clear daily_report --only-failed --downstream \
  -s 2026-12-04 -e 2026-12-04
airflow backfill create --dag-id daily_report \
  --from-date 2026-12-01 --to-date 2026-12-07 --max-active-runs 3
```

The first ran only load and report for the failed day. The second fills missing
days, three at a time. With `catchup=True` it creates missed days by itself when
the scheduler comes back. In our test, `catchup=False` created only the latest
one.

You also get retries for each step, dependencies between pipelines, logs in one
place and logins for your colleagues.

### What Airflow asks for

It needs a scheduler, a DAG processor, an API server and a database, all on day
and night. The docs recommend at least 4 GB of memory. They also say not to use
SQLite in production, and we saw why: our first backfill on SQLite stopped with
a locked database. Hosted, Amazon MWAA starts at about $212 a month and
Astronomer at about $256.

You'll also upgrade it. Plan a few hours for each upgrade, since DAGs can break.

## When to move

Count how many of these are true:

1. One pipeline waits for another one's output.
2. You repaired missed days more than twice last quarter.
3. Someone who can't log in to the server needs to rerun a day.
4. A full rerun takes hours or costs money.
5. More than about ten jobs, and nobody can list them all.

With none or one, keep cron. With three or more, Airflow or a similar tool saves
time. In between, add markers and alerts first, then look again in a quarter.

Consider Dagster or Prefect as well when you start fresh. If the steps are
really a business process, such as an order, a workflow engine fits better.

## Verify it

Turn off tomorrow's run on purpose. The day after, ask a colleague to repair it
from your notes. If they manage in ten minutes and the totals match, cron is
enough.

## On Gregale

Gregale (we run it) can take the cron part: a schedule sends an HTTP request to
your app, which wakes, does the work and sleeps again. Keep the markers in
Postgres and use the same loop. Requests can run up to 1 minute on Hobby, 5 on
Pro and 15 on Scale. Airflow itself isn't a fit there, because it must stay on.

Related: [where to run a script on a
schedule](/articles/run-script-on-schedule-cron-hosting-compared), [alert when a
cron job stops running](/articles/alert-when-cron-job-stops-running) and
[Temporal vs Airflow for
backfills](/articles/temporal-vs-airflow-backfills).

Sources: our test; Airflow on
[backfills](https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/backfill.html),
[catch-up](https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/dag-run.html),
[production
use](https://airflow.apache.org/docs/apache-airflow/stable/administration-and-deployment/production-deployment.html)
and
[requirements](https://airflow.apache.org/docs/apache-airflow/stable/installation/prerequisites.html);
[Amazon
MWAA](https://aws.amazon.com/managed-workflows-for-apache-airflow/pricing/) and
[Astronomer](https://www.astronomer.io/pricing/) prices. Checked 22 December 2026.
