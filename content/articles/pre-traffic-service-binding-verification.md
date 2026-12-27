**Your tests can pass, and the new version still can't reach the database.** The password was
changed last week, the variable has a typo, or the bucket belongs to another account. On
Gregale you can put a new version online without visitors and let Gregale test its connections
from there. Only when they work do you send people to it.

We staged two versions of one app in production on December 26, 2026, each with a Postgres
database and a file bucket:

| Version | Database | Bucket                                         | What we did                                   |
| ------- | -------- | ---------------------------------------------- | --------------------------------------------- |
| First   | Passed   | **Failed**: the image had no root certificates | It got no visitors. The old version kept them |
| Second  | Passed   | Passed                                         | Moved all visitors to it                      |

Each check took less than ten seconds. For the second version we wrote a Dockerfile that
installs the missing certificates.

## How to do it

```bash
# 1. Put the new version online, without visitors
gregale deploy --no-traffic
gregale release list my-api          # the first line is the new version

# 2. Test everything it is connected to
gregale app binding verify my-api --release RELEASE_ID --all --require-complete

# 3. Send the visitors to it
gregale release traffic promote --app my-api --release RELEASE_ID
```

This is what step 2 shows for a database and a bucket that work:

```text
Object-storage binding canary: my-api → GREGALE_S3_FILES (read access only)
Environment    PASSED (all six binding environment variables are present)
Configuration  PASSED (path-style S3 configuration validated)
Connection     PASSED (S3 endpoint returned a response)
Authorization  PASSED (injected credentials were accepted for bucket listing)
Bucket access  PASSED (read-only bucket listing succeeded; write access was not checked)

PostgreSQL binding canary: my-api → DATABASE_URL
Environment    PASSED (environment variable is present in this deployment)
Configuration  PASSED (database connection URL parsed)
Connection     PASSED (authenticated database connection established)
Query          PASSED (read-only SELECT 1 succeeded)
```

Each step says where a problem is. A missing variable stops at `Environment`, and a wrong password
stops at `Connection`. The keys are never printed.

## Why this is better than a health check

Most health checks answer "the program has started". They don't touch the database, and they
shouldn't: if the database has a short problem, all copies of the app would be restarted at the
same moment.

This check runs once, before anybody depends on the version. It runs in a separate VM that is
made from the new version, with the same variables, the same files and the same network rules.
So it also finds problems that you can't see from your laptop. Our missing certificates are one
of them. A laptop always has them, and a small Linux image often doesn't.

Read which step failed before you decide what to do. Our app is written in Node.js, which
brings its own certificates, so it could have connected anyway. A program in Go, or a script
that calls `curl`, would have failed in front of your customers.

## In a script

The command ends with an error code if one connection fails. So a script stops by itself:

```bash
gregale app binding verify my-api --release "$RELEASE" --all --require-complete &&
  gregale release traffic promote --app my-api --release "$RELEASE"
```

In our run the first version ended with `1` and the second with `0`.

`promote` also has a flag for this, `--require-bindings`. It refused our broken version, as it
should. But on December 26 it refused the good one too, with "Bindings gate unavailable". Until
that is fixed, use the two commands above.

If your build machine often loses its connection, add `--release-policy --durable` to the check.
Gregale then keeps the progress on its side, and you can
[continue where it stopped](/docs/binding-verification-runs).

## What it checks, and what it doesn't

| Connected thing          | What Gregale does                               | What it doesn't tell you                       |
| ------------------------ | ----------------------------------------------- | ---------------------------------------------- |
| Managed Postgres         | Logs in and runs `SELECT 1`                     | Whether your tables fit the new code           |
| Bucket                   | Asks for a list with one file (`ListObjectsV2`) | Whether the app may write, unless you allow it |
| Another service of yours | Finds it by name and asks for access            | Whether its answers are right                  |
| An outside API           | Calls a page that you name                      | Whether your account there has enough credit   |

Two notes from our tests:

- **Service calls can look broken when they aren't.** In a second project, the check said that
  our API may not call its stock service. Real calls worked. Make such a call yourself before
  you believe the answer.
- **A small image may lack certificates.** Ours was built without a Dockerfile. In a Dockerfile
  that starts from `node:22-slim`, install the package `ca-certificates`.

So also open the new version yourself. A staged version has no visitors, but you can give it an
[address of its own](/articles/stable-url-for-one-deployment-alias) and click through the pages
that matter.

## How other platforms compare

| Platform             | What stands between a new version and your visitors                        |
| -------------------- | -------------------------------------------------------------------------- |
| **Gregale**          | A test of each connection, made from the new version                       |
| **Fly.io**           | A command that you write, run in a temporary Machine during the deploy     |
| **Heroku**           | A command that you write. If it fails, the old release stays               |
| **Render**           | A page that you choose must answer with 2xx or 3xx                         |
| **Railway**          | A page that you choose must answer with 2xx. Railway keeps asking it later |
| **Google Cloud Run** | A startup check decides when a new copy is ready                           |

On all of them you can write a small script that logs in to your database. On Gregale you don't
have to write it, and it covers what you connect next month too.

Checked against each vendor's public documentation on December 26, 2026:
[Fly.io](https://fly.io/docs/reference/health-checks/),
[Heroku](https://devcenter.heroku.com/articles/release-phase),
[Render](https://render.com/docs/health-checks),
[Railway](https://docs.railway.com/deployments/healthchecks),
[Cloud Run](https://docs.cloud.google.com/run/docs/configuring/healthchecks).

## What it costs

There is no price for the check. It runs for some seconds in a VM of your app, and that time
counts like any other. A managed Postgres needs Hobby ($10 a month), Pro ($30) or Scale ($99).
Buckets are on every plan, Free too. See [pricing](/pricing).

## Related

- [Start with 1% of the visitors](/articles/canary-deploys), which is what a normal deploy does
- [Try a new version in production before users get it](/articles/test-new-version-in-production-before-users)
- [Change a key without downtime](/articles/zero-restart-secret-rotation)
- [What can be connected to an app](/docs/service-bindings) and [private services](/docs/internal-services)
- [Every check before a release](/docs/service-bindings-before-promote)
