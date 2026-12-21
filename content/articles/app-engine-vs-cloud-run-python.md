**Moving a Python app from App Engine standard to Cloud Run takes one
deploy command, a Procfile and a Cloud Scheduler job per cron entry, but
four `app.yaml` settings have no direct equivalent: `static_dir`,
`login: admin`, `target_cpu_utilization` and fractional instance classes.
On cost, App Engine's 28 free instance-hours a day favor a short busy
window, and Cloud Run's request-based billing favors light traffic spread
across the day.**

```yaml
# app.yaml (App Engine)                 # Cloud Run equivalent
runtime: python312 # buildpacks detect Python
instance_class: F2 # --cpu 1 --memory 768Mi (see below)
entrypoint: gunicorn -b :$PORT -w 2 main:app # Procfile: web: gunicorn ...
automatic_scaling:
  max_instances: 5 # --max-instances 5
  max_concurrent_requests: 20 # --concurrency 20
  target_cpu_utilization: 0.65 # not settable; Cloud Run targets 60%
handlers:
  - url: /static
    static_dir: static # serve from the app or a bucket
  - url: /tasks/.*
    login: admin # verify the scheduler's OIDC token
```

## What we tested

On 21 December 2026 we wrote a small Flask app with a public route, a
static folder and a `/tasks/nightly` route called by `cron.yaml`, then a
Python script that reads `app.yaml` and `cron.yaml` and prints the Cloud
Run deploy command, the Scheduler jobs and a list of manual follow-ups. The
app ran under gunicorn locally with the translated settings: `/` returned
200, `/tasks/nightly` returned 403 without a bearer token and 200 with one.

The script flagged six follow-ups for our sample:

| `app.yaml` or `cron.yaml` entry | What changes on Cloud Run                                                                            |
| ------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `instance_class: F2` (0.5 vCPU) | Under 1 vCPU forces concurrency 1 and request-based billing, so we used 1 vCPU and 768 MiB           |
| `static_dir`                    | No static handler: serve files from the app (for example WhiteNoise) or from a bucket and CDN        |
| `login: admin` on task routes   | A public service lets the request through; check the scheduler's OIDC token or use a private service |
| `secure: always`                | `run.app` URLs are served over HTTPS; check redirects on your own domain                             |
| `target_cpu_utilization`        | Not settable; Cloud Run scales on concurrency and a 60% CPU target                                   |
| `schedule: every day 02:00`     | Cloud Scheduler takes unix cron: `0 2 * * *`, with its own time zone flag                            |

## Why it isn't a rename

### Entrypoints and builds

App Engine starts gunicorn for you when `entrypoint` is missing. Cloud Run's
Python buildpack [needs a Procfile or
`GOOGLE_ENTRYPOINT`](https://cloud.google.com/appengine/migration-center/run/compare-gae-with-run),
and `gcloud run deploy --source` reads only the Procfile.

### Instance classes don't map

F1 and F2 are a quarter and half of a vCPU with 384 and 768 MB. Cloud Run
accepts CPU below 1, but [then requires a maximum concurrency of
1](https://cloud.google.com/run/docs/configuring/services/cpu), request-based
billing and the first-generation environment. An app that served 20
requests per F2 instance needs 1 vCPU on Cloud Run to keep that.

### Cron becomes Cloud Scheduler

App Engine cron sends a `GET` with `X-Appengine-Cron: true` from
`0.1.0.2`, and [strips that header from outside
requests](https://cloud.google.com/appengine/docs/standard/scheduling-jobs-with-cron-yaml),
so a header check was enough. Cloud Run has no such header. Create a
Scheduler job with a service account that can invoke the service, and check
its token in the app, or keep task routes on a second service that only that
account can call.

### Rollback works the same way

Both keep old versions. App Engine splits traffic between versions by IP
address or cookie; Cloud Run moves percentages between revisions with
`gcloud run services update-traffic --to-revisions`. Deploy with
`--no-traffic --tag canary` to test a revision on its own URL first.

## What it costs

Checked 21 December 2026, against [App Engine
pricing](https://cloud.google.com/appengine/pricing) and [Cloud Run
pricing](https://cloud.google.com/run/pricing) for us-central1.

| Traffic pattern                             | App Engine F2                     | Cloud Run, 1 vCPU, 768 MiB           |
| ------------------------------------------- | --------------------------------- | ------------------------------------ |
| Busy 8 hours a day, idle at night           | $0 (16.5 F1-hours a day, 28 free) | $17.14 request-based after free tier |
| One short request every 10 seconds, all day | $30.42 (instance never stops)     | About $0 (26,000 busy seconds)       |
| One instance always on                      | $30.42                            | $46.03 instance-based                |

App Engine bills an F2 hour as two F1 hours at $0.05, and an instance keeps
accruing for 15 minutes after its last request, so steady light traffic
keeps it running. Cloud Run's request-based billing counts only time with a
request in flight: $0.000024 per vCPU-second and $0.0000025 per GiB-second,
after 180,000 free vCPU-seconds a month.

## Verify it

```bash
gcloud run deploy web --source . --region us-central1 --cpu 1 --memory 768Mi \
  --max-instances 5 --concurrency 20 --no-traffic --tag canary
gcloud scheduler jobs create http nightly-report --schedule '0 2 * * *' \
  --time-zone Europe/Berlin --uri https://SERVICE_URL/tasks/nightly \
  --oidc-service-account-email scheduler@PROJECT.iam.gserviceaccount.com
```

Open the `canary` URL, run the job once with `gcloud scheduler jobs run`,
then move traffic.

## On Gregale

On Gregale (we run it), a Flask app deploys from source with
`gregale deploy`, and a cron sends an HTTP `POST` to a path on your app on
a schedule, every minute at most on paid plans, waking the app if it was
paused. The app pauses about a second after its last request and paused time
isn't billed, so the "request every 10 seconds" row stays small. Hobby is
$10 a month for 5 apps with 200 GB-RAM-hours.

Related: [Cloud Run alternatives](/articles/cloud-run-alternatives),
[Cloud Run's concurrency setting under load](/articles/cloud-run-concurrency-setting) and
[Container Apps or App Service for one container](/articles/azure-container-apps-vs-app-service).

Sources: App Engine pricing, app.yaml reference, cron and traffic-splitting
documentation; Google's App Engine and Cloud Run comparison; Cloud Run
pricing, CPU, scheduler and rollout documentation, checked 21 December 2026;
the translation test described above.
