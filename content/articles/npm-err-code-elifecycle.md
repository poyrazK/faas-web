**`npm ERR! code ELIFECYCLE` means an npm script, such as `build` or
`start`, exited with an error. The real error is printed above it.**
ELIFECYCLE is npm reporting that the command in `package.json` failed. It
doesn't say why. Scroll up to the last lines the script itself printed, and
read the exit code npm reports:

| Exit code | What usually happened                                                                |
| --------- | ------------------------------------------------------------------------------------ |
| `1`       | The tool failed and printed why: a compile error, a failed test, a missing variable  |
| `127`     | The command wasn't found, as in `sh: vite: command not found`                        |
| `137`     | The process was killed, usually by the out-of-memory killer; nothing else is printed |
| `134`     | Node aborted, as it does after `JavaScript heap out of memory`                       |

Run the script's command on its own to see its full output without npm's
summary, for example `npx vite build` instead of `npm run build`.

## The forms it takes

The wording depends on the package manager and its version. All of these were
printed on 18 December 2026 by a `build` script that exits with code 1:

```text
# npm 6
npm ERR! code ELIFECYCLE
npm ERR! errno 1
npm ERR! lc-demo@1.0.0 build: `node -e "…; process.exit(1)"`
npm ERR! Exit status 1
npm ERR! Failed at the lc-demo@1.0.0 build script.

# pnpm 10
 ELIFECYCLE  Command failed with exit code 1.

# npm 11, running a workspace's script
npm error Lifecycle script `build` failed with error:
npm error code 2
npm error command failed
npm error command sh -c node -e "process.exit(2)"
```

npm 7 and later don't print ELIFECYCLE. Running a script in the current
package, npm 7 and npm 11 print nothing of their own: the script's output
ends and the command exits with the script's code. In a log that only shows `exit code: 1`,
the error is still the last thing the script printed.

## Common causes

### 1. The tool printed an error you scrolled past

A TypeScript error, a failing test, or a bundler that can't resolve an import
all end the script with exit code 1. The lines just above the npm summary
name the file and line. If your CI shows only the summary, set the log level
of the tool, not npm's, to see more: most bundlers accept `--debug` or
`--verbose`.

### 2. A build tool isn't installed

`sh: vite: command not found` and exit code `127` mean the binary isn't in
`node_modules/.bin`. Build tools usually live in `devDependencies`. They're
skipped when `npm ci` runs with `--omit=dev` or with `NODE_ENV=production`.
Install everything for the build and prune afterwards:

```dockerfile
RUN npm ci
RUN npm run build
RUN npm prune --omit=dev
```

### 3. The build ran out of memory

Exit code `137` with no error message means something outside the process
killed it, almost always the kernel's out-of-memory killer. A Node process
that hits its own heap limit prints `FATAL ERROR: … JavaScript heap out of
memory` and exits with `134` instead. Both happen in large bundles and
type checks on small build machines. Cap Node's heap below the machine's
memory so it can collect garbage before the kernel steps in:

```sh
NODE_OPTIONS=--max-old-space-size=1536 npm run build
```

See [JavaScript heap out of memory](/articles/javascript-heap-out-of-memory)
and [exit code 137](/articles/exit-code-137-oomkilled).

### 4. A different Node version

A build that works locally and fails elsewhere often runs on another Node
major. Syntax errors in dependencies, `ERR_REQUIRE_ESM` and native modules
built for the wrong ABI all show up this way. Declare the version you test
with in `engines.node` or `.nvmrc`, so the build machine uses it too.

### 5. A variable the build needs is missing

Frontend builds read variables such as `VITE_API_URL` or `NEXT_PUBLIC_*` at
build time and bake them into the bundle. If the build environment doesn't
have them, a config check fails the build or the app ships with `undefined`.
Set them where the build runs, not only where the app runs.

### 6. A stale or foreign `node_modules`

A `node_modules` copied from another operating system, or left over from an
older install, carries native binaries that won't load and packages the
lockfile no longer lists. Delete it and install exactly what the lockfile
says:

```sh
rm -rf node_modules && npm ci
```

## Default Node version on build platforms

Checked 18 December 2026. When you don't declare a version, the platform picks
one, and it can differ from your machine.

| Platform           | Default when no version is declared                                                 | Where to pin it                                     |
| ------------------ | ----------------------------------------------------------------------------------- | --------------------------------------------------- |
| Heroku             | Node.js 26.x                                                                        | `engines.node`                                      |
| Render             | Node.js 24.22.1 for new services; older services keep the default they started with | `NODE_VERSION` or `.node-version`                   |
| Netlify            | Node.js 24, pinned to the site when it was created                                  | `.nvmrc`, `.node-version` or `NODE_VERSION`         |
| Railway (Railpack) | The current Node.js LTS                                                             | `engines.node`, `.nvmrc` or `RAILPACK_NODE_VERSION` |
| Gregale            | Node.js 24                                                                          | `engines.node` or `.nvmrc`                          |

Build machines differ in memory too. Vercel's Basic and Standard build
machines have 8 GB. A Gregale build runs in its own microVM with 2 vCPU and
2048 MB.

## Building a Node app on Gregale

- **Read the failed build's log.** `gregale logs my-app --latest-failure`
  finds the newest failed deployment and prints its build and deploy entries,
  including the lines your script wrote before it exited.
- **Builds get 2048 MB and 15 minutes.** A build that runs out of memory fails
  as a resource failure. Set `NODE_OPTIONS=--max-old-space-size=1536`, use
  fewer bundler workers, or build in CI and deploy the result. See
  [Builds](/docs/build).
- **Node 24 unless you say otherwise.** Declare major 22 in `.nvmrc` or
  `engines.node` to build on Node 22. Another major still builds, but the
  app then carries its own runtime in its app layer, which counts toward the
  plan's app layer limit. See [runtime versions](/docs/frameworks#runtime-versions).

Related: [subprocess-exited-with-error](/articles/subprocess-exited-with-error)
for the Python equivalent, [Cannot use import statement outside a module](/articles/cannot-use-import-statement-outside-a-module),
[test that a Docker image boots before you deploy](/articles/test-docker-image-boots-before-deploy)
and [stdout maxBuffer length exceeded](/articles/node-stdout-maxbuffer-exceeded)
when a script's child process prints too much.

Sources: npm's [`npm run`](https://docs.npmjs.com/cli/commands/npm-run-script)
and [`npm ci`](https://docs.npmjs.com/cli/commands/npm-ci) docs,
[Heroku Node.js support](https://devcenter.heroku.com/articles/nodejs-support),
[Render supported languages](https://render.com/docs/language-support),
[Netlify available software](https://docs.netlify.com/build/configure-builds/available-software-at-build-time/),
[Railpack Node.js](https://railpack.com/languages/node/) and
[Vercel build machines](https://vercel.com/docs/builds/managing-builds),
checked 18 December 2026. The npm 6, npm 7, npm 11 and pnpm 10 output and the
exit codes `127`, `134` and `137` were reproduced with Node 26 the same day.
