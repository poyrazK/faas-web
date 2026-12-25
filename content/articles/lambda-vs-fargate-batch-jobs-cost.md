**For CPU-bound batch work, Fargate is about half the price of Lambda per
second of work: 1 vCPU and 2 GB on Fargate cost $0.0000137 a second in
us-east-1, and Lambda at 1,769 MB (its 1-vCPU size) costs $0.0000288. Lambda
still wins for jobs under about a minute when the alternative is one Fargate
task per job, because Fargate bills at least a minute plus the image pull.
Past 30 minutes, the limit since November 2026, Lambda can't finish a job at
all, and its default retries bill the failure three times.**

| 1,000 PDF jobs, median duration | Lambda x86 | Lambda Arm | Fargate, task per job | Fargate, 100 workers (wall time) | Jobs Lambda can't finish |
| ------------------------------- | ---------- | ---------- | --------------------- | -------------------------------- | ------------------------ |
| 10 seconds                      | $0.32      | $0.26      | $0.82                 | $0.61 (2 min)                    | 0                        |
| 1 minute                        | $1.94      | $1.55      | $1.35                 | $1.38 (11 min)                   | 0                        |
| 5 minutes                       | $9.71      | $7.76      | $5.04                 | $5.08 (57 min)                   | 0                        |
| 10 minutes                      | $20.37     | $16.29     | $9.66                 | $9.70 (114 min)                  | 10                       |
| 20 minutes                      | $57.23     | $45.78     | $18.91                | $18.94 (228 min)                 | 213                      |

## What we modeled

On 21 December 2026 we priced one batch of 1,000 single-threaded PDF jobs
at five median durations. Job lengths varied around the median (log-normal,
so a few took two or three times as long). On 25 December we ran the model again
with Lambda's new 30-minute limit. Prices are us-east-1 on-demand
list prices from the AWS price list that day:

- **Lambda:** $0.0000166667 per GB-second on x86, $0.0000133334 on Arm,
  $0.20 per million requests, at 1,769 MB. The Arm column assumes the same
  speed as x86; measure your own code before counting on it.
- **Fargate:** $0.04048 per vCPU-hour and $0.004445 per GB-hour on x86, for
  1 vCPU and 2 GB. Each task was billed 30 seconds of image pull and
  startup before work began. Pool workers stayed up 5 minutes after the
  queue emptied.

At the 20-minute median, $33.12 of Lambda's $57.23 went to 213 jobs that
hit the 30-minute timeout three times each and produced nothing. Counted per
completed file, Lambda cost $73 per 1,000 there. Doubling Fargate's startup
to 60 seconds added $0.16 to the 10-second row and under $0.50 to the
others.

## Why the totals split this way

### Lambda's second costs twice Fargate's

Lambda gives a function [one vCPU at 1,769
MB](https://docs.aws.amazon.com/lambda/latest/dg/configuration-memory.html),
and you pay for all of that memory whether the PDF library uses it or not.
Fargate prices CPU and memory separately, so 1 vCPU with 2 GB costs 2.1 times
less per second. For long jobs that ratio is the whole story.

### The 30-minute wall turns into three bills

Lambda's maximum timeout is [1,800
seconds](/articles/aws-lambda-timeout-limit), up from 900 before November 19, 2026.
A function you had set to 900 keeps that value until you raise it. When an asynchronous invocation
fails, [Lambda runs it two more
times](https://docs.aws.amazon.com/lambda/latest/dg/invocation-async-error-handling.html)
by default, waiting one minute and then two. A job that always needs 40
minutes times out on every attempt, so each one bills 90 minutes. Set the
retry count to 0 for timeouts, and route large files to a container before
they start.

### Fargate's minimums hurt short jobs

Fargate [bills per second with a 1-minute
minimum](https://aws.amazon.com/fargate/pricing/), counted from the start of
the image pull until the task stops. A task per 10-second job pays for at
least 60 seconds. Ten long-running workers pulling from a queue brought the
10-second batch down to $0.20, but took 19 minutes instead of 2.

### Wall time is the trade

Lambda runs up to 1,000 concurrent executions per Region by default, so the
whole 10-second batch finishes in about the length of its slowest job. A
Fargate pool is only as fast as its worker count, and every extra worker
adds its startup and idle tail to the bill.

## Retries that don't cost three times

- Put the files on a queue, not in direct invocations, and give each message
  a visibility timeout longer than the slowest job.
- Send messages that fail twice to a dead-letter queue and look at them;
  a malformed PDF fails the same way every time.
- Make each job write its output under a key derived from the input, so a
  rerun overwrites rather than duplicates.
- On Fargate, [Spot](https://aws.amazon.com/fargate/pricing/) is up to 70%
  off and suits this work if a job can restart after an interruption. Arm
  Fargate cut the 5-minute batch from $5.04 to $4.06 in the same model.

## Verify it

```bash
# Stop Lambda from retrying jobs that will time out again
aws lambda put-function-event-invoke-config --function-name pdf-job \
  --maximum-retry-attempts 0

# Compare your real durations against the timeout
aws cloudwatch get-metric-statistics --namespace AWS/Lambda \
  --metric-name Duration --dimensions Name=FunctionName,Value=pdf-job \
  --statistics Maximum --period 86400 \
  --start-time 2026-12-14T00:00:00Z --end-time 2026-12-21T00:00:00Z
```

If the daily maximum sits near your timeout, 1,800,000 ms at most, some of your jobs are already
paying for retries.

## On Gregale

On Gregale (we run it), a Compose service without `ports:` runs as a
background worker next to your web app, and you pay for memory while it
runs, in GB-RAM-hours at the app's RAM, with no separate CPU line. A
1 GB worker that processes the 5-minute batch above for 94 hours uses 94 of
the 1,000 GB-RAM-hours in the $30 Pro plan. HTTP requests stop at the plan's
timeout (5 minutes on Pro, 15 on Scale), so long files belong in a worker,
not a request.

Related: [fan out a batch and retry only the failed inputs](/articles/batch-jobs-fan-out-retry-failed-inputs),
[moving a small ECS service off Fargate](/articles/move-off-aws-fargate-small-ecs-service) and
[what a queue worker costs when no jobs arrive](/articles/queue-worker-cost-when-idle).

Sources: AWS Lambda pricing, memory, quotas and asynchronous invocation
documentation; AWS Fargate pricing; the AWS price list API for us-east-1,
all checked 21 December 2026, and Lambda's timeout on 25 December 2026; the cost model described above.
