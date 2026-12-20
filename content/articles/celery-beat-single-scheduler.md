**Celery Beat has no lock of its own: every Beat process you start sends
every scheduled task. Run exactly one Beat, as its own process, and make
the deploy stop the old one before the new one starts. If you can't
guarantee that, use a scheduler with a lock, such as RedBeat, and make the
task itself safe to run twice.** `django-celery-beat` stores the schedule in
your database, but it does not stop two Beat processes from both sending it.

```bash
# One worker service, scaled as you like
celery -A proj worker -l info

# One Beat service, never more than one copy
celery -A proj beat -l info --scheduler redbeat.RedBeatScheduler
```

```python
# settings.py (RedBeat: a Redis lock, so a second Beat waits instead of sending)
CELERY_REDBEAT_REDIS_URL = "redis://cache:6379/1"
CELERY_REDBEAT_LOCK_TIMEOUT = 25        # seconds a dead leader keeps the lock
CELERY_BEAT_MAX_LOOP_INTERVAL = 5       # how often Beat wakes up to check
```

Celery's periodic tasks guide says it directly: you have to make sure only
one scheduler is running for a schedule at a time, or tasks run twice.

## What we saw

Celery 5.7.0, Django 6.0.11, django-celery-beat 2.9.0 and celery-redbeat
2.4.2 with a Redis 8.4 broker, on 20 December 2026. One task, `tick`,
scheduled every 5 seconds, recorded each run in Redis. We counted runs over
31 seconds.

| Setup                          | Runs in 31 s | Each tick ran |
| ------------------------------ | ------------ | ------------- |
| One Beat, default scheduler    | 5            | once          |
| Two Beats, default scheduler   | 12           | twice         |
| Two Beats, `DatabaseScheduler` | 12           | twice         |
| Two Beats, RedBeat             | 6            | once          |

Two Beat processes are what a rolling deploy creates for a few seconds, or
what you get when Beat runs inside every web or worker container with
`celery worker -B`. Moving the schedule into the database
(`django_celery_beat.schedulers:DatabaseScheduler`) changed where the
schedule lives, not how many processes send it.

With RedBeat, the second Beat sent nothing while the first held the lock.
Then we stopped the leader two ways:

- **SIGTERM** (a normal deploy): the leader released the lock and the
  standby sent the next tick 6.1 s after the last one, close to the normal
  5 s.
- **SIGKILL** (an out-of-memory kill or a lost host): the lock stayed until
  it expired. The gap between two runs was 26 s, the 25 s lock timeout plus
  the loop interval. A task due in that window ran late, not twice.

We also ran a `crontab(minute='*')` schedule through two deploy shapes with
the default scheduler:

- **Start the new Beat, then stop the old one** (8 s of overlap around the
  minute): the 08:36 run happened twice.
- **Stop the old Beat, then start the new one** (with a fresh schedule
  file): the 08:39 run never happened. Beat does not catch up on a minute
  it was not running for.

So the deploy order decides which failure you get: overlap gives
duplicates, a gap skips a run.

## Why a schedule runs twice

### 1. Beat runs in more than one container

`celery worker -B` embeds Beat in the worker. Scale the worker to three
replicas and you have three schedulers. Run Beat as its own process with a
single replica, and keep `-B` for local development.

### 2. The deploy overlaps the old and new Beat

Most platforms start the new container before stopping the old one so web
traffic never drops. For Beat that means a few seconds with two
schedulers. Either stop before start for the Beat service, or use RedBeat,
whose lock makes the second process wait.

### 3. The schedule file was copied between containers

The default `PersistentScheduler` keeps last-run times in a local
`celerybeat-schedule` file. A new container starts with an empty one and
doesn't know what the old Beat already sent. In our stop-then-start test,
the minute the new Beat wasn't running for was simply skipped. This causes
an extra or missing run around a deploy, not a steady double.

### 4. The task itself is not safe to repeat

Even with one scheduler, a task can run twice when a worker dies after
starting it and the message is delivered again. Give each run a key, such
as the schedule name and the slot time, and skip a key you have already
done. In our test, a `SET slot:<time> NX` guard in Redis cut the
two-Beat duplicates from 12 to 6.

## Which scheduler to use

Checked 20 December 2026, against the Celery, django-celery-beat and RedBeat
docs:

| Option                           | Prevents a second sender | Schedule lives in | Cost                               |
| -------------------------------- | ------------------------ | ----------------- | ---------------------------------- |
| Default `PersistentScheduler`    | No                       | Local file        | Lost on a fresh container          |
| `django-celery-beat`             | No                       | Database          | Editable in the Django admin       |
| RedBeat                          | Yes, Redis lock          | Redis             | A killed leader blocks for the TTL |
| A platform cron that calls a URL | Depends on the platform  | Platform          | Needs an HTTP endpoint             |

`django-celery-beat` is still useful when people edit schedules in the
admin. It just isn't a lock. If you keep it, run one Beat and add an
idempotency key to the task.

## On Gregale

A Compose service without `ports:` runs as a background worker: it runs all
the time and requests never wake it. Give the Beat service `deploy:
replicas: 1` and the worker service its own count. Gregale sends the stop
signal and waits before it kills the process: 15, 30, 60 or 120 seconds on
Free, Hobby, Pro and Scale. Start Beat with `exec` (or a single command) so
the signal reaches it, which lets RedBeat release its lock.

If the scheduled work can run as an HTTP request, a
[Gregale cron](/docs/crons) replaces Beat for that schedule: each scheduled
time produces one run, your app receives it at most once with an
`X-Faas-Invocation-Id` header, and `--skip-if-running` skips a time while
the previous run is still going. The handler has 30 seconds, or the app's
request timeout; longer work belongs in a job.

Related: [prevent overlapping cron jobs](/articles/prevent-overlapping-cron-jobs),
[why a cron job did not run](/articles/why-cron-job-did-not-run),
[Celery retries with backoff and jitter](/articles/celery-retry-backoff-jitter)
and [Celery vs Dramatiq](/articles/celery-vs-dramatiq).

Sources: Celery's [periodic tasks guide](https://docs.celeryq.dev/en/stable/userguide/periodic-tasks.html),
the [django-celery-beat docs](https://django-celery-beat.readthedocs.io/en/latest/)
and the [RedBeat docs](https://redbeat.readthedocs.io/en/latest/), checked
20 December 2026. Run counts reproduced locally with Celery 5.7.0,
django-celery-beat 2.9.0, celery-redbeat 2.4.2 and Redis 8.4.0.
