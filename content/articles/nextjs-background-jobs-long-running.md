**Don't run a long job inside a Next.js server action or route handler. In
our test, two page reloads during a 3-second report started it three times
and left three files, and the user waited 5 seconds for the last one. Write
a job row instead and return its ID at once. Let a separate worker claim
the row, and have the page poll the row. The same reloads then reused one
job and produced one file. A cancel stopped it within one step, and a
killed worker's job finished on the next worker.**

```ts
// app/reports/actions.ts
'use server';
import { prisma } from '@/lib/db';
import { requireUserId } from '@/lib/auth'; // your auth helper

export async function requestReport(month: string) {
  const key = `${await requireUserId()}:report:${month}`;
  // Insert a job, or return the one already queued or running for this key
  const [job] = await prisma.$queryRaw<{ id: bigint }[]>`
    INSERT INTO jobs (dedupe_key, status) VALUES (${key}, 'queued')
    ON CONFLICT (dedupe_key) WHERE status IN ('queued', 'running')
    DO UPDATE SET dedupe_key = EXCLUDED.dedupe_key
    RETURNING id`;
  return job.id.toString(); // the page stores ?job=<id> and polls it
}
```

## What we saw

Node 26 with its built-in `node:sqlite` on one machine, 20 December 2026.
The job had 10 steps of 300 ms and wrote one file at the end. "Reload"
means the client dropped its request after 1 second and sent the same
request again, which is what a user does after refreshing a page that
shows nothing.

| Scenario                                        | Result                                                                      |
| ----------------------------------------------- | --------------------------------------------------------------------------- |
| Work inside the request, two reloads, then wait | 3 runs, 3 files, user waited 5,065 ms                                       |
| Job row and worker, one reload during the run   | Same job ID reused, 1 run, 1 file, done in 3,266 ms                         |
| Cancel requested at 1.2 s                       | `cancelled` 115 ms later at 30% progress, no file                           |
| Worker killed with SIGKILL at 1.5 s             | Lease expired, the next worker claimed it: 2 runs, 1 file, done in 6,427 ms |

The inline handler kept running after each client left. Node doesn't stop
a handler when the request is aborted, so every abandoned run still did all
its work and wrote its file.

## How the job-row version works

### 1. The request only records intent

The server action inserts a row and returns its ID at once. A
unique index on the deduplication key, limited to `queued` and `running`
rows, turns a second click or a reload into the same job:

```sql
CREATE UNIQUE INDEX one_active ON jobs (dedupe_key)
  WHERE status IN ('queued', 'running');
```

### 2. A worker claims with a lease

The worker sets `status = 'running'` and a `lease_until` time in one
statement, and extends the lease after each step. If the worker dies, the
lease runs out and another worker claims the row. That's why the killed run
finished on a second attempt: steps must be safe to repeat.

### 3. Cancel is a flag the worker checks

The page sets `cancel_requested`; the worker checks it between steps and
stops. Cancel takes effect within one step, so keep steps short.

### 4. Write the file once, at the end

Write to a temporary name and rename it when complete. A reader sees the
whole file or none, and a retried run replaces it instead of adding a
second.

## Why not `after()` or a promise you don't await

Next.js [`after()`](https://nextjs.org/docs/app/api-reference/functions/after)
runs a callback once the response is sent. Its docs call it best-effort:
it runs in the request's process, isn't retried, and stops when the route
reaches `maxDuration` or the server stops. They send work that must
complete to a background job. An un-awaited promise has the same limits
and no record anyone can poll.

Checked 20 December 2026:

| Approach                           | Survives a reload                      | Survives a restart   | Progress the page can read | Cancel |
| ---------------------------------- | -------------------------------------- | -------------------- | -------------------------- | ------ |
| Work inside the request            | No, it starts again                    | No                   | No                         | No     |
| `after()` or an un-awaited promise | Yes, but a second click starts another | No                   | Only if you write it       | No     |
| Job row and worker                 | Yes                                    | Yes, after the lease | Yes                        | Yes    |

## Check it on your own app

Submit a job, reload the page twice, and count rows and files: one each.
Kill the worker process mid-run and confirm the job finishes after the
lease. Request a cancel and confirm no file appears.

## On Gregale

On Gregale (we run it), run the worker as a second service next to the
Next.js app, so both deploy from one commit and [share one managed
PostgreSQL database](/articles/fastapi-background-jobs-postgres) for the
job table. For heavier work, a [Gregale job](/docs/jobs) runs each task in
its own VM with retries. The task writes its file to object storage and
records it in an output manifest the app can read. See [download files
after a background job finishes](/articles/batch-jobs-fan-out-retry-failed-inputs#download-the-files-after-the-job-is-done).

Related: [hosting Next.js with Postgres outside
Vercel](/articles/host-nextjs-postgres-outside-vercel), [keeping Next.js
and Prisma inside a connection budget](/articles/nextjs-prisma-postgres-connection-budget)
and [polling an API until a job is done](/articles/poll-api-until-job-done-workflow).

Sources: the Next.js `after()` reference linked above, checked 20 December 2026. Results reproduced locally with Node 26 and `node:sqlite`.

For any framework, see [how to answer at once and finish the work in the background](/articles/return-response-and-finish-work-in-background).
