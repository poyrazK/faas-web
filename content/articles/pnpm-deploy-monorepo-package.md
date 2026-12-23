**To ship one package of a pnpm workspace, build it and everything it
depends on first, then run `pnpm deploy --prod` into an output folder, and
copy that folder's `node_modules` into the runtime image. Order matters:
`pnpm deploy` copies the workspace packages as they are on disk, so if the
shared library hasn't been built it exits 0 and the release fails at start
with `ERR_MODULE_NOT_FOUND`. And never reinstall inside the deployed
folder: its `package.json` points at the build machine's path.**

```bash
pnpm install --frozen-lockfile
pnpm --filter @acme/api... build              # @acme/money first, then the api
pnpm --filter @acme/api deploy --prod out/api # only api's prod dependencies
node out/api/dist/server.js                   # runs from out/api alone
```

```dockerfile
FROM node:24 AS build
RUN corepack enable
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile \
 && pnpm --filter @acme/api... build \
 && pnpm --filter @acme/api deploy --prod /out

FROM node:24-slim
WORKDIR /app
COPY --from=build /out/ ./
CMD ["node", "dist/server.js"]
```

## What we saw

pnpm 12.30.1 on Node 26.5, on 20 December 2026. The workspace had a
shared library `@acme/money` (TypeScript, `"files": ["dist"]`, depending
on zod), an API `@acme/api` (Hono, depending on `@acme/money` with
`workspace:*`) and a React web app. The root install was 55 packages and
96 MB.

| Step                                              | Result                                                 |
| ------------------------------------------------- | ------------------------------------------------------ |
| `deploy --prod` before building `@acme/money`     | "Done in 714ms", exit 0; library copied without `dist` |
| Start that output                                 | `ERR_MODULE_NOT_FOUND` for `@acme/money/dist/index.js` |
| `build` with `--filter @acme/api...`, then deploy | Library built first; output 11 MB                      |
| Same deploy without `--prod`                      | 88 MB                                                  |
| Output copied elsewhere, source tree hidden       | `GET /price/1999` answered `{"price":"€19.99"}`        |
| `pnpm install --prod` inside the moved output     | `ERR_PNPM_FS_PACKLIST_IO` for the build machine's path |

The first run is the trap. The API's own `tsc` reported "Cannot find
module '@acme/money'" but still wrote `dist/server.js`, and `pnpm deploy`
copied the library according to its `files` list, which matched nothing
because `dist` didn't exist yet. Nothing failed until the process started:

```text
Error: Cannot find package '.../out1/node_modules/@acme/money/dist/index.js'
imported from .../out1/dist/server.js
```

The good output held only what the API needs at run time: hono, the Node
server adapter, zod and the built library; no React, Vitest or TypeScript.
Its symlinks were all relative, so the folder could move.

Moving it did break one thing. The deployed `package.json` rewrites the
workspace dependency to `"@acme/money@file:///<build path>/packages/money"`.
`node` doesn't read that, so the app ran, but a `pnpm install` in the
runtime stage tried to read the original path and failed.

## Why pnpm deploy outputs break

### 1. `--filter pkg` builds one package; `--filter pkg...` builds its dependencies too

The trailing `...` selects the package and every workspace package it
depends on, in dependency order. Without it, only the API is built.

### 2. `files` decides what is copied

A workspace package is copied as if it were published. If `files` lists
`dist`, build output must exist before the deploy. Check with `ls
out/api/node_modules/@acme/money` in CI.

### 3. Type errors don't stop `tsc` from writing output

Run `tsc` with `noEmitOnError`, or fail CI on the build's exit code, so a
missing library stops the pipeline before `deploy`.

### 4. The output is not a project to reinstall

Copy it whole into the runtime image. If you need a reinstall there, use a
different approach, such as `pnpm fetch` and an offline install in the
final stage.

## Ways to ship one package

Checked 20 December 2026, against the [pnpm deploy
docs](https://pnpm.io/cli/deploy), the [pnpm filtering
docs](https://pnpm.io/filtering) and the [Turborepo prune
docs](https://turborepo.com/docs/reference/prune):

| Approach               | Output                                | Watch for                                  |
| ---------------------- | ------------------------------------- | ------------------------------------------ |
| `pnpm deploy --prod`   | One folder with prod `node_modules`   | Build first; don't reinstall in the output |
| Bundle with esbuild    | One JS file, few or no `node_modules` | Native modules and dynamic imports         |
| `turbo prune --docker` | A trimmed workspace and lockfile      | Still installs and builds in the image     |
| Copy the whole repo    | Everything                            | Image size; every change rebuilds it       |

## On Gregale

Gregale detects the members of a `pnpm-workspace.yaml` that have a
Dockerfile or a language marker, and deploys one with `gregale deploy --app
--path apps/api`. When that package's Dockerfile copies the root
lockfile or sibling packages, the build runs from the repository root, so a
Dockerfile like the one above works. `gregale deploy --path apps/api
--dry-run --explain-files` shows which build context it chose and why. A build without a
Dockerfile takes the whole repository, so editing a shared package
redeploys every service that uses it.

The app layer is capped at 256 MB, 512 MB, 1 GB and 2 GB on Free, Hobby,
Pro and Scale. A failing build reports `app_layer_too_large` with the five
largest parts; in our test, `--prod` was the difference between 11 MB and
88 MB. See [builds](/docs/build).

Related: [deploying only the changed monorepo services](/articles/deploy-only-changed-monorepo-services),
[npm ERR! code ELIFECYCLE](/articles/npm-err-code-elifecycle),
[testing that a Docker image boots before deploy](/articles/test-docker-image-boots-before-deploy)
and [hosting a Bun and Hono API with Postgres](/articles/host-bun-hono-postgres-api).

Sources: the pnpm and Turborepo docs linked above, checked 20 December 2026. Results reproduced locally with pnpm 12.30.1 and Node 26.5.

For private packages, see [how to keep an npm token out of your Docker image](/articles/keep-npm-token-out-of-docker-image).
