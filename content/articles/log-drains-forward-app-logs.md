**A log drain sends every line that your app writes to your own log service, a moment after it's
written.** On Gregale you set it up with one command. If the log service is down for a while,
your app doesn't notice, and the lines arrive later, in order.

We tried it on December 26, 2026, with a log service of our own:

| What we did                                              | What happened                                                  |
| -------------------------------------------------------- | -------------------------------------------------------------- |
| The app wrote an info, a warning and an error line       | All three arrived in well under a second, with the right level |
| Our log service answered `503`, nine times in 26 seconds | Gregale kept the lines and tried again                         |
| The log service came back                                | All 15 waiting lines arrived together, in order. None was lost |
| Meanwhile, the app                                       | Answered its visitors as fast as before                        |

## Set it up

```bash
LOG_TOKEN='Bearer …' gregale logs drain create --app my-api \
  --url https://logs.example.com/ingest --auth-header-env LOG_TOKEN
```

- **The key stays secret.** `--auth-header-env` names a variable that holds the value for the
  `Authorization` header. Does your service want its key in another header? Put the whole header
  into the variable, as `Name: value`. Gregale stores it encrypted and never shows it again.
- **The address must be public.** Private and local addresses are refused.
- **You choose the form.** `--kind http_json`, the default, sends each line as one JSON object.
  `--kind otlp` sends OpenTelemetry records, up to 100 lines at a time, with the trace ID of the
  request.

Does it work? Ask:

```bash
gregale logs drain list --app my-api
gregale logs drain health my-api DRAIN_ID
```

```text
Status:     healthy (active=true)
Queue:      0/0 records, 0/67108864 bytes pending
Delivered:  59  failed: 0  dropped: 0  retries: 17  dead-lettered: 0
```

This is our drain after the test. The 17 retries are from the time when the log service was down.

## What arrives

Your line stays as it is, in `line`. Around it, Gregale says where it comes from (shortened):

```json
{
  "app_id": "ac0c5751-…",
  "deployment_id": "2c549208-…",
  "instance_id": "079d52cb-…",
  "stream": "stdout",
  "level": "warn",
  "line": "{\"level\":\"warn\",\"msg\":\"payment provider slow\"}",
  "written_at": "2026-12-26T19:46:57.607Z"
}
```

- **`deployment_id`** is the release that wrote the line. Did an error start after a release? Then
  you see which one.
- **`level`** is read from your line: from its JSON, from marks such as `[error]` or
  `level=warn`, and from crashes such as `Traceback` or `panic:`.

## When the log service is down

Gregale waits a little longer after each try, up to 30 seconds in our test. Lines that the service
refuses again and again are set aside and counted, so a broken log service can't stop your app.
`gregale logs drain health` shows what is waiting, what arrived, what was lost, and the last error.

A drain sends at most 1 MiB of lines a second, and 4 MiB for a short time. Lines above that are
dropped, and counted too.

## Do you need one?

You can read logs on Gregale without a drain:

```bash
gregale logs my-api --since 30m
gregale logs my-api --level error
```

A drain is for keeping logs longer, for searching many apps in one place, or for a rule in your
company that says where logs must be. If you only want to hear about errors, look at
[error tracking without an SDK](/articles/error-tracking-without-sdk-grouped-issues) first.

## How other platforms compare

| Platform                      | Sending logs to your own service                                                                 | Plans                                    |
| ----------------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| **Gregale**                   | A drain for each app: JSON or OpenTelemetry, over HTTPS                                          | From Hobby, $10 a month. No price per GB |
| **Render**                    | Log streams for the whole workspace, over syslog or HTTPS. You can set another one for a service | Depends on the plan                      |
| **Vercel**                    | Drains to an HTTPS address, to Amazon S3 or to partner services                                  | Pro and Enterprise, $0.50 per GB         |
| **Heroku**                    | Drains over syslog or HTTPS. Its newer Fir generation sends OpenTelemetry                        | We found no price for it                 |
| **DigitalOcean App Platform** | Forwards to a few services, such as Papertrail, Datadog and OpenSearch                           | We found no price for it                 |
| **Fly.io**                    | You run its log shipper as an app of your own                                                    | You pay for that app                     |
| **Railway**                   | No setting for it. Its docs suggest a log forwarder, or sending logs from your code              | You pay for what you run                 |

Does your service only take syslog? Then Render or Heroku fits better. Gregale sends over HTTPS
only.

Checked on December 26, 2026:
[Render log streams](https://render.com/docs/log-streams),
[Vercel drains](https://vercel.com/docs/drains),
[Heroku log drains](https://devcenter.heroku.com/articles/log-drains),
[Heroku telemetry](https://devcenter.heroku.com/articles/heroku-telemetry),
[DigitalOcean log forwarding](https://docs.digitalocean.com/products/app-platform/how-to/forward-logs/),
[Fly.io log export](https://docs.fly.io/monitoring/exporting-logs),
[Railway logs](https://docs.railway.com/observability/logs).

## What it costs

Log drains are in beta. They have no price of their own. What a drain sends counts as outgoing
traffic of your app.

| Plan  | Monthly | Drains per app | Drains per account | Log lines per instance and hour |
| ----- | ------: | -------------: | -----------------: | ------------------------------: |
| Hobby |     $10 |              3 |                 10 |                          64 MiB |
| Pro   |     $30 |             10 |                 30 |                         256 MiB |
| Scale |     $99 |             25 |                100 |                           1 GiB |

See [pricing](/pricing).

## Related

- [Find all log lines of one failed request](/articles/find-logs-for-one-failed-request)
- [Get told about errors without an SDK](/articles/error-tracking-without-sdk-grouped-issues)
- [See which pages and routes get your traffic](/articles/request-analytics-route-country-referrer-no-script)
- [Docs: log drains](/docs/logs#log-drains)
