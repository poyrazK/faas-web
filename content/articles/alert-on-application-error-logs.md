**Your app can answer every request with `200` and still fail at its real work.** A report isn't
sent, a payment isn't booked, and no health check notices, because the page loads. The app did
write it down, though, in its log. On Gregale you can get a message when too many error lines
appear there. You don't need a second logging service for it.

We built that case in production on December 26, 2026. A page starts a report and answers `200`,
but the mail server refuses the login:

| What the app wrote                      | What happened                                             |
| --------------------------------------- | --------------------------------------------------------- |
| Five normal lines with the word "error" | No message. That is right, because nothing had failed     |
| Four error lines within a second        | A message after 48 seconds. The page still answered `200` |
| Nothing more for five minutes           | A second message: the problem is over                     |

## Set it up

Choose a password for the messages, so that your receiver can check them later. Then make the
rule:

```bash
printf '%s\n' "$ALERT_SECRET" | gregale alert create --app my-api --name "error lines" \
  --metric log_error_lines --comparison gte --threshold 3 --window-spec 5m \
  --webhook-url https://example.com/hooks/gregale --webhook-secret-stdin \
  --notify-resolved
```

In words: tell me when the app writes three or more error lines in five minutes, and tell me
again when it is over. You can also send it to [email, Slack or PagerDuty](/docs/alerts#notification-channels)
instead of an address of your own.

Three is a good number for a test and too small for a busy app. Look at a normal day first:

```bash
gregale logs my-api --level error
```

This shows the same lines that the rule counts. Set the number a little above what you see
there.

## What counts as an error line

Gregale looks at the level of a line, not at its words. These count:

- a JSON line with `"level":"error"`, or `fatal` or `critical`
- a line that starts with `ERROR:` or contains `[ERROR]`
- a crash, such as a Python `Traceback` or a Node.js `TypeError: …`

A normal line that says "report sent, no error" doesn't count. This is why it pays to write logs
as JSON:

```js
try {
  await sendReport(report);
} catch (err) {
  console.error(JSON.stringify({ level: 'error', msg: err.message, report: report.id }));
}
```

If your code catches an error and writes nothing, no rule in the world can see it.

## Check that the message is real

Anybody can send a request to your webhook address. Gregale signs each message, so check the
signature before you act on it. It is made from the time, the ID of the message and the exact
body:

```js
const crypto = require('node:crypto');

function isFromGregale(id, timestamp, rawBody, signature) {
  const expected = crypto
    .createHmac('sha256', process.env.ALERT_SECRET)
    .update(`${timestamp}.${id}.${rawBody}`)
    .digest('hex');
  const got = signature.replace(/^sha256=/, '');
  return (
    got.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected))
  );
}
```

The [alerts documentation](/docs/alerts#configure-an-alert) names the headers. In our run the
signature matched. The event is called `alert.fired` when the problem starts and
`alert.resolved` when it ends. The same message can arrive twice, so remember its ID.

Your receiver should run somewhere else than the app it watches. If that app is down, so is the
receiver.

## Try it before you need it

We put our test into a [small example you can run](/examples/alert-on-application-error-logs.zip).
It makes a new app, writes normal lines and then error lines, waits for the signed message, and
deletes the app again. Use a test account on Hobby or higher:

```bash
bash drill.sh
```

The button that sends a test message checks only the way to your receiver. It doesn't tell you
whether your app's errors are counted. The drill does.

## Which alert finds which problem

| Problem                                | What to watch                                                                  |
| -------------------------------------- | ------------------------------------------------------------------------------ |
| The app is down                        | An uptime check                                                                |
| Pages answer with an error             | The share of failed requests                                                   |
| Pages work, the work behind them fails | Error lines, as on this page                                                   |
| A nightly job never started            | [An alert for silence](/articles/alert-when-cron-job-stops-running)            |
| The same bug, again and again          | [Errors grouped by cause](/articles/error-tracking-without-sdk-grouped-issues) |

An error-line rule counts lines for the whole app. It doesn't know which customer was hit, or
whether ten lines are ten problems or one.

## How other platforms do it

| Platform    | Built-in alerts                                                                                            |
| ----------- | ---------------------------------------------------------------------------------------------------------- |
| **Gregale** | Error lines, failed requests, response time, failed jobs and more. By webhook, email, Slack or PagerDuty   |
| **Heroku**  | Limits on response time and failed requests, on Standard and Performance dynos                             |
| **Railway** | Limits on CPU, memory, disk and network. Failed deploys by webhook                                         |
| **Render**  | Email or Slack for a failed deploy, a failed cron job or an unhealthy service. Logs can go to another tool |

Checked on December 26, 2026: [Heroku](https://devcenter.heroku.com/articles/metrics),
[Railway](https://docs.railway.com/observability),
[Render notifications](https://render.com/docs/notifications) and
[log streams](https://render.com/docs/log-streams).

## What it costs

Alerts are part of Hobby ($10 a month), Pro ($30) and Scale ($99). Free has none. See
[pricing](/pricing).

## Related

- [Everything Gregale can alert you about](/features/alerts)
- [Send your logs to another tool](/articles/log-drains-forward-app-logs)
- [Readable error traces for bundled Node.js code](/articles/readable-stack-traces-minified-node)
- [Send each error to the team that owns the file](/articles/send-production-errors-to-right-team)
