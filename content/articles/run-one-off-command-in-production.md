**To run one command in production on Gregale, type `gregale app exec my-api -- <command>`.** It
starts a fresh VM from the version that is live, with the same code, variables, keys and
database. You see the output in your terminal, and the VM is gone when the command ends. Your
visitors don't notice. If you come from Heroku, this is `heroku run`. It is in preview, and
every plan has it.

We ran commands against a live shop on December 26, 2026:

| Command                                     | Result                                            |
| ------------------------------------------- | ------------------------------------------------- |
| A short script                              | 1.3 seconds from pressing Enter to the end        |
| Count the orders in the database            | 1,000, the real number. We didn't copy a password |
| Scripts that end with `3` and `7`           | The terminal got `3` and `7`                      |
| A script that never ends, 5 seconds allowed | Stopped after 6 seconds, with `124`               |
| The shop itself, during all of this         | Answered every request with `200`                 |

## Run it

```bash
# A script from your repository
gregale app exec my-api -- node scripts/backfill.js --since 2026-11-01

# Commands of your framework
gregale app exec my-api -- python manage.py createsuperuser --noinput
gregale app exec my-api -- bin/rails db:seed

# With a pipe, use a shell
gregale app exec my-api --shell -- 'ls /app | wc -l'
```

The part after `--` is run as you typed it.

## Run a script that isn't in the app

You need this more often than you think: something is wrong now, and the script to fix it isn't
deployed. You can send it along. With Node.js:

```bash
gregale app exec my-api -- node -e "$(cat fix-prices.js)"
```

With Python it is `python -c "$(cat fix_prices.py)"`. The script can use the packages that your
app has. We brought back 500 deleted orders this way, in 1.7 seconds. The whole story is in
[undo a bad DELETE](/articles/undo-bad-delete-postgres-point-in-time-restore).

A script like that changes real data. Three habits help:

1. **Count first.** Run the same `where` as a `select`, and read the number.
2. **Make a copy.** [A copy of the database](/articles/test-migration-postgres-branch-ttl) takes a
   few seconds. Try the script there.
3. **Use a transaction.** Look at the number of changed rows before you commit.

## Long commands

A command may run for an hour. Set the limit yourself if you know better:

```bash
gregale app exec my-api --timeout-seconds 300 -- node scripts/reindex.js
```

If you don't want to wait, start it and close your laptop:

```bash
gregale app exec my-api --detach -- node scripts/export.js
gregale app tasks list my-api
gregale app tasks show my-api TASK_ID
```

The first command gives you the ID at once. `show` tells you later how it ended and what it
printed.

| Flag                    | What it does                                              |
| ----------------------- | --------------------------------------------------------- |
| `--shell`               | Runs one text through the shell of the app, for pipes     |
| `--timeout-seconds N`   | Ends the command after N seconds. Without it, after 3,600 |
| `--max-output-bytes N`  | Keeps only the last part of a long output                 |
| `--detach`              | Doesn't wait for the end                                  |
| `--idempotency-key KEY` | Sending the same command twice starts it once             |

## In a script or a pipeline

The number that your command ends with becomes the number of `gregale app exec`. So `&&` and a
CI step work as you expect:

```bash
gregale app exec my-api -- node scripts/check-data.js && gregale deploy
```

For a migration, use the [release command](/docs/postgres-migrations) instead. It runs before
each new version, and the version doesn't go live if the migration fails. For something that
runs every night, use a [schedule](/articles/scale-to-zero-cron-jobs-event-triggers).

## What it can't do

- **Look inside a running copy.** The VM is a new one. It doesn't see the memory or the
  temporary files of the copies that serve your visitors. For those, read the
  [logs and crash reports](/articles/debug-production-5xx-crash-snapshots-and-profile-diffs).
- **Keep a file.** What the command writes to the disk is gone at the end. Send results to the
  database or a bucket, or print them.
- **Create tables with the normal login.** The app's login can read and write rows. A migration
  has [its own login](/articles/postgres-separate-migration-role-vs-app-role).
- **Give everybody a shell.** An open session with `-it` is in preview too, but your account may
  not have it yet. `gregale feature list` tells you. All commands on this page work without it.

## How other platforms do it

| Platform    | One command in production                                                                          |
| ----------- | -------------------------------------------------------------------------------------------------- |
| **Gregale** | `gregale app exec`, in a fresh VM of the live version                                              |
| **Heroku**  | `heroku run`, in a dyno of its own, for up to 24 hours                                             |
| **Render**  | One-off jobs, with the latest build and the service's variables                                    |
| **Railway** | `railway ssh -- <command>`, inside the running container. `railway run` runs it on your own laptop |
| **Fly.io**  | `fly ssh console --command`, on a running Machine. `fly machine run --rm` starts a new one         |

The difference matters when a command needs a lot of memory. Inside a running container it
takes that memory from your visitors.

Checked against each vendor's public documentation on December 26, 2026:
[Heroku](https://devcenter.heroku.com/articles/one-off-dynos),
[Render](https://render.com/docs/one-off-jobs),
[Railway ssh](https://docs.railway.com/cli/ssh) and [run](https://docs.railway.com/cli/run),
[Fly.io ssh](https://fly.io/docs/flyctl/ssh-console/) and
[machine run](https://fly.io/docs/flyctl/machine-run/).

## What it costs

The VM has as much memory as your app and is billed like a running copy, for each second until
the command ends. The time counts toward what your plan includes. That holds for Free, Hobby
($10 a month), Pro ($30) and Scale ($99). See [pricing](/pricing).

## Related

- [One-off commands, tested during an import of 200,000 rows](/features/one-off-commands)
- [Run a container image once, without an app](/articles/run-container-image-once)
- [All options for one-off commands](/docs/apps#open-a-shell-in-a-fresh-app-vm)
- [How running time is counted](/docs/billing)
