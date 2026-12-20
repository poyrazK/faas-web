**`RuntimeError: Working outside of application context.` means a Celery
task used `current_app`, `db.session` or another Flask global, and the
worker never pushed an app context. Give every task its own context with
the `FlaskTask` pattern from Flask's Celery guide.** Don't fix it by pushing
one context when the worker starts: that shares one database session
between every task, and the first failed transaction breaks all the tasks
after it.

```python
from celery import Celery, Task
from flask import Flask

def celery_init_app(app: Flask) -> Celery:
    class FlaskTask(Task):
        def __call__(self, *args, **kwargs):
            with app.app_context():          # a fresh context, and session, per task
                return self.run(*args, **kwargs)

    celery_app = Celery(app.name, task_cls=FlaskTask)
    celery_app.config_from_object(app.config["CELERY"])
    celery_app.set_default()
    app.extensions["celery"] = celery_app
    return celery_app
```

```python
# If anything touches the database before the pool forks, give each child its own pool
from celery.signals import worker_process_init

@worker_process_init.connect
def fresh_pool(**_):
    with flask_app.app_context():
        db.engine.dispose(close=False)       # drop the parent's connections without closing them
```

## What we saw

Flask 3.1.3, Flask-SQLAlchemy 3.1.1, SQLAlchemy 2.1.10, psycopg 3.3.10,
Celery 5.7.0 with a Redis broker and PostgreSQL 16, on 20 December 2026. The
task inserted an invoice into a table whose primary key is the invoice
number. The prefork pool was set to fork, as it does on Linux.

| Setup                                                     | Result                                                                              |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| No app context                                            | `RuntimeError: Working outside of application context.`                             |
| `FlaskTask`, a context per task                           | INV-1 saved, a second INV-1 failed with `IntegrityError`, INV-2 saved               |
| One context pushed when the worker starts                 | After the `IntegrityError`, every later task failed                                 |
| Database touched before fork, `-c 4`, 40 tasks            | 4 children on 1 server connection: 36 saved, 1 `DuplicatePreparedStatement`, 3 lost |
| Database not touched before fork, `-c 4`                  | 4 server connections, 40 of 40 saved                                                |
| Touched before fork, `dispose(close=False)` in each child | 5 server connections (parent and 4 children), 40 of 40 saved                        |

With one context pushed at startup, the task after the duplicate failed
with:

```text
psycopg.errors.InFailedSqlTransaction: current transaction is aborted,
commands ignored until end of transaction block
```

`pg_stat_activity` showed the worker's connection as `idle in transaction
(aborted)`. Nothing rolled the session back, because the context, and the
session tied to it, never ended. With `FlaskTask`, the context's teardown
removed the session after each task, and the worker held no connections
after it exited.

The fork case was worse because it failed quietly. The parent opened a
connection while the app started, and the four forked children inherited
the same socket. Their queries interleaved on it: one task got a prepared
statement error, three were never saved, and the worker hung for more than
60 seconds on `SIGTERM`. With nothing opened before the fork, each child
opened its own connection and all 40 tasks were saved.

A clean stop worked: `SIGTERM` during an 8-second task started a warm
shutdown, the task finished, and the worker exited after 7.9 seconds.

## Why the error, or the next one, appears

### 1. The worker imports tasks without the Flask app

Celery runs the task function directly. Unless the task class pushes a
context, `current_app` and `db.session` have nothing to bind to. The
`FlaskTask` above does it for every task, including retries.

### 2. A context pushed once, at worker start

`app.app_context().push()` at module level makes the error go away and
creates the shared-session problem above. It looks fine in tests that
never fail.

### 3. The app touches the database at import time

`db.create_all()`, a warm-up query or a config lookup at startup opens a
connection in the parent. The prefork pool copies it into every child.
SQLAlchemy's pooling docs say a pool must not be shared across a fork; call
`engine.dispose(close=False)` in each child, or don't connect before the
fork.

### 4. The task creates its own app

Calling `create_app()` inside each task works but rebuilds the app and its
engine every time. Create the app once in the worker module and reuse it.

## Fixes, side by side

Checked 20 December 2026, against Flask's Celery pattern and SQLAlchemy's
pooling docs:

| Fix                                            | Context per task | Safe with prefork           | Notes                              |
| ---------------------------------------------- | ---------------- | --------------------------- | ---------------------------------- |
| `FlaskTask` from Flask's docs                  | Yes              | Yes, if nothing opens early | The documented pattern             |
| `with app.app_context():` in each task         | Yes              | Same                        | Easy to forget in one task         |
| `app.app_context().push()` at start            | No               | No                          | Shares one session for all tasks   |
| `worker_process_init` + `dispose(close=False)` | n/a              | Yes                         | Add it when startup touches the DB |

## On Gregale

Run the worker as a Compose service without `ports:`, which Gregale runs
as a background service, and the Flask app as the web service. Managed
PostgreSQL `read_write` URLs go through a transaction-mode pooler: your
driver's prepared statements work there, but session state such as `SET`
outside a transaction or `LISTEN` doesn't carry across transactions. Keep
each child's pool small; with `--concurrency 4`, four connections per
worker instance is enough. When the worker stops, Gregale sends the stop
signal and waits (15, 30, 60 or 120 seconds on Free, Hobby, Pro and Scale)
before it kills the process, so set a grace period longer than your
slowest task.

Related: [SQLAlchemy QueuePool limit reached](/articles/sqlalchemy-queuepool-limit-reached),
[Celery worker memory leaks](/articles/celery-worker-memory-leak),
[FastAPI and Celery in separate workers](/articles/fastapi-celery-separate-workers)
and [Postgres jobs for FastAPI](/articles/fastapi-background-jobs-postgres).

Sources: Flask's [Background Tasks with Celery](https://flask.palletsprojects.com/en/stable/patterns/celery/),
Flask-SQLAlchemy's [contexts page](https://flask-sqlalchemy.readthedocs.io/en/stable/contexts/)
and SQLAlchemy's [pooling with multiprocessing](https://docs.sqlalchemy.org/en/20/core/pooling.html#using-connection-pools-with-multiprocessing-or-os-fork),
checked 20 December 2026. Results reproduced locally with Flask 3.1.3,
Flask-SQLAlchemy 3.1.1, Celery 5.7.0 and PostgreSQL 16.15.
