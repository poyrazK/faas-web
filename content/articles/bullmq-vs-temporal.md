**Keep BullMQ while each job can finish or fail on its own. Move to Temporal
when one process has several steps, waits for days and must know which steps are
done. In our test, both ran the interrupted step again after a crash. The
difference is state: with BullMQ you store it, and with Temporal the engine
does.**

| Order with a two-day wait            | BullMQ                            | Temporal                       |
| ------------------------------------ | --------------------------------- | ------------------------------ |
| Work continued after a worker crash  | About 73 s, default settings      | 11 s, with a 10 s step timeout |
| Finished step ran again              | No, one job per step              | No                             |
| Two-day wait                         | A delayed job in Redis            | A timer in the workflow        |
| Wait survives a Redis or server kill | Only if Redis saves each write    | Yes, stored in its database    |
| "Where is order 1042?"               | Your own table                    | The workflow's history         |
| Changing the steps                   | Deploy, and check the queued jobs | Version the workflow           |
| What you run                         | Redis and workers                 | Server, database and workers   |

## What we tested

On 22 December 2026 we ran one order on a laptop, once with each: authorize the
payment, reserve stock, wait two days, capture. The calls went to a fake
provider that counts them.

- **BullMQ 6.9.0** with Redis 8.4.0 on Node 26.5, one job per step, default
  settings.
- **Temporal** with the Python SDK 1.38.0 and its development server.

We killed the worker with `kill -9` during "reserve". Separately, we killed
Redis two seconds after adding the two-day job. We didn't wait two real days, so
the test shows what survives a crash, not what happens on day two.

## Why the wait decides it

### The worker crash is not the difference

BullMQ gives each running job a lock. When the worker died, the lock ran out and
another worker took the job about 73 seconds later. "Authorize" had been called
once and "reserve" twice. Temporal gave the same counts, only sooner.

So both need an idempotency key on calls that write. Neither engine can tell
whether the first "reserve" got through.

### The delayed job is only as safe as Redis

With the default Redis configuration, the two-day job was **gone** after we
killed Redis. Redis had not written a snapshot yet. With the append-only file
turned on, the job was still there.

```bash
redis-server --appendonly yes --maxmemory-policy noeviction
```

BullMQ's production guide asks for both settings. The second stops Redis from
removing queue keys when memory runs out. The append-only file normally syncs
once a second, so a power failure can still lose the last second. BullMQ now
also offers a Postgres backend, and still recommends Redis as the better tested
choice.

### The state you have to store yourself

A BullMQ order is a set of jobs that know nothing about the whole order. For the
two-day wait you need to add:

- a table with the order, its current step and each step's result
- a check at the start of "capture" that the order wasn't canceled
- a way to remove the delayed job, or ignore it, when the customer cancels
- a job that looks for orders which stopped moving

That is one table and maybe 200 lines. It's fine for one process. By the third,
you are maintaining a small workflow engine.

BullMQ's flows help with part of it: a parent job waits for its child jobs. They
don't cover "wait two days or until the customer cancels".

## What Temporal asks in return

- **A server and a database.** That's one more system to upgrade and restore, or
  a bill at $50 per million actions on Temporal Cloud.
- **Workers that stay on.** Same as BullMQ. Temporal can also start workers on
  AWS Lambda and Google Cloud Run, in [public
  preview](https://docs.temporal.io/serverless-workers).
- **A rule about code.** Workflow code must replay the same way. When we added a
  step while an order was open, the order stopped with an error until the old
  code was back. Two-day orders mean that you deploy during open orders every
  day, so you need versioning from the start.

## Keep BullMQ, or move

| Your case                                         | Pick                            |
| ------------------------------------------------- | ------------------------------- |
| Emails, thumbnails, syncs: one step each          | BullMQ                          |
| Many short jobs per second                        | BullMQ                          |
| One process with two or three steps               | BullMQ and a state table        |
| Several processes with waits, cancels and refunds | Temporal                        |
| Support asks where an order is stuck              | Temporal, or a good state table |
| Nobody has time to run another server             | A hosted engine                 |

You can also use both. Keep BullMQ for the short jobs and start a workflow only
for the orders.

## Verify it

In a test environment, add a job with a two-day delay. Kill Redis with `kill -9`
two seconds later, start it again and look for the job. Then cancel an order
during its wait and check that "capture" doesn't run.

## On Gregale

A BullMQ or Temporal worker asks its queue for work all day, so it is a poor fit
for Gregale (we run it), where apps sleep between requests. Gregale has its own
code-first workflows, in preview on Hobby and above: steps in your app, waits up
to 30 days on Hobby and 90 on Pro, no worker and no fee per step. If your
BullMQ setup works and its jobs are short, leave it where it is.

Related: [move BullMQ jobs to durable
workflows](/articles/durable-workflows-nodejs#moving-a-bullmq-flow-over), [delayed tasks without
Redis](/articles/delayed-tasks-without-redis-scale-to-zero) and [what
self-hosted Temporal costs](/articles/temporal-self-hosted-cost).

Sources: our test; BullMQ on [stalled
jobs](https://docs.bullmq.io/guide/workers/stalled-jobs), [delayed
jobs](https://docs.bullmq.io/guide/jobs/delayed),
[flows](https://docs.bullmq.io/guide/flows), [going to
production](https://docs.bullmq.io/guide/going-to-production) and
[Postgres](https://docs.bullmq.io/guide/postgresql); Temporal on [step
timeouts](https://docs.temporal.io/develop/python/activities/timeouts) and
[prices](https://temporal.io/pricing). Checked 22 December 2026.
