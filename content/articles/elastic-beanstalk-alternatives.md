**Elastic Beanstalk itself is free; you pay for the EC2 instances, load
balancer and other AWS resources it creates. Moving off it is mostly
moving its configuration: `.ebextensions`, platform hooks, nginx
snippets, the Procfile and, on worker environments, `cron.yaml`. List those
first. Worker environments move most easily, because Beanstalk's SQS
daemon already delivers each job to your app as an HTTP POST, which most
alternatives can do too.**

| Elastic Beanstalk piece                       | What it becomes                                              |
| --------------------------------------------- | ------------------------------------------------------------ |
| `.ebextensions` `packages` and `commands`     | `RUN` steps in a Dockerfile                                  |
| `container_commands` with `leader_only: true` | A release step that runs once per deploy, such as migrations |
| `.platform/hooks/predeploy` and `postdeploy`  | Build steps and a post-deploy smoke test in CI               |
| `.platform/nginx/conf.d` snippets             | The platform's request limits, or your app's own settings    |
| `option_settings` environment properties      | Environment variables and secrets                            |
| `Procfile`                                    | The container's start command                                |
| Worker tier SQS daemon (POST to `localhost/`) | A queue that pushes HTTP, or a webhook to the same route     |
| `cron.yaml` periodic tasks                    | The platform's cron, calling the same URL                    |

## List what your bundle configures

We ran this script on a sample Node.js bundle on 20 December 2026. Run it
from the root of your source bundle.

```sh
#!/bin/sh
# List what an Elastic Beanstalk source bundle configures beyond the app.
echo "== .ebextensions keys"
for f in .ebextensions/*.config; do
  printf '%s: ' "$f"; grep -oE '^[a-z_]+:' "$f" | tr -d ':' | tr '\n' ' '; echo
done
echo "== Deployment policy, leader-only commands"
grep -h -A1 'aws:elasticbeanstalk:command:' .ebextensions/*.config | grep -E 'DeploymentPolicy'
grep -l 'leader_only: *true' .ebextensions/*.config
echo "== Platform hooks"; find .platform/hooks .platform/confighooks -type f 2>/dev/null
echo "== Proxy config";   find .platform/nginx -type f 2>/dev/null
echo "== Start and build"; cat Procfile Buildfile 2>/dev/null
echo "== Periodic tasks (worker tier)"; grep -E 'name:|url:|schedule:' cron.yaml 2>/dev/null
echo "== Saved configurations"; ls .elasticbeanstalk/saved_configs 2>/dev/null
```

```text
== .ebextensions keys
.ebextensions/01-packages.config: packages commands container_commands
.ebextensions/02-options.config: option_settings files
== Deployment policy, leader-only commands
    DeploymentPolicy: Immutable
.ebextensions/01-packages.config
== Platform hooks
.platform/hooks/postdeploy/01_smoke.sh
.platform/hooks/predeploy/01_deps.sh
.platform/confighooks/predeploy/01_reload.sh
== Proxy config
.platform/nginx/conf.d/upload.conf
== Start and build
web: node server.js
== Periodic tasks (worker tier)
 - name: "nightly-report"
   url: "/tasks/report"
   schedule: "0 23 * * *"
== Saved configurations
```

Watch for `files:` entries that write to `/etc/cron.d` or other host
paths. Our sample's cleanup job lived there, outside `cron.yaml`, and
would be lost in a container move unless you list it. If an nginx snippet
turns off buffering for streamed responses, the new host's proxy needs
the same; [MCP server behind Nginx](/articles/mcp-server-behind-nginx)
shows the symptom and the fix.

## Why the worker tier moves easily

Checked 20 December 2026, against AWS's [worker
environments](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/using-features-managing-env-tiers.html),
[deployment
policies](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/using-features.rolling-version-deploy.html)
and [platform
hooks](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/platforms-linux-extend.hooks.html)
documentation.

Beanstalk's daemon reads SQS and sends each message as an HTTP POST to
`http://localhost/`. A `200 OK` deletes the message; anything else returns
it to the queue after the error visibility timeout. `cron.yaml` adds
messages on a schedule, in UTC, with one instance chosen as leader through
DynamoDB. Your app is already a set of HTTP routes for jobs, so a push
queue or a cron that calls those routes replaces both.

## What replaces the deployment policies

| Beanstalk policy                             | What it does                                                         | Look for elsewhere                              |
| -------------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------- |
| All at once                                  | Deploys to every instance together, with a short outage              | Avoid; most platforms start new instances first |
| Rolling, with or without an additional batch | Replaces instances in batches                                        | Rolling deploys with health checks              |
| Immutable                                    | Launches a fresh set of instances, then swaps                        | New instances per release and one-step rollback |
| Traffic splitting                            | Sends a share of traffic to the new version for an evaluation period | Canary releases with automatic rollback         |
| Blue/green (swap URLs)                       | Swaps CNAMEs between two environments                                | Traffic switching without DNS changes           |

Beanstalk's own guide warns not to terminate the old environment after a
URL swap until DNS changes have propagated, because resolvers don't
always honor the record's TTL. During any rolling or canary release, old
and new versions answer at the same time; [API versioning while old and
new clients are both active](/articles/api-versioning-old-and-new-clients)
covers keeping both working.

## Which alternative fits

- **Amazon ECS, including ECS Express Mode:** you depend on VPC resources
  such as RDS, or on instance roles. See [moving off Fargate for a small ECS
  service](/articles/move-off-aws-fargate-small-ecs-service).
- **A container platform:** your app runs from a Dockerfile and keeps
  its state in a database and object storage.
- **Stay:** you rely on `.ebextensions` `Resources` to create other AWS
  resources with the environment.

## On Gregale

On Gregale (we run it), a production release of an app that's already
serving rolls out as a canary, 1%, then 10%, 50% and 100%, and rolls back
on its own if the new revision fails; a typical release reaches 100% in 3
to 5 minutes. Each pull request can get its own preview, and an earlier
revision is one command away. Worker routes move as they are: crons call
them on schedule, every minute at most. Gregale doesn't connect to your
VPC, so apps that read a private RDS database stay on AWS until it moves.

Related: [migrate an AWS App Runner service](/articles/migrate-aws-app-runner-service),
[AWS Lambda alternatives for an event-driven backend](/articles/aws-lambda-alternatives-event-driven) and
[canary vs blue-green vs rolling deployment](/articles/canary-deploys#canary-blue-green-or-rolling).

Sources: AWS Elastic Beanstalk pricing, worker environments, deployment
policies, blue/green deployments, platform hooks and saved configuration
documentation, checked 20 December 2026; the inventory run described
above.
