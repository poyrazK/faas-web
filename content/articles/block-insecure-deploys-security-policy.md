**To keep a vulnerable or unsigned image out of production, put the check in
the deploy itself, not in one CI step: the platform should refuse a release
unless the scan of that exact image is fresh, complete and clean.** On
Gregale, `gregale app my-api security --security-policy=enforce` is meant to
do this for one app, on top of a security posture report and an abuse scan
that already run on every deploy today. We tested all three modes on
December 30, 2026, and the last one, `enforce`, isn't ready yet for apps
Gregale builds from source: it refused a clean app along with an insecure
one. Read this before you turn it on. Deploy scans are in beta, on every
plan.

## Why a scan in CI is not enough

A scanner step in CI blocks only the pipelines that run it. A deploy from a
laptop, a hotfix script or an AI coding agent holding a deploy token goes
around it. And a scan describes one image: if the tag that gets deployed
points at a different digest than the one scanned, the result says nothing
about what is running.

Gregale ties the evidence to the deployment. The scan's recorded image
reference has to match the image being promoted, so the artifact that was
scanned is the artifact that serves. Because the check runs inside the
deploy, it applies however the deploy was started.

## Three policies, and what each one does today

| Policy          | What it does                                                                                    | Works today?       |
| --------------- | ----------------------------------------------------------------------------------------------- | ------------------ |
| `off` (default) | Reports findings without affecting deploys                                                      | Yes                |
| `warn`          | Keeps deploys flowing while making the policy explicit, for a staged rollout                    | Yes                |
| `enforce`       | Rejects deploys while high-severity findings remain, and gates image promotion on scan evidence | Partly — see below |

```bash
gregale app my-api security --posture                    # read the report, e.g. in CI
gregale app my-api security --security-policy=warn
gregale app my-api security --security-policy=enforce
```

We moved an app from `off` to `warn` to `enforce` with one command each.

## What `enforce` actually did to our app

We first set `enforce` on an app that allowed anonymous requests, which the
posture report calls a high-severity finding. The deploy was refused within
three seconds: `security_policy=enforce and high-severity findings remain:
anonymous_access`. That part works, and nothing was deployed.

Then we required login and tried again, with nothing left to flag. The
deploy still failed, twice in a row, after 13 to 15 seconds each time, with
`approved build publication unavailable` and a suggestion to retry. Retrying
didn't help, because this isn't a fluke: enforcing a deploy also requires a
trusted signature on the build, and Gregale doesn't sign its own source
builds yet, so every app built from source fails this check right now,
finding or no finding. If you only need to block risky configuration, stay on
`warn` for a source-built app and act on the report yourself until this is
fixed. For a prebuilt image, `enforce` asks for a signature from a key you
registered with `gregale registry key create <app> <name> <public-key.pem>`.
An unsigned image was refused in two seconds, as it should be. We haven't
tested a signed one.

## The report that already works: security posture

Every app has a read-only security posture report at
`GET /v1/apps/{slug}/security`; `--posture` prints it. Run it in CI
regardless of which policy you choose; it doesn't touch your deploys. Our
test app scored 50 to 55 out of 100 while it answered requests from anyone,
and 80 once we required a login.

Configuration findings cover settings such as anonymous access or credentialed
wildcard CORS. Findings about the image that is live right now use
`image_scan_*` codes and flag scan evidence that is missing, incomplete,
stale or blocking.

If an app already running under `enforce` loses its clean evidence later, for
example because a trusted publisher was removed, Gregale's docs describe
parking it and refusing its traffic with `security_posture_blocked` until a
newer image is deployed and `POST /v1/apps/{slug}/security/recover` clears
it. Recovery needs deploy-write scope and MFA. We didn't trigger this path in
our test.

## Scans that already run, whatever the policy says

Deploy scans run on every build and on every plan, whether or not you turn on
`enforce`. We deployed the same app twice, once clean and once with two npm
packages that have known vulnerabilities (`lodash` and an old `minimist`).
The report found 14 issues on the second one, including two critical, and
the app still went live about a minute later, because the default policy only
reports. `warn` wouldn't have stopped it either: it keeps deploys flowing.
Blocking is the job of `enforce`, with the limits above.

Every image build is also scanned for abuse tooling before it runs. An image
that carries a cryptocurrency miner, a mass port scanner or a flood tool
fails to deploy with `image_abuse_detected`, and the error names the rule and
the file.

**Don't rely on this to catch a leaked key, though.** We put a key shaped
exactly like a live Stripe secret key into our app's source and deployed it
twice; both times it went live with nothing flagged. Treat this scan as a second pair of eyes on
images and packages, and use a secret scanner on your source before you
commit, not as a replacement for one.

## How other platforms handle it

| Platform                                   | Where the gate runs                                                                                                         | How vulnerabilities block a release                                                                              |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **Gregale**                                | In the deploy, per app, with `--security-policy=enforce`                                                                    | A fresh scan matched to the image, and a trusted signature; for source builds this isn't usable yet, see above   |
| Google Cloud Run with Binary Authorization | At deploy: a noncompliant revision fails and the service keeps its last healthy revision; a logged breakglass can bypass it | Through attestations you create, for example from Artifact Analysis vulnerability results in your build pipeline |
| A scanner step in CI                       | In the pipelines that run it                                                                                                | Whatever the step checks; a deploy that skips the pipeline skips the check                                       |

Sources, checked 2026-11-27:
[Binary Authorization for Cloud Run](https://docs.cloud.google.com/binary-authorization/docs/run/enabling-binauthz-cloud-run),
[Binary Authorization overview](https://docs.cloud.google.com/binary-authorization/docs/overview).
Gregale's own results come from our production test, December 30, 2026.

## Pricing

Deploy scans are in beta, on every plan, and the abuse tooling scan runs on
every build. See [Gregale pricing](/pricing), [Security](/docs/security) and
[A microVM for every app](/articles/microvm-isolation) for what isolates the
app once it runs. When a customer sends you their questions, use
[our answers and the proof for them](/solutions/security-questionnaire).
