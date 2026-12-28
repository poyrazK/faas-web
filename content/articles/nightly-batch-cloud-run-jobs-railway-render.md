**For a 90-minute nightly batch, compute is a few dollars a month on Cloud
Run Jobs, Railway or Render. Pick on how each host stops a run that hangs.
Our month of 30 runs plus one retry came to $3.64 on Cloud Run Jobs, $2.56 on
Railway and $1.60 on Render, at 1 vCPU and 2 GB. Cloud Run ends a stuck
task at the timeout you set. Render stops it after 12 hours. Railway keeps
billing it and skips every later run until someone notices.**

## The workload

These are calculations, not measurements. One run takes 90 minutes at 1
vCPU and 2 GB. It runs nightly, 30 times a month. One run fails after 60
minutes and is retried in full, so the month bills 46 hours of running
time: 165,600 seconds.

## The rates and limits

Checked 20 December 2026, against [Cloud Run
pricing](https://cloud.google.com/run/pricing) (Tier 1 regions, before the
free tier), [Cloud Run task timeout](https://cloud.google.com/run/docs/configuring/task-timeout),
[Railway pricing](https://railway.com/pricing), [Railway cron
jobs](https://docs.railway.com/reference/cron-jobs), [Render
pricing](https://render.com/pricing) and [Render cron
jobs](https://render.com/docs/cronjobs):

| Host           | Rate used                                                             | Longest run                                    | If the last run is still going      |
| -------------- | --------------------------------------------------------------------- | ---------------------------------------------- | ----------------------------------- |
| Cloud Run Jobs | $0.000018 per vCPU-second, $0.000002 per GiB-second                   | 10 minutes by default; set it, up to 168 hours | Your task timeout decides           |
| Railway        | $0.00000772 per vCPU-second, $0.00000386 per GB-second, on actual use | No automatic limit                             | The new run is skipped              |
| Render         | 1 CPU, 2 GB plan: $0.00058 per minute, $1 monthly minimum             | 12 hours                                       | At most one run is active at a time |

## The month

| Host           | Arithmetic                                               | Compute |
| -------------- | -------------------------------------------------------- | ------- |
| Cloud Run Jobs | 165,600 s × $0.000018 + 165,600 s × 2 GiB × $0.000002    | $3.64   |
| Railway        | 165,600 s × $0.00000772 + 165,600 s × 2 GB × $0.00000386 | $2.56   |
| Render         | 2,760 min × $0.00058                                     | $1.60   |

Excluded: Cloud Run's free tier and the Cloud Scheduler trigger, Railway's
plan fee, Render's workspace plan, egress, and the database the batch
writes to. Railway bills measured use, so a run that waits on I/O at 20%
CPU costs less there than the row shows. Cloud Run and Render bill what
you allocate.

## What changes the answer

### Sensitivity: a bigger machine

At 4 vCPU and 8 GB for the same 46 hours, the month is $14.57 on Cloud Run,
$11.18 on Render's 4 CPU / 8 GB plan and $10.23 on Railway at full use.
The order barely moves, and the bill still isn't the deciding factor.

### A hung run

Set Cloud Run's task timeout above your slowest normal run, for example
2 hours. A stuck task then stops there, at $0.16 of compute. Render stops
an active run after 12 hours, $0.42 on the 1 CPU plan. Railway doesn't
terminate deployments, and it skips each scheduled run while the previous
one is still active. A hung run costs $1.33 a day at full use, and you get no
batch output until someone stops it. On Railway, have the script enforce
its own deadline and exit.

### Give the script its own deadline

Whatever the host, a batch that stops itself is easier to reason about
than one a platform kills. Exit non-zero past a deadline you choose, and
record progress so a retry skips finished inputs:

```python
import sys, time

DEADLINE = time.monotonic() + 2 * 60 * 60   # 2 hours, above the slowest normal run

for item in pending_inputs():                # skips inputs already marked done
    if time.monotonic() > DEADLINE:
        sys.exit("deadline reached")         # non-zero: the platform records a failure
    process(item)
    mark_done(item)                          # the checkpoint a retry resumes from
```

### Retries

A retry from the start bills the failed part twice. Checkpoint the batch,
for example per input file, so a retry resumes. On our month, a resume
instead of a full rerun saves the 60 failed minutes.

| Need                                                | Pick                            |
| --------------------------------------------------- | ------------------------------- |
| Hard stop at a timeout you choose, retries per task | Cloud Run Jobs                  |
| Lowest bill for mostly idle, I/O-bound runs         | Railway, with your own deadline |
| Simple per-minute billing and a 12-hour safety stop | Render                          |

## On Gregale

A single 90-minute task doesn't fit on Gregale (we run it): a [job](/docs/jobs)
task is capped at 30 minutes on Pro and 60 on Scale. Split the batch into
tasks, one per input, with `gregale job run nightly --input=…
--parallelism 3`. Each task runs in its own VM with its own timeout and
retries, and a schedule policy decides overlap: `skip`, `replace` or
`allow`. Tasks bill GB-RAM-hours while they run: the month above at 2 GB
is 92 GB-RAM-hours, inside the 1,000 included with Pro. See
[fan out a batch job and retry only failed
inputs](/articles/batch-jobs-fan-out-retry-failed-inputs).

Related: [run a script on a schedule: cron hosting
compared](/articles/run-script-on-schedule-cron-hosting-compared),
[cron vs Airflow for a nightly pipeline](/articles/cron-vs-airflow),
[alert when a cron job stops running](/articles/alert-when-cron-job-stops-running),
[OpenAI's Batch API for nightly work](/articles/openai-batch-api-pricing-vs-live-queue)
and [AWS App Runner pricing with quiet hours](/articles/aws-app-runner-alternatives#if-you-stay-pause-the-quiet-hours).

Sources: the pricing and documentation pages linked above, checked 20
December 2026.
