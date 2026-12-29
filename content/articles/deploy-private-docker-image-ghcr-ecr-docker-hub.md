**To deploy a private image on Gregale, give the first deploy your registry login and the image's
digest. The login is saved on the app, so later deploys don't ask again.** It works for GHCR, Amazon
ECR, Docker Hub, Google Artifact Registry, Azure Container Registry and any other OCI registry. For
ECR, Gregale takes an IAM access key and exchanges it for ECR's 12-hour password each time it pulls,
so nothing needs refreshing. Registry logins are on Hobby ($10 a month) and above. We also ran every
common mistake on a live app, and [this table](#what-each-mistake-looks-like) shows how each one ends.

## Deploy the first time

If `docker pull` already works on your machine, one command creates the app, saves the login and
deploys:

```sh
docker buildx imagetools inspect ghcr.io/acme/api:1.4.2   # prints the digest
gregale deploy --name my-api --image ghcr.io/acme/api@sha256:<digest> --docker-config ~/.docker
```

In our test the app was live 16.5 seconds after we pressed Enter. The image was small, 3 MB.

To type the login yourself, or to change it later, store it on the app. The app must exist by then,
or the command answers `no app named "my-api"`:

```sh
printf '%s\n' "$REGISTRY_TOKEN" | gregale registry set --app my-api \
  --registry ghcr.io --user my-github-user --password-stdin
gregale deploy --name my-api --image ghcr.io/acme/api@sha256:<digest>
```

`--password-stdin` keeps the token out of your shell history and process
list. Without it, the CLI prompts for the secret.

The image must be Linux/amd64 and listen on `0.0.0.0:$PORT`. A
multi-platform image resolves to its Linux/amd64 variant. Entrypoint,
command, environment, user, health check and exposed ports come from the
image's own metadata.

## What each mistake looks like

On December 29, 2026 we ran our own private registry, put an AMD64 and an ARM64 image in it, and
deployed them in every wrong way we could think of. We also tried a GHCR image that we can't read.

| What we did                             | What happened                                                                    | How fast |
| --------------------------------------- | -------------------------------------------------------------------------------- | -------- |
| Right login, right digest               | Live                                                                             | 16.5 s   |
| No login                                | Failed. The reason, `401`, is in the deployment's details                        | 2 to 4 s |
| Wrong password                          | Failed, `401`, the same way                                                      | 3.7 s    |
| GHCR, with no login or with a wrong one | Failed, `token endpoint returned 403`                                            | 4 to 5 s |
| A digest that doesn't exist             | Failed: `the image or tag does not exist, or it is private`                      | 1.7 s    |
| An image built only for ARM64           | Failed: `cannot select linux/amd64 image`, and it lists the platforms it found   | 1.9 s    |
| A tag, `api:1.4.2`, without a digest    | Refused before anything starts. The answer has the command that finds the digest | 0.1 s    |
| We deleted the login and deployed again | Failed. The old version kept serving                                             | 2.2 s    |

**Read the reason in the deployment, not in the summary.** For a login problem, the deploy command
only said that it could not finish preparing the deployment. The real reason was one command away:

```sh
gregale deployment get <deployment-id>   # look for the line that starts with error:
```

**A dry run doesn't test the login.** `gregale deploy --dry-run` compares settings and never asks the
registry. We gave it an image that doesn't exist, and it found nothing to block. To check the login,
the digest and the platform before you deploy, run this. It uses the login on your machine, not the
one saved on the app:

```sh
gregale doctor --image ghcr.io/acme/api@sha256:<digest> --docker-config ~/.docker
```

An ARM64-only image is the usual result of `docker build` on a Mac with an Apple chip. Build with
`docker buildx build --platform linux/amd64`.

## What happens when the token expires

Nothing, until the next deploy. We deleted the saved login and restarted the app from zero: it was
back in 7.4 seconds. Then we deleted the whole registry and restarted again, and the app answered as
before. Gregale keeps its own copy of a deployed image, so a restart or a wake never pulls it again.

So you can give the token a short life. An expired one can't take a running app down, but it does
stop your next release. Ask another host the same question before you rely on it: if a restart pulls
the image again, an expired token turns a restart into an outage.

## Reuse your docker login

If you already ran `docker login`, point the CLI at Docker's config instead
of typing the credential again:

```sh
gregale registry set --app my-api --registry ghcr.io --docker-config ~/.docker
gregale deploy --image ghcr.io/acme/api@sha256:<digest> --docker-config ~/.docker
```

`--docker-config` reads `config.json` and credential helpers such as
`osxkeychain`, `desktop` and `ecr-login`. `deploy --image --docker-config`
saves the credential for that image's registry on the app, so later pulls
use it too. `gregale doctor --image … --docker-config ~/.docker` only reads
the image's metadata from your machine and stores nothing. A Docker config
that holds only an identity token for the registry can't be used; pass a
username and a password or access token instead.

## GitHub Container Registry (GHCR)

GitHub Packages only accepts a **personal access token (classic)** for
registry logins, so create one with the `read:packages` scope and a short
expiry. Use `--registry ghcr.io` and your GitHub username. Don't reuse the
`write:packages` token your CI pushes with. For a package owned by an
organization that uses SAML SSO, authorize the token for that organization
too.

## Amazon ECR, Artifact Registry and Azure Container Registry

| Registry                 | `--registry`                               | `--user`                                                | Password                               |
| ------------------------ | ------------------------------------------ | ------------------------------------------------------- | -------------------------------------- |
| Amazon ECR               | `<account>.dkr.ecr.<region>.amazonaws.com` | An IAM access key ID (`AKIA…`)                          | The secret access key                  |
| Google Artifact Registry | `<region>-docker.pkg.dev`                  | `_json_key_base64`                                      | The base64-encoded service account key |
| Azure Container Registry | `<name>.azurecr.io`                        | A service principal's application ID, or a token's name | Its secret or token password           |

- **ECR.** Gregale exchanges the access key for ECR's 12-hour registry
  password at pull time and never sends the key to the registry. Give the
  IAM user only the `AmazonEC2ContainerRegistryReadOnly` policy. Temporary
  keys (`ASIA…`) aren't accepted. A stored `AWS` username with an ECR
  password also works, until that password expires 12 hours later.
- **Artifact Registry.** Grant the service account
  `roles/artifactregistry.reader`.
- **ACR.** Grant `AcrPull`, or use a token scoped to the repository.

## Docker Hub

Use `--registry registry-1.docker.io` with your Docker ID and an access
token. Docker Hub limits pulls without a credential per IP address. Where
Gregale has a Docker Hub mirror configured, deploys and builds read public
Docker Hub images through it first. A pull that uses your stored credential
always goes to Docker Hub itself; the credential is never sent to the
mirror.

## Private base images in a Dockerfile build

A Dockerfile build uses the app's registry credentials for its `FROM`
images, so an app can build on a private base image. The build log names
the registries it authenticates to. Such a build never reuses a warm
builder, and its cached image is reused only by the same app. An ECR access
key can't be used for `FROM` images: store an ECR password with the username
`AWS`, or build on a public base.

## Deploy without a registry

An image that exists only on your machine can skip the registry entirely:

```sh
gregale deploy --local-image team/api:dev   # runs docker image save
gregale deploy --image-archive api.tar      # from docker save -o api.tar team/api:dev
```

The CLI uploads the saved image as a Linux/amd64 OCI archive. It can be as
large as your plan's app layer: 512 MB on Hobby, 1 GB on Pro, 2 GB on Scale.

## How credentials are stored

- The service stores write-only credential metadata; the CLI never prints
  the value, and credential fields are redacted from events and logs.
- A credential is used only for the registry host it was saved for, and
  only for the app it was saved on.
- It's sent only to an HTTPS token endpoint. A registry whose
  authentication challenge names a plain-HTTP token endpoint fails the pull.
- `gregale registry list --app my-api` shows which registries have a
  credential; `gregale registry delete --app my-api --registry ghcr.io`
  removes one.

Image runs (`gregale run`) take the credential per run instead, with
`--registry-username` and `--registry-password-stdin`, or
`--docker-config`.

## How other hosts compare

Checked on each host's own pages on December 9, 2026:

| Host    | Private registries                                                                            | ECR credential                                          |
| ------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Gregale | Any OCI registry, including GHCR, ECR, Docker Hub, Artifact Registry and ACR; Hobby and above | IAM access key, exchanged for a fresh password per pull |
| Render  | Docker Hub, GHCR, GitLab, Artifact Registry and ECR                                           | ECR password; apply a new one every 12 hours            |
| Railway | Docker Hub, GHCR, GitLab, Quay, ECR and others; Pro plan only                                 | ECR token; expires after 12 hours                       |
| Fly.io  | Its own registry (`registry.fly.io`), after `fly auth docker`                                 | Not documented                                          |

Render and Railway take ECR's `get-login-password` output, which expires
after 12 hours, so a redeploy after that needs a new password, usually from
a CI job. Gregale stores a read-only access key and gets a new password on
every pull.

## Sources

Gregale facts come from the [registry credentials docs](/docs/registry-credentials),
[container compatibility docs](/docs/container-compatibility) and
`gregale registry` help in CLI rc.398. Other hosts, checked December 9,
2026:
[GitHub: working with the Container registry](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry),
[Render: deploy a prebuilt Docker image](https://render.com/docs/deploying-an-image),
[Railway: private registries](https://docs.railway.com/builds/private-registries),
[Fly.io: using the Fly Docker registry](https://fly.io/docs/blueprints/using-the-fly-docker-registry/).
