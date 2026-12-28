**A daily report by email needs a schedule, one query and an email API. The hard part is
sending it exactly once a day, also when something fails.** The trick is to try several
times each morning and write down when it worked. We built it on Gregale (we run it) with
60 lines of Node.js and Postgres. When the email service was down, the next try sent the
report, and the try after that sent nothing.

| Question                         | Our answer                                        |
| -------------------------------- | ------------------------------------------------- |
| Which day?                       | Yesterday, in the time zone of the business       |
| How do we send it only once?     | One row per day in a table, written after sending |
| What if the email service fails? | No row, so the next try sends it                  |
| How do we hear about a failure?  | An alert, not a missing email                     |

## The table that makes it safe

```sql
create table report_log (
  day date primary key,
  total_cents bigint not null,
  sent_at timestamptz not null default now()
);
```

One row means "this day is done". It is also a small archive of your totals.

## The day is harder than the query

Servers use UTC. Your business probably doesn't. A sale at 23:30 in New York is already
the next day in UTC, so a query with plain dates puts it in the wrong report.

Say the time zone in the query:

```js
const ZONE = 'America/New_York'; // the same zone as the schedule

const { rows } = await db.query(
  `select product, count(*)::int as orders, sum(cents)::int as cents
   from sales
   where sold_at >= $1::date::timestamp at time zone $2
     and sold_at < ($1::date + 1)::timestamp at time zone $2
   group by product order by cents desc`,
  [day, ZONE]
);
```

This also gets the two days a year right on which clocks change. Those days have 23 or 25
hours, and "24 hours back" is wrong on both.

Our own first version used one zone in the code and another in the schedule. Every run
was fine, and the report was about the wrong day for part of each night. Keep the zone in
one place.

## The job

```js
if (url.pathname === '/jobs/daily-report' && req.method === 'POST') {
  if (req.headers['x-faas-invocation-source'] !== 'cron') return json(res, 403, {});
  const { rows } = await db.query('select ((now() at time zone $1)::date - 1)::text as day', [
    ZONE,
  ]);
  const done = await db.query('select 1 from report_log where day = $1', [rows[0].day]);
  if (done.rowCount) return json(res, 200, { skipped: 'already sent' });
  return json(res, 200, await sendReport(rows[0].day));
}
```

Gregale sets that header itself and removes it from outside requests, so nobody on the
internet can start your report. On another host, use a secret in a header.

## Sending

```js
const reply = await fetch('https://api.resend.com/emails', {
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    authorization: `Bearer ${process.env.EMAIL_API_KEY}`,
    'idempotency-key': `sales-${day}`,
  },
  body: JSON.stringify({ from, to, subject: `Sales on ${day}: ${money(total)}`, html }),
});
if (!reply.ok) throw new Error(`email API answered ${reply.status}`);
await db.query(
  'insert into report_log (day, total_cents) values ($1, $2) on conflict (day) do nothing',
  [day, total]
);
```

There is one gap left. The email goes out, and then the app stops before it writes the
row. The next try would send it again. The `idempotency-key` closes that gap: Resend
remembers a key for 24 hours and doesn't send the same email twice.

Put the total in the subject line. Most days, that is all people read. And send the email
on days without sales too. If it doesn't come, you can't tell a quiet day from a broken
job.

## The schedule

```bash
gregale cron create --app my-report --path /jobs/daily-report \
  --schedule "0,20,40 7 * * *" --timezone America/New_York
```

It runs at 7:00, 7:20 and 7:40. On a normal day the first run sends the email and the
other two do nothing. A failed scheduled request isn't repeated by itself, so these two
are your second and third chance.

Then ask for a message when a run fails:

```bash
gregale alert create --app my-report --name report-failed --metric failed_invocations \
  --failure-source cron --comparison gte --threshold 1 --window-spec 1h \
  --webhook-url https://hooks.example.com/alerts --webhook-secret-stdin
```

## What we tested

We ran this in production on December 22, 2026, with an email service that we wrote for
the test, so no real emails were sent.

- **Email service down:** the run failed, and there was no row for the day.
- **Next run:** "Sales on 2026-12-21: $303.00", sent once, with the key
  `sales-2026-12-21`.
- **The run after that:** nothing was sent.
- **Late sales:** one at 23:30 New York time counted for that day, although it was 04:30
  the next day in UTC. One at 00:20 didn't.
- **The alert:** it reached our test address about a minute after we created the rule.

The app sleeps between runs. One run a day takes seconds, so a month of reports uses a
very small part of any plan.

## When to choose something else

- **You only need the numbers once in a while.** A saved query is enough.
- **The code is in GitHub and minutes don't matter.** A scheduled GitHub Actions workflow
  works. GitHub says that runs can be late at busy times, and that some can be dropped. In
  public repositories it also turns schedules off after 60 days without activity.
- **Many people want their own report.** Look at a reporting tool such as Metabase, where
  each person chooses what to get.
- **The query takes many minutes.** Run it as a [background job](/docs/jobs) instead of a
  web request.

## Check it yourself

1. Give the app a wrong email key and start a run. It should fail and leave no row.
2. Correct the key and run it twice. One email should arrive.
3. Add a sale at 23:59 and one at 00:01 in your zone. Look at which day they land on.
4. Let one run fail on purpose and see who gets the alert.

## Sources

Gregale facts come from the runs above, [cron jobs](/docs/crons) and
[alerts](/docs/alerts). Others, checked December 22, 2026:
[Resend idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys),
[GitHub Actions schedules](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows).

## Related

- [Retry failed cron jobs](/articles/why-cron-job-did-not-run#retry-only-what-can-succeed)
- [Get an alert when a cron job stops running](/articles/alert-when-cron-job-stops-running)
- [Build a price tracker](/articles/build-price-tracker-cron-postgres)
