**`gregale deploy --diff` shows what a deploy would change and whether your plan allows it, without
deploying anything. It gives CI one `blocking` value to stop on.** After a release,
`gregale release diff` compares two versions down to the package. A second pair of commands compares
staging with production without printing a secret. We broke an app in six ways to see
[which mistakes the check finds and which it lets through](#what-the-check-finds-and-what-it-misses).
It finds wrong settings. It doesn't find broken code.

## Why look before you deploy

Most hosts start building the moment you push. A limit you didn't know about, or a variable that
only exists in staging, shows up in the middle of the release. A read-only check moves that surprise
to the pull request, the way `terraform plan` does for infrastructure. It also lets a coding agent
ask "is this allowed?" without the right to deploy.

## Pre-deploy diff: check quota and breaks before deploying

Run `gregale deploy --diff` locally or call `POST /v1/apps/{slug}/diff` from CI:

```http
POST /v1/apps/my-api/diff

{"image": "ghcr.io/me/api@sha256:abc", "app_config": {"ram_mb": 512, "max_concurrency": 30}}
```

The endpoint returns a structured `DiffResponse` without creating any database row, audit entry, or deployment—even when the app does not exist yet (`would_create_app` + quota evaluation):

```json
{
  "diff": {
    "slug": "api",
    "plan": "hobby",
    "changes": [{ "field": "memory", "kind": "modify", "before": 256, "after": 512 }],
    "breaks": [
      {
        "code": "plan_limit_concurrency",
        "severity": "error",
        "reason": "max_concurrency exceeds plan cap",
        "field": "concurrency",
        "observed": 30,
        "limit": 20
      }
    ]
  },
  "blocking": true
}
```

- **One value for CI:** `gregale deploy --diff` exits with 1 when `blocking` is true, so a CI step fails by itself. Over the API, read it with `jq '.blocking'`.
- **No MFA required for read-only checks:** `POST /v1/apps/{slug}/diff` accepts a bearer key with `apps:read` or `deploy:write`. Note that `/diff` checks app config, limits, and text-level handler/entrypoint/env-key warnings; full OpenAPI schema compatibility is gated separately via `/v1/apps/{slug}/openapi/diff` (see [OpenAPI breaking-change deploy gate](/articles/openapi-breaking-change-deploy-gate)).

## What the check finds, and what it misses

On December 29, 2026 we took a working Node.js app, broke it in one way at a time, ran
`gregale deploy --diff`, and then deployed the worst one for real:

| What we broke                                 | What the check said                                                               | Stops CI? |
| --------------------------------------------- | --------------------------------------------------------------------------------- | --------- |
| Asked for 500 instances                       | `invalid_max_instances`, blocking                                                 | **Yes**   |
| Misspelled a key in `gregale.yaml`            | Unknown key, with the file and line                                               | **Yes**   |
| Used a variable in the code that isn't set    | An error in the text, but still "Ready to deploy"                                 | No        |
| Start command names a file that doesn't exist | Shows the change, `node server.js → node srv.js`, and leaves the judgement to you | No        |
| A syntax error in the code                    | "Ready to deploy"                                                                 | No        |
| Upgraded a package                            | Nothing. Packages appear only in a release diff, after the build                  | No        |

We deployed the syntax error. The build succeeded, the app crashed at its first start, and the
deploy failed after 46 seconds with the `SyntaxError` in its message. Visitors noticed nothing: the
old version kept all the traffic and answered 200 throughout.

So use the check for what it is good at, and put your own tests next to it:

```bash
npm test                              # broken code
gregale doctor --path . --strict      # variables the code reads and nobody set
gregale deploy --diff                 # limits, wrong settings, misspelled keys
gregale deploy --yes --wait           # exits with an error if the new version can't start
```

The `doctor` line closes the gap in row three: with the missing variable it exited with 1, and without
it with 0. If you changed the start command on purpose, compare it letter by letter in the diff.

## Compare two live releases including commits and SBOM packages

Inspect everything a release changed against the previous release or any historical version:

```sh
gregale release diff v42                 # against the release serving before it
gregale release diff v42 --against v38   # against any release of the app
```

Backed by `GET /v1/deployments/{id}/diff`, Gregale compares:

- **Code:** Both commits, a GitHub compare link when both releases share a repository, and whether the container image digest changed.
- **Configuration keys:** Env variables and secrets added, removed, or changed by key name—**never returning variable values or secret fingerprints**.
- **Packages:** Dependencies added, removed, or upgraded between the two builds' SBOMs (up to `100` per list; image-only deploys omit build SBOMs).
- **Runtime settings and release command:** Handler, runtime base, port, entrypoint, command, probes, minimum instances, sidecars, workflows, env override keys, and database migration release commands.

We compared our first and third release this way. It named the one package that had changed,
`ms` from 2.1.2 to 2.1.3, the eight gateway rules added in between, and two new configuration keys
by name only. It also listed about 30 entries from the system image that weren't our doing, so in a
long list, look for your own package names first.

Config history retains the last `100` revisions per scope, and the same comparison is embedded directly on release approval pages and `gregale release timeline v42`.

## Compare staging and production environment variables without exposing secrets

Environment drift is a variable, secret or release that differs between
staging and production when it shouldn't. Two read-only diffs find it:

- **Scope matrix (`GET /v1/apps/{slug}/env-diff`):** Returns a `rows × scopes` matrix of variables and sealed secrets where secret cells return `{present, value_hash}`—so you verify parity across scopes without revealing plaintext.
- **Project environment diff (`gregale environment diff shop --from production --to staging`):** Backed by `GET /v1/projects/{slug}/environments/{environment}/diff`, compares effective project environment configuration, workload releases, variable/secret metadata, environment-bound custom domains, and declared routes.

## How other platforms compare

| Platform      | Read-only pre-deploy diff + `blocking` boolean                                  | Release-to-release SBOM + config diff                                      | Secret-hashed scope & env drift diff                 |
| ------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------- |
| **Gregale**   | Yes (`gregale deploy --diff`, `POST /v1/apps/{slug}/diff`, **beta**, all plans) | Yes (`gregale release diff`, commits + SBOM + runtime + migration command) | Yes (`env-diff` hashes + `gregale environment diff`) |
| Terraform CLI | Yes (`terraform plan` for IaC resources)                                        | Tracks IaC state, not build SBOMs                                          | Depends on remote state backends                     |
| Render        | Preview Blueprint YAML manually                                                 | Deployment commit logs only                                                | Manual inspection in Env Groups                      |
| Railway       | Graph change staging before Deploy                                              | Deployment logs & service vars view                                        | Compare environments visually                        |
| Fly.io        | `fly deploy --dry-run` / config inspection                                      | `fly releases` history                                                     | No built-in multi-app SBOM + env-hash matrix         |

Sources, checked 2026-11-27:
[HashiCorp Terraform `plan`](https://developer.hashicorp.com/terraform/cli/commands/plan),
[Render Blueprint Specification](https://render.com/docs/blueprint-spec).

## Pricing and docs

Pre-deploy diff (`deploy-diff`, in beta), release diffs, and environment diffs are available on all plans including Free. See [Gregale pricing](/pricing), [Deployments & releases](/docs/releases), [See what a release changes](/docs/releases-diff), [Environment variables & config guard](/docs/env), [Deploy diff API](/docs/api/deploydiff), and [Block breaking OpenAPI changes on deploy](/articles/openapi-breaking-change-deploy-gate).

On Kubernetes, [Argo CD and Flux](/articles/argo-cd-vs-flux) find and correct drift from Git.
