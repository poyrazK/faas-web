**Keep webhooks, small transforms and API calls in Supabase Edge Functions.
Move work to a separate worker when it can use more than 2 seconds of CPU,
more than 256 MB of memory, or more than 400 seconds of clock time on a paid
plan. In our test, a 200-line webhook used under 5 ms of CPU. A one-million-row
CSV export used 1.4 seconds of CPU but 307 MB of memory, so it would stop on
the memory limit first.**

| Job, measured in Node on a laptop | CPU time | Peak memory seen | Inside Edge Function limits? |
| --------------------------------- | -------- | ---------------- | ---------------------------- |
| Webhook, 200 order lines, 31 KB   | < 5 ms   | 46 MB            | Yes                          |
| CSV export, 50,000 rows           | 0.10 s   | 76 MB            | Yes                          |
| CSV export, 250,000 rows          | 0.37 s   | 160 MB           | Close on memory              |
| CSV export, 1 million rows        | 1.45 s   | 307 MB           | No, memory                   |
| Same export, compressed           | 2.57 s   | 408 MB           | No, CPU and memory           |

## What we tested

On 22 December 2026 we ran each job in its own Node 26 process on an Apple M3
Pro laptop, and recorded process CPU time and resident memory. Rows were
generated in memory, so database time isn't included. Edge Functions run on
Deno in Supabase's own hardware, so read these as relative sizes, not
predictions. A slower server CPU reaches the 2-second limit with fewer rows.

The limits come from Supabase's documentation on the same day.

## Why the limits fail differently

| Limit                     | Free   | Paid plans | What the caller sees         |
| ------------------------- | ------ | ---------- | ---------------------------- |
| CPU time per worker       | 2 s    | 2 s        | 546, `WORKER_RESOURCE_LIMIT` |
| Memory                    | 256 MB | 256 MB     | 546, `WORKER_RESOURCE_LIMIT` |
| Wall clock                | 150 s  | 400 s      | The worker stops             |
| No response sent yet      | 150 s  | 150 s      | 504, `IDLE_TIMEOUT`          |
| Function size, CLI deploy | 20 MB  | 20 MB      | Deploy fails                 |

### CPU time isn't waiting time

Waiting for a database or an API doesn't count toward the 2 seconds. A
function that waits 20 seconds for a language model is fine; one that resizes
photos in JavaScript isn't. Libraries that need native threads, such as
sharp, don't run there at all.

### Background tasks share the limits

`EdgeRuntime.waitUntil()` lets the function answer before the work ends. The
task still runs inside the same worker, with the same memory, CPU and clock.
If the worker stops, the task is lost unless something else recorded that it
was due.

### A timeout doesn't undo work

A function that stops halfway may already have sent an email or written half
of a file. Any job you can't safely repeat needs a record outside the
function.

## Which functions should move

Go through your functions and ask three questions:

1. **Does its size depend on the customer?** An export that works for a
   10,000-row customer will meet the limit at your largest one.
2. **Would losing it halfway matter?** If yes, it needs a stored job and
   retries.
3. **Does it need native code or more than 20 MB of dependencies?** PDF
   rendering, video and image work usually do.

One yes is enough to move it. Everything else can stay.

## How to hand work to a worker

Keep the Edge Function as the entry point. It checks the user, records the
job, and answers `202` at once:

```sql
create table export_jobs (
  id uuid primary key default gen_random_uuid(),
  requested_by uuid not null,
  state text not null default 'pending'
    check (state in ('pending', 'running', 'done', 'failed')),
  attempts int not null default 0,
  file_key text
);
```

The worker claims a pending row, streams the rows to storage in pieces, and
marks it done. Name the file after the job's ID, so a second attempt replaces
the first file instead of adding another. Supabase Queues can hold the jobs
too: a message that isn't deleted before its visibility time ends is
delivered again.

A worker written in TypeScript can share code with the function; see
[TypeScript hosting beyond cloud
functions](/articles/typescript-hosting-beyond-cloud-functions) for where it
can run.

## What a worker costs

For 1,000 large exports a month at 10 seconds each, compute is a small
number wherever it runs:

- **AWS Lambda** at 1,769 MB: 17,690 GB-seconds, $0.29 at list price before
  the monthly free allowance.
- **An always-on container** with 512 MB on Railway: $5.00 of memory a month
  plus CPU, whether or not an export runs.
- **Edge Functions:** no extra charge inside the 2 million included
  invocations, then $2 per million, if the job fits.

So price isn't the reason to move. Reliability at your largest customer is.

## Verify it

Run your heaviest function against your largest customer's data in a preview
branch. Look for status 546 or 504 and the `sb-error-code` response header.
Then stop it halfway and check what a retry does.

## On Gregale

On Gregale (we run it) the worker can be a function or container that the
Edge Function calls over HTTPS. Pro allows requests of up to 5 minutes and
1,024 MB of memory, and Scale up to 15 minutes and 2,048 MB. It pauses about
a second after the last request, so 1,000 ten-second exports at 1,024 MB use
under 3 of Pro's 1,000 included GB-RAM-hours. It connects to your Supabase
database with the normal connection string. If all your functions are small,
stay on Edge Functions; a second platform is one more thing to run.

Related: [calling an external API from an Edge Function](/articles/supabase-edge-function-external-api-retries),
[AWS Lambda timeout limits](/articles/aws-lambda-timeout-limit) and
[durable inbound webhooks](/articles/durable-inbound-webhooks-scale-to-zero).

Sources: our measurements; Supabase [function
limits](https://supabase.com/docs/guides/functions/limits), [background
tasks](https://supabase.com/docs/guides/functions/background-tasks) and
[pricing](https://supabase.com/pricing).
