**Mount the token only for the one build step that installs packages, and never
pass it as a build argument or copy it into the image.** A build argument stays
in the image history, and a copied file stays in its layer even after you delete
it. A Docker secret mount leaves neither behind. The same Dockerfile works on
your laptop, in CI and on a host that supports build secrets, such as Gregale
(we make it). We checked it there in production: the install step could read the
token, and the next step couldn't.

```dockerfile
FROM node:24-slim
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN --mount=type=secret,id=npm_token \
    NPM_TOKEN="$(cat /run/secrets/npm_token)" npm ci --omit=dev
COPY . .
CMD ["node", "server.js"]
```

The `.npmrc` file in your repository holds the name of the variable and not the
token:

```ini
//registry.npmjs.org/:_authToken=${NPM_TOKEN}
```

## Where the token ends up

| How you pass it                    | Is it in the image?                  |
| ---------------------------------- | ------------------------------------ |
| `ARG NPM_TOKEN` with `--build-arg` | Yes, in the history                  |
| `ENV NPM_TOKEN`                    | Yes, and every process can read it   |
| Copying an `.npmrc` with the token | Yes, even if a later step deletes it |
| `RUN --mount=type=secret`          | No                                   |

The third row catches many people. Each step of a Dockerfile makes a layer.
Deleting the file in a later step hides it from the app, but the layer with the
file is still part of the image. Anyone who can pull the image can read it.

## Set it up on Gregale

Tell the Compose file which secret the build may use:

```yaml
services:
  api:
    build:
      context: ./api
      secrets: [npm_token]
    ports: ['8080:8080']
secrets:
  npm_token:
    environment: NPM_TOKEN
```

Then store the token once and deploy:

```sh
printf 'NPM_TOKEN=%s\n' "$NPM_TOKEN" | gregale env set --app my-api --from-stdin
gregale deploy
```

If you forget to set the token, the deployment stops before it builds anything.
It names what is missing: `build secrets are not set: NPM_TOKEN`.

**The running app gets this secret too**, because it is stored like every other
secret of the app. The image is clean, but code in the app can read the token
with `process.env.NPM_TOKEN`. So use a token that can only read, as described
below.

## Test it on your own computer

The same Dockerfile works with Docker alone:

```sh
read -rs NPM_TOKEN && export NPM_TOKEN      # paste the token, press Enter
docker build --secret id=npm_token,env=NPM_TOKEN -t my-api .
docker history --no-trunc my-api | grep -c "$NPM_TOKEN"
```

The last command should print `0`. If it prints anything else, the token is in
the image's history. `read -rs` keeps it out of your shell history as well.

## Use a token that can do little

A mount keeps the token out of the image. It doesn't keep it away from the code
that runs during the install. A package can run a script when it is installed,
and that script can read the token too.

- **Make it read-only.** npm has granular tokens that can only read, and only
  the packages you choose. A leak then shows your private code but can't publish
  a bad version of it.
- **Give it an end date.** Put the date in your calendar.
- **Skip install scripts if you can**: `npm ci --ignore-scripts`. A few packages
  need them, so test the app after you add this.
- **Don't use your own login token.** When you leave the team, the build breaks.

## If the token has already shipped

Making a new image doesn't help, because the old one still exists. Do it in this
order:

1. Create a new read-only token.
2. Turn off the old one at npm. From now on it's worth nothing.
3. Change the Dockerfile to the mount above, and deploy.
4. Check the npm page of your packages for versions you didn't publish.

## What we tested

We ran this on production on December 23, 2026, with a small Node.js 24 app and
a made-up token. The build didn't log in to a real private registry. Instead,
each step reported whether it could see the token:

- Without the token, the deployment failed at once and named it.
- The step with the mount could read it. The next step couldn't, because the
  file was gone.
- The build log said "mounting 1 build secrets". We searched the log for the
  token's text and found it 0 times.
- The app went live within a minute. It reported that the secret file didn't
  exist, and that `NPM_TOKEN` was among its settings, as described above.

## How the options compare

| Option                    | How the build gets the token            | Good to know                                                          |
| ------------------------- | --------------------------------------- | --------------------------------------------------------------------- |
| Gregale                   | Compose `build.secrets`, stored once    | The app gets the secret as a setting as well                          |
| Docker on your own server | `docker build --secret`                 | Works everywhere; you store the token yourself                        |
| Fly.io                    | `fly deploy --build-secret NAME=value`  | You pass the value with each deployment                               |
| Render                    | Secret files, mounted in the Dockerfile | Normal variables arrive as build arguments, so avoid those for tokens |
| Vercel                    | `NPM_TOKEN` or `NPM_RC` as a variable   | Writes the `.npmrc` for you; no Dockerfile needed                     |

Checked on December 23, 2026.

**Choose Vercel's way when** your project is a frontend without a Dockerfile.
There is nothing to write. **Choose plain Docker when** your own CI builds the
image and the host only runs it.

## Check it yourself

1. Search your Dockerfiles for `ARG` and `ENV` lines with `TOKEN` in them.
2. Run `docker history --no-trunc` on the image you use today.
3. Change one Dockerfile to the mount, and build it.
4. Add `RUN ls /run/secrets || true` as the next step. The file must be gone.
5. Run `docker history` on the new image. The token must not be in it.

## Sources

Gregale facts come from the run above and
[the guide to build options](/docs/compose-build-options). Others, checked
December 23, 2026:
[Docker build secrets](https://docs.docker.com/build/building/secrets/),
[npm: Docker and private modules](https://docs.npmjs.com/docker-and-private-modules),
[Fly.io build secrets](https://fly.io/docs/apps/build-secrets/),
[Render: secrets in Docker builds](https://render.com/docs/docker-secrets),
[Vercel: private dependencies](https://vercel.com/kb/guide/using-private-dependencies-with-vercel).

## Related

- [Deploy scans: what stops a leaked key, and what they miss](/features/deploy-scans)
- [Fail CI when a production secret is missing](/articles/fail-ci-when-production-secret-is-missing)
- [Share one secret across several apps](/articles/share-one-secret-across-apps)
- [Build a small Python image in stages](/articles/python-docker-multi-stage-build)
