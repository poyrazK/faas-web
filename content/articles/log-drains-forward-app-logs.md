**A log drain sends every line your app writes to your own logging service,
as it is written.** On Gregale, `gregale logs drain create` points an app's
output at any public HTTPS URL, as one JSON object per line or as
OpenTelemetry (OTLP/HTTP) log records. Drains are in beta on Hobby and above:
3 per app on Hobby, 10 on Pro and 25 on Scale, with no separate charge. This
page shows the setup, a production run, and how Render, Vercel, Heroku,
Fly.io and Railway handle the same job.

## Add a drain

```sh
LOG_TOKEN='Bearer …' gregale logs drain create --app my-api \
  --url https://logs.example.com/ingest --auth-header-env LOG_TOKEN
gregale logs drain list --app my-api
gregale logs drain health my-api <drain-id>
```

- `--auth-header-env` names an environment variable that holds the
  `Authorization` value (`Bearer …`), or one `Name: value` header for a
  service that takes its key in a header of its own. The value is stored
  encrypted and shown masked.
- `--kind http_json`, the default, posts each line as one JSON object.
  `--kind otlp` sends OTLP/HTTP log records in batches of up to 100 lines,
  with the request's trace id as `traceId`, the line's level as
  `severityText` and the app's slug as `service.name`, so an OpenTelemetry
  backend can link lines to traces without custom mapping.
- The URL must be public: private, loopback and link-local addresses are
  refused, including ones a hostname resolves to later.
- `gregale logs drain update` changes the URL or the credential, or pauses
  and resumes a drain; `delete` removes it.

## Verified on Gregale, December 8, 2026

The test app was a Node.js function whose `/log` route writes three JSON
lines: an info, a warn and an error. The drain pointed at a bin on
Gregale's free [webhook tester](/tools/webhook-tester), with a bearer token
in `--auth-header-env`.

- **Create.** The CLI printed `Kind: http_json`, `Enabled: true` and
  `Auth: ***`.
- **Delivery.** One request to `/log` produced three POSTs, one per line,
  each with `User-Agent: gregale-log-drain/1`,
  `Content-Type: application/json` and the `Authorization` header. They
  arrived 5.2 seconds after the lines were written.
- **Level.** The three bodies carried `"level": "info"`, `"warn"` and
  `"error"`, read from each line's own JSON `level` field. The original
  line is in `line`, unchanged.
- **Health.** `gregale logs drain health` printed:

```text
Status: healthy (active=true)
Queue: 0/0 records, 0/67108864 bytes pending
Delivered: 3 failed: 0 dropped: 0 retries: 0 dead-lettered: 0
```

The body of the warn line, with ids shortened:

```json
{
  "app_id": "ac0c5751-…",
  "account_id": "…",
  "tenant_id": "…",
  "deployment_id": "2c549208-…",
  "instance_id": "079d52cb-…",
  "node_id": "a3c159fd-…",
  "deployment_created_at": "2026-12-08T09:36:52.158212Z",
  "sequence": 3,
  "stream": "stdout",
  "level": "warn",
  "line": "{\"level\":\"warn\",\"msg\":\"payment provider slow\",\"ms\":2300}",
  "written_at": "2026-12-08T09:39:37.106746531Z"
}
```

`deployment_id` and `instance_id` tell you which release and which
instance wrote a line, so an error that starts after a deploy points at
the deploy. The level also comes from markers such as `[error]` or
`level=warn`, and from crash lines such as `Traceback` or `panic:`, the
same detection as `gregale logs --level`.

## When the destination is down

- Lines a destination keeps refusing are retried, then dead-lettered, so a
  broken drain never holds up your app. `health` shows the queue, the
  delivered and failed counts and the last error.
- A drain picks up where it left off after a restart or a change. Lines
  that were no longer available are counted as gaps in `health`.
- A drain delivers at most 1 MiB of lines a second, with bursts to 4 MiB.
  Lines past that are dropped and counted.
- If you move to a plan with fewer drains, the oldest enabled drains keep
  delivering and the rest pause as `inactive` until you upgrade or delete
  some.

## How other hosts forward logs

Checked on each host's own pages on December 8, 2026:

| Host    | How                                                                                                                                                | Plans                                                                             |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Gregale | Per-app drains: JSON per line over HTTPS, or OTLP/HTTP                                                                                             | Hobby ($10 a month) and above; no separate charge                                 |
| Render  | Log streams over syslog (TLS) or HTTPS to one default destination for the workspace                                                                | Omitting a service needs Pro; a per-service destination needs Scale or Enterprise |
| Vercel  | Drains                                                                                                                                             | Pro and Enterprise; $0.50 per GB                                                  |
| Heroku  | Syslog and HTTPS drains on Cedar-generation apps; Telemetry (OpenTelemetry) drains on Fir                                                          | Depends on the generation                                                         |
| Fly.io  | No drain setting: run the Fly Log Shipper, a Vector-based app, to ship logs to Datadog, S3, Logtail and others                                     | Billed as the app it runs in                                                      |
| Railway | No drain setting: forward stdout with a log forwarder such as Vector or Fluent Bit, or send logs from your code with a vendor SDK or OpenTelemetry | Billed as the service it runs in                                                  |

**Choose another host when:**

- **Your log service only takes syslog.** Gregale drains speak HTTP only;
  Render and Heroku's Cedar apps also send syslog.
- **You want one destination for every service without setting it per
  app.** Render's log stream has a workspace default; on Gregale each app
  gets its own drain, within the per-account limit.

If you forward logs mainly to hear about errors, you may not need to: failed
requests are already grouped into issues. See [error tracking without an
SDK](/articles/error-tracking-without-sdk-grouped-issues).

## Limits

| Plan  | Drains per app | Drains per account | Log output per instance per UTC hour |
| ----- | -------------: | -----------------: | -----------------------------------: |
| Free  |              — |                  — |                               16 MiB |
| Hobby |              3 |                 10 |                               64 MiB |
| Pro   |             10 |                 30 |                              256 MiB |
| Scale |             25 |                100 |                                1 GiB |

- A line is at most 1 MiB.
- Past the hourly output limit, Gregale writes one line saying so and drops
  the rest of that hour's output.
- Bytes a drain delivers count toward the app's monthly egress, like its
  own traffic.

## Sources

Gregale facts come from the production run above, `gregale logs drain` help
in CLI rc.398 and the [logs docs](/docs/logs#log-drains). Other hosts,
checked December 8, 2026:
[Render log streams](https://render.com/docs/log-streams),
[Vercel Drains](https://vercel.com/docs/drains),
[Heroku log drains](https://devcenter.heroku.com/articles/log-drains),
[Fly.io export logs](https://fly.io/docs/monitoring/exporting-logs/),
[Railway logs](https://docs.railway.com/guides/logs).

To make the lines useful, [write a request ID into each one](/articles/find-logs-for-one-failed-request).

For request counts and response times without an agent, see [metrics and logs on Gregale](/features/metrics-and-logs).
