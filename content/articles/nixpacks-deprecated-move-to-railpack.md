**Nixpacks is in maintenance mode, and Railway now builds with Railpack.**
The [Nixpacks README](https://github.com/railwayapp/nixpacks) says the
project is no longer under active development and recommends Railpack as the
replacement. Railway's [Config as Code reference](https://docs.railway.com/reference/config-as-code)
lists two builders, `RAILPACK` (the default) and `DOCKERFILE`. The catch is
your config: Railpack does not read `nixpacks.toml` or `NIXPACKS_*`
variables, so a start command, build step or system package that lives
only there is silently dropped on the first Railpack build. This page maps
each Nixpacks setting to its Railpack equivalent, shows where other
platforms stand, and shows the same app running on Gregale.

**Staying on Railway, Coolify or Dokploy?** [Translate nixpacks.toml key by key](#nixpackstoml-to-railpackjson-key-by-key)
and switch a staging copy first.

**[Try the same app on Gregale](#try-the-app-on-gregale)** with a
`railpack.json` and compare its response before moving traffic.

## What changed

- **March 4, 2025:** Railway released Railpack as the next version of its
  builder, based on what it learned building more than 14 million
  apps with Nixpacks ([Railway blog](https://blog.railway.com/p/introducing-railpack)).
  New Railway services default to Railpack.
- **Nixpacks went into maintenance mode.** The README now opens with a
  maintenance notice and points to [Railpack](https://github.com/railwayapp/railpack),
  which describes itself as the successor to Nixpacks. Railpack's latest release
  is v0.46.2 (December 22, 2026).
- **Railway's docs list no Nixpacks builder.** The [Config as Code reference](https://docs.railway.com/reference/config-as-code)
  gives `RAILPACK` (default) and `DOCKERFILE`, and Railway's old Nixpacks
  docs page now serves the Railpack page. Railway's own published
  `railway.schema.json` still lists `NIXPACKS`, so an old `railway.json` can
  still validate in your editor. Railway stops reading `railway.json` itself
  on January 1, 2027; see [railway.json (Config as Code) is deprecated](/articles/railway-json-config-as-code-deprecated).
- **No end date has been announced** for Nixpacks itself. It still builds
  on platforms that bundle it, such as Coolify and Dokploy.

## What happens to nixpacks.toml

Railpack reads its configuration from `railpack.json`, `RAILPACK_*`
variables and [Mise](https://mise.jdx.dev) config files. It has no
`nixpacks.toml` reader: Railway's support bot [answered on Central Station](https://station.railway.com/questions/about-nixpacks-builder-d515d570)
that the file "will be silently
ignored once you switch", and Sevalla's [Railpack docs](https://docs.sevalla.com/applications/build-options/railpack)
tell users to translate `nixpacks.toml` and `NIXPACKS_*` variables before
switching, because Railpack ignores Nixpacks configuration.

What that looks like in practice:

- **No start command.** A Node app with no `start` script and no
  conventional entry file, whose start lived in `[start] cmd`, has nothing
  to run.
- **A build step that never runs.** `[phases.build] cmds` or
  `NIXPACKS_BUILD_CMD` is ignored, so the image starts without the files
  the build produced.
- **A missing system package.** `nixPkgs`, `aptPkgs`, `NIXPACKS_PKGS` and
  `NIXPACKS_APT_PKGS` are ignored, so a library such as `ffmpeg`, or the
  Chromium libraries Puppeteer needs, is not in the image.
- **A different language version.** Railpack picks its own default when
  the repository does not pin one. Pin it in the repository first, for
  example with `engines.node` or `.python-version`.

## nixpacks.toml to railpack.json, key by key

| Nixpacks (`nixpacks.toml` / variable)            | Railpack (`railpack.json` / variable)                                                                          |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `[start] cmd` / `NIXPACKS_START_CMD`             | `deploy.startCommand` / `RAILPACK_START_CMD`                                                                   |
| `[phases.build] cmds` / `NIXPACKS_BUILD_CMD`     | `steps.build.commands` / `RAILPACK_BUILD_CMD`                                                                  |
| `[phases.install] cmds` / `NIXPACKS_INSTALL_CMD` | `steps.install.commands` / `RAILPACK_INSTALL_CMD`                                                              |
| `[phases.setup] nixPkgs` / `NIXPACKS_PKGS`       | `packages`, for example `{ "node": "22" }` / `RAILPACK_PACKAGES`                                               |
| `aptPkgs` / `NIXPACKS_APT_PKGS`                  | `buildAptPackages` and `deploy.aptPackages` / `RAILPACK_BUILD_APT_PACKAGES` and `RAILPACK_DEPLOY_APT_PACKAGES` |
| `providers`                                      | `provider`                                                                                                     |
| `[variables]`                                    | The service's environment variables                                                                            |
| `NIXPACKS_CONFIG_FILE`                           | `RAILPACK_CONFIG_FILE`                                                                                         |
| `NIXPACKS_NO_CACHE`                              | `RAILPACK_DISABLE_CACHES`                                                                                      |

Two differences to watch. Railpack's packages come from Mise, not Nix, so
a Nix package name may not exist there; system libraries usually move to
`buildAptPackages` (needed while building) or `deploy.aptPackages` (needed
at runtime). And both tools use `"..."` to extend a list instead of
replacing it, so `"commands": ["...", "./my-step.sh"]` keeps Railpack's own
commands and adds yours.

A `nixpacks.toml` like this:

```toml
[phases.setup]
nixPkgs = ['...', 'ffmpeg']

[phases.build]
cmds = ['npm run build']

[start]
cmd = 'node dist/server.js'
```

becomes this `railpack.json`:

```json
{
  "$schema": "https://schema.railpack.com",
  "packages": { "node": "22" },
  "deploy": {
    "startCommand": "node dist/server.js",
    "aptPackages": ["...", "ffmpeg"]
  }
}
```

Railpack runs a Node app's `build` script on its own, so `npm run build`
needs no step of its own; add `steps.build.commands` only for a command
that is not a package script. Delete `nixpacks.toml` once a Railpack build
has passed, so nobody edits a file that no longer does anything.

## Defaults that changed in Railpack this autumn

Railpack is before version 1.0, and a new version can change what an
unchanged repository builds. These
[release notes](https://github.com/railwayapp/railpack/releases) matter most
when you come from Nixpacks:

| Version              | What changed                                                                                                      | What to do                                                       |
| -------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| 0.46.0 (December 7)  | FastAPI is detected from production dependencies only; comments and dev dependencies no longer count              | List `uvicorn` or `fastapi[standard]` as a production dependency |
| 0.46.0               | Flask and FastAPI start from the file Railpack finds, so `server.py` starts as `server:app` instead of `main:app` | Set `deploy.startCommand` if the wrong file is picked            |
| 0.45.0 (December 2)  | Projects that pin no version now get Go 1.26, Rust 1.98 and pnpm 12                                               | Pin the version in the repository                                |
| 0.43.1 (November 23) | A bare `go 1.21` line in `go.mod` no longer selects the Go version                                                | Use a `toolchain` line, an exact `go X.Y.Z` or `.go-version`     |
| 0.43.0 (October 19)  | Without a `.dockerignore`, `node_modules` and `.venv` are left out of the build                                   | Don't rely on committed dependencies                             |

Hosts update Railpack on their own schedule. Sevalla's docs, for example, name
version 0.30.0, so check the version in your build log before you search for a
cause.

## A safe order for the switch

1. Pin the language version in the repository, for example with `engines.node`
   or `.python-version`, while Nixpacks still builds the app.
2. Move the start command, build steps and system packages to
   `railpack.json`. Leave `nixpacks.toml` in place; the two don't conflict.
3. Build a staging copy with Railpack and read its log for the start command
   and the packages.
4. Compare the running copy with production: one page, one background task, and
   anything that uses a system package such as `ffmpeg`.
5. Switch production and keep the last Nixpacks deployment ready for a
   rollback. Then delete `nixpacks.toml`.

## Where each platform stands

| Platform | Nixpacks                                    | Railpack                                                                | Reads `nixpacks.toml`             |
| -------- | ------------------------------------------- | ----------------------------------------------------------------------- | --------------------------------- |
| Railway  | Not in the docs' builder list               | Default builder                                                         | No, under Railpack                |
| Coolify  | A build pack, configured by `nixpacks.toml` | A build pack, in beta, configured by `railpack.json`                    | Only with the Nixpacks build pack |
| Dokploy  | The default build type                      | A build type                                                            | Only with Nixpacks                |
| Sevalla  | Deprecated; existing applications keep it   | A build option in beta; new applications default to Sevalla's Ingot     | Only with Nixpacks                |
| Gregale  | Not used                                    | Source builds read `railpack.json`'s start command and package versions | No                                |

Sources, checked 2026-12-25:
[Nixpacks README](https://github.com/railwayapp/nixpacks),
[Railpack README](https://github.com/railwayapp/railpack),
[Railway: Config as Code reference](https://docs.railway.com/reference/config-as-code),
[Railway: Why we're moving on from Nix](https://blog.railway.com/p/introducing-railpack),
[Railpack: configuration file](https://railpack.com/config/file),
[Railpack: environment variables](https://railpack.com/config/environment-variables),
[Nixpacks: configuration file](https://nixpacks.com/docs/configuration/file),
[Nixpacks: environment](https://nixpacks.com/docs/configuration/environment),
[Coolify: build packs](https://coolify.io/docs/applications/build-packs/overview),
[Dokploy: build type](https://docs.dokploy.com/docs/core/applications/build-type),
[Sevalla: Railpack](https://docs.sevalla.com/applications/build-options/railpack).

## Try the app on Gregale

Gregale's source builds detect Node, Python and Go, and read a
`railpack.json`: `deploy.startCommand` becomes the app's start command and
`packages` pins the Node and Python versions. So the file you write for
Railpack also moves the app. Gregale does not read `nixpacks.toml` either.

A Node 22 app whose start command lives only in `nixpacks.toml`: no
`start` script, no `main` field and no `index.js`, so Railpack's own
detection finds nothing to run.

`package.json`:

```json
{
  "name": "nixpacks-move-demo",
  "version": "1.0.0",
  "private": true,
  "engines": { "node": "22" }
}
```

`src/server.js`:

```js
const http = require('http');
const port = process.env.PORT || 3000;
const from = (process.argv.find((a) => a.startsWith('--from=')) || '--from=unknown').slice(7);
http
  .createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ ok: true, node: process.version, started_by: from }));
  })
  .listen(port, '0.0.0.0');
```

`nixpacks.toml`, left in place:

```toml
[start]
cmd = 'node src/server.js --from=nixpacks'
```

`railpack.json`, the new file:

```json
{
  "$schema": "https://schema.railpack.com",
  "packages": { "node": "22" },
  "deploy": { "startCommand": "node src/server.js --from=railpack" }
}
```

and a one-line `gregale.yaml` with `access: public`, because an app on
Hobby and above otherwise needs a Gregale API key. From the directory:

```sh
gregale deploy --dry-run --name nixpacks-move-demo
gregale deploy --name nixpacks-move-demo
```

The dry run prints the start command Gregale will use, so you can see
which file it came from before anything is built. The app answers with the
flag it was started with.

**Verified on Gregale, December 5, 2026.** Without `railpack.json`, the
image built in 28.6 seconds and the deploy then failed before serving: with
no start command the image's default command exited with status 0, and
Gregale reported that the start command ran to completion instead of
serving. After adding `railpack.json`, with `nixpacks.toml` still in the
repository, the dry run showed `start=node src/server.js --from=railpack`,
the deploy finished in 77 seconds, and the app returned
`{"ok":true,"node":"v22.23.5","started_by":"railpack"}`. The `nixpacks.toml`
command never ran.

Anything Railpack would install beyond that, such as `buildAptPackages`,
`deploy.aptPackages` or custom `steps`, goes in a `Dockerfile` on Gregale,
which is built as is. The [Railway migration guide](/docs/migrate-from-railway)
maps the rest of a service: variables, copying the database, several services
and switching your domain. Gregale has no persistent volumes, so state goes in
[managed PostgreSQL](/docs/postgres) or [object storage](/docs/object-storage).

## Pricing

`gregale deploy --dry-run` shows what Gregale detects before anything is
uploaded. Gregale Free covers 1 app with 256 MB and 20 GB-RAM-hours a
month. Hobby costs $10 a month for 5 apps with 512 MB each and 200
GB-RAM-hours, and includes one managed PostgreSQL database. Compute is
billed only while an instance runs. See [Gregale pricing](/pricing) and
[Migrate from Railway](/docs/migrate-from-railway).
