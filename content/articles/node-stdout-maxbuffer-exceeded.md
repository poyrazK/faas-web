**`RangeError [ERR_CHILD_PROCESS_STDIO_MAXBUFFER]: stdout maxBuffer length
exceeded` means a child process started with Node.js's `exec`, `execFile`
or `execSync` printed more than `maxBuffer` bytes, 1 MiB by default, so
Node.js killed the child and kept only the first 1 MiB of output.** The
child didn't finish. For a migration, build or export script, that can
leave work half done. Use `spawn` and stream the output instead of
buffering it, or pass `stdio: 'inherit'` so it goes straight to your logs.
Raise `maxBuffer` only for output you actually need in memory and whose
size you know.

```js
import { spawn } from 'node:child_process';

const child = spawn('npx', ['prisma', 'migrate', 'deploy'], { stdio: 'inherit' });
child.on('close', (code) => process.exit(code ?? 1));
```

If you do need the output in a variable:

```js
exec(cmd, { maxBuffer: 10 * 1024 * 1024 }, (err, stdout) => {
  /* ... */
});
```

## What we saw

Node.js 26.5.0 on 19 December 2026. The child script printed 30 batches
of 1,000 lines, about 2.85 MB over 1.5 seconds, and wrote a marker file
only when it reached the end, the way a migration script finishes its last
step.

| How the parent ran it                     | Result                                                                  | Child finished? |
| ----------------------------------------- | ----------------------------------------------------------------------- | --------------- |
| `exec` with the default `maxBuffer`       | `ERR_CHILD_PROCESS_STDIO_MAXBUFFER`, stdout kept 1,048,576 bytes        | No              |
| `execSync` with the default `maxBuffer`   | `ENOBUFS`, `spawnSync /bin/sh ENOBUFS`, status `null`, signal `SIGTERM` | No              |
| `exec` with `maxBuffer: 10 * 1024 * 1024` | No error, 2,850,000 bytes                                               | Yes             |
| `spawn`, reading the stream               | Exit 0, 2,850,000 bytes seen                                            | Yes             |

The `exec` error:

```text
RangeError [ERR_CHILD_PROCESS_STDIO_MAXBUFFER]: stdout maxBuffer length exceeded
```

Three seconds later the marker file still didn't exist: the child was
stopped partway, not left to finish in the background. `execSync` reports
the same limit differently: an `ENOBUFS` error and a child killed with
`SIGTERM`. Code that only looks for the `RangeError` misses it.

In our first attempt, the child wrote everything in one burst, and it
finished before Node.js killed it. Whether a real job gets cut off depends
on timing, which is why this error can show up in only some deploys.

## Common causes

### 1. A chatty command run with exec

Migrations that print every statement, `npm install` or `npm ci` with
verbose logging, a build with many warnings, `docker build` output, a
test suite, `git log` on a large repository. Anything whose output grows
with your project eventually passes 1 MiB.

### 2. Output that was small until it wasn't

The script worked for months because its output was 200 KB. A new table,
more migrations or a dependency's new deprecation warnings pushed it over.
The limit counts stdout and stderr separately, each against `maxBuffer`.

### 3. Parsing a big JSON result from a CLI

`exec('aws s3api list-objects …')` or `kubectl get … -o json` returns one
large document. Raise `maxBuffer` to a size you've measured, or stream and
parse it, or have the tool write to a file. Code that ignores the error and
parses the 1 MiB that was kept fails again in `JSON.parse`, on a document
cut off mid-value; see [JSON parse errors](/articles/unexpected-token-in-json-at-position-0).

### 4. Raising maxBuffer to Infinity

That trades this error for memory: the whole output sits in the parent's
memory, and a runaway child can grow it until the process is killed for
running out of memory. See
[JavaScript heap out of memory](/articles/javascript-heap-out-of-memory).

## Choose an API

Checked 19 December 2026, against the Node.js child process docs:

| API                                     | Buffers output?         | Default limit    | Use it for                                       |
| --------------------------------------- | ----------------------- | ---------------- | ------------------------------------------------ |
| `exec`, `execFile`                      | Yes, in memory          | 1 MiB per stream | Short commands whose output you need as a string |
| `execSync`, `execFileSync`, `spawnSync` | Yes, in memory          | 1 MiB per stream | Short commands in scripts where blocking is fine |
| `spawn` with `stdio: 'inherit'`         | No, passed through      | None             | Long or chatty commands; logs go where yours go  |
| `spawn` with pipes                      | No, you read the stream | None             | Output you process line by line                  |

`exec` also runs the command through a shell. If any part of the command
comes from user input, `spawn` or `execFile` with an argument array avoids
shell injection as well.

## On Gregale

Run migrations as a release command that calls the tool directly, not
through a Node.js wrapper that captures its output:

```yaml
release:
  command: npx prisma migrate deploy
```

The release task runs once per deploy, before the new version serves. If
it fails, the deploy fails and the previous version keeps serving. If it
ends without an exit code, the next release fails with
`release_outcome_uncertain` until you check the database and record what
you found. See [fix a failed release command](/docs/release-command-failures).

Every instance of an app gets the RAM of its size, from 128 MB (`micro`)
up, and an instance that uses more is killed by the kernel. Buffering a
large child output, or raising `maxBuffer` without a bound, counts against
that. An alert on the `oom_kills` metric tells you when it happens:

```sh
gregale alert create --app my-api --name "Out of memory" \
  --metric oom_kills --comparison gt --threshold 0 --window-spec 1h \
  --channel OPS_EMAIL_ID
```

See [size an app](/docs/app-sizing) and
[out-of-memory alerts](/docs/alerts-out-of-memory).

Related: [JavaScript heap out of memory](/articles/javascript-heap-out-of-memory),
[exit code 137 OOMKilled](/articles/exit-code-137-oomkilled),
[run Prisma migrate deploy before traffic](/articles/prisma-migrate-deploy-before-traffic)
and [Node.js API and worker](/articles/nodejs-api-and-worker).

Sources: Node.js's [child process](https://nodejs.org/api/child_process.html)
and [errors](https://nodejs.org/api/errors.html#err_child_process_stdio_maxbuffer)
docs, checked 19 December 2026. Errors and byte counts reproduced locally
with Node.js 26.5.0.
