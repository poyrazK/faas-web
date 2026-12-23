**Give every request an ID, write that ID into each log line, and show it to the
user on the error page.** Then a support message that says "it failed at three
o'clock" turns into one search. Your host or proxy often creates the ID already.
On Gregale (we make it) it is in the `x-faas-request-id` header, both for your
app and in the answer. In our test one command showed the route, the status, the
time and the release for a failed request.

```sh
gregale logs shop --request 01a2a2f0b92c7b5a96c52fa59452291d
```

```text
2026-12-23T12:46:54.811Z http status=500 method=GET route="GET /export"
  latency=45ms request=01a2a2f0b92c7b5a96c52fa59452291d
  deployment=45889ae3-c62d-47f8-a5b8-f7cad7d35ab2 cold_boot=true
```

## Why a time isn't enough

An app with 20 requests per second writes a lot between 15:00:00 and 15:00:59.
Lines from different requests are mixed, because the app works on many of them
at once. The error is there, and so are the logs of 1,200 other requests.

Users don't know the exact time either. They know what they saw. So put the ID
where they can see it.

## Write it into every line

Read the ID once when the request comes in, and let the logger add it. With
Node.js you don't have to pass it through every function:

```js
import { AsyncLocalStorage } from 'node:async_hooks';
const context = new AsyncLocalStorage();

export const log = (level, msg, extra = {}) =>
  console.log(JSON.stringify({ level, msg, ...context.getStore(), ...extra }));

app.use((req, res, next) => {
  const requestId = req.get('x-faas-request-id') ?? crypto.randomUUID();
  context.run({ requestId }, next);
});
```

Now `log('error', 'payment refused')` has the ID, five functions deep.

Use one JSON object per line. A stack trace over ten lines becomes ten separate
log entries in most tools, and only one of them has the ID. Put the stack into
the JSON object as text.

## Show it to the user

```js
app.use((err, req, res, next) => {
  const { requestId } = context.getStore();
  log('error', err.message, { stack: err.stack });
  res.status(500).json({ error: 'Something went wrong', requestId });
});
```

On a page, write it small under the message: "Error code 01a2a2f0…, please send
it to us". An ID says nothing about the user or your system, so it is safe to
show. Don't show the error message itself.

## From the ID to the reason

1. Search for the ID. You get the route, the status and the release.
2. Look at the lines of your app with the same ID:
   `gregale logs shop --grep <id>`.
3. Ask whether others had the same error:
   `gregale logs shop --source http --status 500 --since 1h`.
4. Compare with the release before, if the errors started after one. See [what changed between two releases](/articles/see-what-changed-between-two-releases).

If you have no ID, `gregale logs shop --latest-request-error` opens the newest
failed request.

## Work that has no request

A cron job or a background task has no visitor and so no ID. Make one at the
start and use the same field name:

```js
context.run({ requestId: `cron-${crypto.randomUUID()}` }, sendInvoices);
```

If a request starts the task, save the request's ID with it and log both. Then
you can follow an order from the click to the email, even if the email goes out
an hour later.

## More than one service

If the request goes on to a second service, send the ID along. The common way is
the `traceparent` header, a standard of the W3C. It holds one ID for the whole
trip and one for each step. OpenTelemetry does this for you.

For two services, sending `x-request-id` yourself is enough.

## What we tested

We ran this on production on December 23, 2026, with a Node.js app and a route
that always fails:

- The ID was in the answer's header and in the request that our app got. Both
  were the same.
- `--request` with that ID showed one line with the route, the status `500`, 45
  ms, the release and the trace. It was there a few seconds later.
- Our app wrote the ID into its own JSON line, and `--grep` found it.
- `gregale debug trace <id>` found the trace of the same request, and said that
  the app had just been woken up.
- `--status 500` and `--latest-request-error` showed the failed requests.

In a version of the app that printed the plain error without the ID, `--grep`
found nothing. The platform can add the ID to its own line, but not to yours.

## How the options compare

| Platform | The ID is called    | Where you find it                                     |
| -------- | ------------------- | ----------------------------------------------------- |
| Gregale  | `x-faas-request-id` | `gregale logs --request`; also a header in the answer |
| Heroku   | `X-Request-ID`      | `request_id` in the router's log line                 |
| Render   | `Rndr-Id`           | `requestID` in the request logs, on Pro and higher    |
| Vercel   | Request ID          | Filter in the runtime logs                            |

Checked on December 23, 2026.

If you use Sentry or a similar service, add the ID as a tag there too. Then you
can go from the user's message to the error, and from the error to the logs.

## Check it yourself

1. Cause an error on purpose and look at what the user sees.
2. Search for the ID and count the lines. You want more than one.
3. Look for an error with a stack trace, and check that it is one entry.
4. Give the ID to a colleague and let them find the reason.
5. Check how long your logs are kept. A complaint can arrive after a week.

## Sources

Gregale facts come from the run above and [the logs guide](/docs/logs). Others,
checked December 23, 2026:
[Heroku request IDs](https://devcenter.heroku.com/articles/http-request-id),
[Render logs](https://render.com/docs/logging),
[Vercel runtime logs](https://vercel.com/docs/logs/runtime),
[W3C Trace Context](https://www.w3.org/TR/trace-context/).

## Related

- [Send production errors to the right team](/articles/send-production-errors-to-right-team)
- [Forward app logs with a log drain](/articles/log-drains-forward-app-logs)
- [Find and fix 5xx errors in production](/articles/debug-production-5xx-crash-snapshots-and-profile-diffs)
