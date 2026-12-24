**Cloudflare error 524, "a timeout occurred", means Cloudflare reached the
website's server, but the server didn't start its answer within 125 seconds.**
The connection worked; the request was too slow. To fix it on your own site,
find the slow request, then either make it faster, answer at once and finish
the work in the background, or start sending the response early. Raising the
timeout on your own server doesn't help, because it's Cloudflare that gives up.

## If you're visiting the site

A visitor can't fix a 524. Wait a few minutes and reload once: the server may
only have been busy. Don't reload over and over, because every try starts the
slow work again. If you were paying or uploading something, check whether it
went through before you repeat it. The server may have finished after
Cloudflare stopped waiting.

A "524" inside Roblox is a different thing: Roblox uses the same number when
you aren't authorized to join that experience.

## Which fix fits your request

| The slow request is                                  | Do this                                                                                   |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| An export, a report, an import, a video job          | [Answer 202 and finish in the background](#1-answer-at-once-and-finish-in-the-background) |
| An AI answer or anything that produces output slowly | [Stream the response](#2-start-the-response-early)                                        |
| A normal page that should be fast                    | [Find the slow part](#3-find-what-is-slow)                                                |
| A WordPress backup, import or update                 | Run it from WP-CLI or a cron job, not from the browser                                    |
| An admin tool only your team uses                    | [Go around Cloudflare for that tool](#4-go-around-cloudflare-or-raise-the-limit)          |
| A big upload to a slow server                        | Upload straight to object storage; the limit for sending is 30 seconds                    |

## Is it really your server?

Yes, for a 524 it is. Measure it without Cloudflare in the way. Use your
server's own address, and give it more time than Cloudflare does:

```sh
curl -s -o /dev/null --max-time 300 \
  --resolve example.com:443:203.0.113.10 \
  -w 'connect=%{time_connect}s  first byte=%{time_starttransfer}s\n' \
  https://example.com/slow-page
```

`connect` is small and `first byte` is large: that's a 524 in the making. We
ran it against a test server that waits 3 seconds, and got `connect=0.000292s
first byte=3.006853s`. If `connect` itself takes many seconds, you're looking at
a [522](/articles/cloudflare-error-522) instead.

## The timeouts involved

| Limit                                   | Value                                 | Can you change it?                                  |
| --------------------------------------- | ------------------------------------- | --------------------------------------------------- |
| Waiting for your server's answer        | 125 seconds                           | Only on an Enterprise plan, up to 6,000 seconds     |
| Sending the request to your server      | 30 seconds                            | No                                                  |
| Your own nginx, Apache or app server    | Whatever you set                      | Yes, but it doesn't extend Cloudflare's 125 seconds |
| A Cloudflare Tunnel in front of the app | Its own settings, and the 125 seconds | Both apply, and the shorter one wins                |

Many guides say 100 or 120 seconds. Cloudflare's documentation says 125 as of
24 December 2026. Don't build on the difference: aim for well under 100.

## Fixes

### 1. Answer at once and finish in the background

Accept the request, start the work, and return `202 Accepted` with an address
where the client can ask how it's going. No request is open for more than a
moment, however long the work takes. Cloudflare recommends the same for long
processes.

```js
import express from 'express';
import { randomUUID } from 'node:crypto';

const app = express();
const jobs = new Map(); // use a database table in production

app.post('/reports', (req, res) => {
  const id = randomUUID();
  jobs.set(id, { status: 'running' });
  buildReport()
    .then((result) => jobs.set(id, { status: 'done', result }))
    .catch(() => jobs.set(id, { status: 'failed' }));
  res.status(202).location(`/reports/${id}`).json({ id, status: 'running' });
});

app.get('/reports/:id', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) return res.status(404).json({ error: 'not_found' });
  res.set('Cache-Control', 'no-store').json(job);
});
```

With a report that takes 2 seconds, the first request came back in 7
milliseconds on our test machine, and the status address said `running`, then
`done`. The `no-store` header matters: without it, a cache rule can keep
serving "running" after the work is finished.

The work must also survive a restart. If the process can stop or scale down
while it runs, keep the job in a database or a queue rather than in memory.

> **On Gregale:** if the slow request is a webhook, Gregale can answer it for
> your app. A durable webhook endpoint verifies the sender's signature, stores
> the event and returns `202 Accepted` at once, then wakes the app and delivers
> the event, so the sender never waits on your handler. See [durable webhooks while scaled to zero](/articles/durable-inbound-webhooks-scale-to-zero).

### 2. Start the response early

The 125 seconds count until your server starts to answer. Send the headers
straight away, then send something small at least every 30 seconds while the
work runs. Server-sent events do this well:

```js
app.get('/stream', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
  res.flushHeaders();
  const beat = setInterval(() => res.write(': still working\n\n'), 15_000);
  buildReport()
    .then((r) => res.write(`data: ${JSON.stringify(r)}\n\n`))
    .finally(() => {
      clearInterval(beat);
      res.end();
    });
});
```

The first byte left our test server after 1 millisecond instead of 2 seconds.
Check that nothing in between holds the output back: nginx needs
`proxy_buffering off` for that path, or the header `X-Accel-Buffering: no` from
your app. One drawback: the status is already sent, so report a later failure
inside the stream.

### 3. Find what is slow

Log how long each request takes at the server, and look at the slowest paths
first. In nginx, add `$request_time` and `$upstream_response_time` to the log
format. On Cloudflare, Origin Analytics shows how slow the slowest 5% of your
server's answers are. The usual finds:

- a database query without an index, or one that reads a whole table;
- a call to another service with no time limit, so one slow partner holds
  everything up;
- all workers busy, so the request waits in a queue before it starts;
- a server short of CPU or memory, often at the same hour as a backup or a
  crawler.

### 4. Go around Cloudflare, or raise the limit

- **Use a second hostname.** Put the slow tool on a subdomain whose DNS record
  is set to "DNS only" (grey cloud). Cloudflare's timeout no longer applies, and
  neither does its protection, so put a login or an IP allow list on it.
- **Enterprise plans** can raise the Proxy Read Timeout to 6,000 seconds, with a
  Cache Rule or for the whole zone through the API. Cloudflare says to set it at
  least one second higher than you need.

### 5. Keep your own limits shorter

Set the timeouts behind Cloudflare, in nginx, the app server and the app's
database calls, to less than 125 seconds. The slow request then ends with your
own error, which can say what was slow, instead of Cloudflare's page.

## 524 compared with nearby errors

| Error                                 | What went wrong                                                             |
| ------------------------------------- | --------------------------------------------------------------------------- |
| [520](/articles/cloudflare-error-520) | The server answered with something Cloudflare couldn't use                  |
| [521](/articles/cloudflare-error-521) | The server refused the connection                                           |
| [522](/articles/cloudflare-error-522) | The connection never opened, or stayed silent right after it did            |
| **524**                               | The connection opened, and the answer took more than 125 seconds            |
| [504](/articles/504-gateway-timeout)  | A proxy between Cloudflare and the app gave up, and sent its own error      |
| 529                                   | Not from Cloudflare: a service such as Anthropic's API says it's overloaded |

## Running the app on Gregale

Gregale (we make it) hosts apps and APIs, and has limits of its own:

- **Slow requests end sooner, with a clear error.** An app must start its
  response within 30 seconds by default, or up to the plan's maximum (1 minute
  on Hobby, 5 on Pro, 15 on Scale) with
  `gregale app APP --request-timeout SECONDS`. Past it, the caller gets 503
  `request_budget_exceeded`, which names the limit and the observed time.
- **Quiet connections close after about 100 seconds** at Gregale's public edge.
  For a long response, send headers early and a heartbeat, such as an SSE
  comment line, at least every 60 seconds; see
  [long-lived streams](/docs/networking#long-lived-streams).
- **For long work, don't hold the request open.**
  `gregale invocation run --async` runs a request in the background and can
  call a webhook when it succeeds or fails, and the
  [504 guide](/articles/504-gateway-timeout) has more on that pattern.
- **Point custom domains straight at Gregale.** If a proxied (orange-cloud)
  Cloudflare record answers for the domain, Gregale can't obtain its
  certificate. See [custom domains](/docs/custom-domains).

If the 524 comes from an n8n Cloud webhook, n8n's own 100-second limit applies;
see [fixing an n8n Cloud webhook timeout](/articles/fix-n8n-cloud-webhook-timeout-524).
If the client hangs up before the server is done, nginx logs
[499](/articles/499-client-closed-request).

Sources: Cloudflare's [error 524](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-524/),
[connection limits](https://developers.cloudflare.com/fundamentals/reference/connection-limits/)
and [Tunnel settings](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/configure-tunnels/origin-parameters/)
documentation, checked on 24 December 2026. We ran the two code examples with
Node.js 26 and Express 5 on the same day, without Cloudflare in front.
