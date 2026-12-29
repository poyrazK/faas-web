**`FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of
memory` means V8, Node.js's JavaScript engine, hit its heap limit: the program
needed more memory for JavaScript objects than the limit allows, and garbage
collection couldn't free enough.** The heap limit is separate from how much
memory the machine has. Raise it with `--max-old-space-size` when the work
genuinely needs more (large builds are the usual case), and look for a leak
when memory climbs steadily until the crash.

```sh
NODE_OPTIONS=--max-old-space-size=4096 npm run build     # a build or test run
node --max-old-space-size=1536 server.js                 # a server on a 2 GB machine
```

The process aborts, which shells report as exit code 134 (128 + SIGABRT).

## Which memory error is it?

| What you see                                                             | What ran out                                                               | Go to                                              |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------- | -------------------------------------------------- |
| `Reached heap limit` or `Ineffective mark-compacts near heap limit`, 134 | V8's heap limit. Both messages mean the same thing                         | [Raise the limit](#raise-the-heap-limit)           |
| `Killed`, or exit code 137                                               | The container's or machine's memory. Raising the heap makes this one worse | [Exit code 137](/articles/exit-code-137-oomkilled) |
| `ERR_WORKER_OUT_OF_MEMORY`                                               | One worker thread's own limit                                              | [Worker threads](#worker-threads)                  |
| `RangeError: Invalid string length`                                      | Nothing: one string went past V8's maximum length                          | Stream or split the data; more memory won't help   |

## Check the limit you have now

Many guides give a fixed default, such as 1.5 GB. Node.js picks it from the
memory it can see, so it differs between your laptop, your CI and your container.
Print it in the place where the crash happens:

```sh
node -e 'console.log(Math.round(require("v8").getHeapStatistics().heap_size_limit / 1048576) + " MB")'
```

Node.js 26.5 on a Mac with 36 GB of memory printed `4192 MB`, with no option set.
If you already run on such a machine, `--max-old-space-size=4096` changes
nothing: you need a higher number, such as 8192.

### The default in a small container

Small servers get a much lower limit than a laptop. On December 28, 2026 we ran
the same Node.js 24.24 app on Gregale, our hosting platform, with four memory
sizes and no option set:

| Memory of the app | What Node.js saw | Default heap limit | What happens first when memory grows           |
| ----------------- | ---------------: | -----------------: | ---------------------------------------------- |
| 256 MB            |           229 MB |             259 MB | The kernel kills the process, with no V8 error |
| 512 MB            |           481 MB |             259 MB | `Reached heap limit`, with memory left over    |
| 1024 MB           |           984 MB |             540 MB | `Reached heap limit`, with memory left over    |
| 2048 MB           |          1991 MB |            1092 MB | `Reached heap limit`, with memory left over    |

We filled the first two until they died. For the other two it follows from the
numbers, as long as the memory goes to JavaScript objects.

- **From 512 MB up, Node.js used about half of the memory.** Doubling the
  server's memory from 256 to 512 MB didn't raise the heap limit at all. If you pay for a
  bigger instance, set the option too.
- **At 256 MB the limit was higher than the memory.** V8 never got the chance to
  complain. With `--max-old-space-size=128` the same app stopped with a readable
  `Reached heap limit` error instead of a silent kill.

## Raise the heap limit

The option takes a size in MiB. For tools started by npm scripts, pass it
through `NODE_OPTIONS`:

| Where                  | How                                                                             |
| ---------------------- | ------------------------------------------------------------------------------- |
| macOS, Linux, WSL      | `NODE_OPTIONS=--max-old-space-size=4096 npm run build`                          |
| Windows PowerShell     | `$env:NODE_OPTIONS="--max-old-space-size=4096"; npm run build`                  |
| Windows Command Prompt | `set NODE_OPTIONS=--max-old-space-size=4096 && npm run build`                   |
| `package.json`         | `"build": "node --max-old-space-size=4096 node_modules/vite/bin/vite.js build"` |
| Dockerfile build stage | `ENV NODE_OPTIONS=--max-old-space-size=4096`                                    |
| GitHub Actions         | `env: { NODE_OPTIONS: --max-old-space-size=4096 }` on the job or step           |

An option on the command line wins over the same option in `NODE_OPTIONS`. If
your change has no effect, look for a second value in the npm script. Recent
versions also accept a share of the memory, `--max-old-space-size-percentage=75`,
which takes priority over the fixed size and suits an image that runs on
machines of different sizes.

Keep it below the memory the process really has. Node's documentation suggests
1536 MiB on a machine with 2 GiB, leaving room for memory outside the heap:
buffers, native modules, and the rest of the system. Set it above a
container's memory limit and the container gets killed instead, with
[exit code 137](/articles/exit-code-137-oomkilled), before V8 can report
anything.

## Builds that run out

Bundlers and compilers (webpack, Next.js, Vite, the TypeScript compiler) hold
large graphs in memory, and big projects outgrow the default. Raising the
limit is the right fix here. If the machine itself is short of memory, reduce
the build's parallelism, or build in CI and deploy the output.

- **Next.js:** `next build --experimental-debug-memory-usage` prints heap use
  during the build and takes a snapshot near the limit. For webpack builds, set
  `experimental.webpackMemoryOptimizations: true`, which lowers the peak for a
  slightly slower build.
- **Source maps:** generating them takes extra memory. Try the build once without
  them to see whether they're the reason. In Next.js, that's
  `productionBrowserSourceMaps: false` and `experimental.serverSourceMaps: false`.
- **Angular:** `ng` is a Node.js program, so `NODE_OPTIONS` applies to
  `ng build` and `ng serve`.
- **Jest:** a test run that slows down and then crashes is usually keeping memory
  between test files. Set `workerIdleMemoryLimit: '512MB'` to restart a worker
  that grows past it, and lower `maxWorkers`, because each worker is a separate
  process with its own heap.
- **A dev server that grows until it crashes:** check for an import cycle or a
  render loop in your own code before you raise the limit again.

### In Docker

`docker build` uses the memory of the machine or of Docker Desktop's virtual
machine. If the build stops with `Killed` or 137 after you raised the heap, give
Docker Desktop more memory in **Settings > Resources**, or build somewhere
bigger. At run time, keep the heap below the container's limit:

```sh
docker run --memory=2g -e NODE_OPTIONS=--max-old-space-size=1536 my-app
```

## Servers that run out

### What visitors see

We filled the 512 MB app above until it died, once with JavaScript objects and
once with buffers:

| What grew                         | Died when                 | Last line in the log                                |
| --------------------------------- | ------------------------- | --------------------------------------------------- |
| JavaScript objects, 50 MB a time  | 216 MB used, limit 259 MB | `FATAL ERROR: Reached heap limit Allocation failed` |
| Buffers, 100 MB a time            | About 420 MB of buffers   | `Out of memory: Killed process 594 (MainThread)`    |
| JavaScript objects, app at 256 MB | 170 MB used, limit 259 MB | `Out of memory: Killed process 584 (MainThread)`    |

Each time the requests in progress got a 502 and the platform started the app
again about a second later. Everything it kept in memory was gone. With
`NODE_OPTIONS=--max-old-space-size=384` the 512 MB app reported a limit of
387 MB, about 130 MB more room for objects. It does nothing for the buffers,
because they aren't part of the heap.

### Find the leak

A server that crashes after hours or days, with memory climbing steadily, has
a leak. Common sources:

- caches and maps with no size limit or expiry
- arrays or queues that only grow
- event listeners or intervals added per request and never removed
- whole files, responses or query results read into memory instead of streamed

Take a heap snapshot just before the crash and open it in Chrome DevTools'
Memory tab to see what holds the memory:

```sh
node --heapsnapshot-near-heap-limit=1 server.js
```

Take an earlier snapshot too, from DevTools with `node --inspect`, and compare
the two: the objects whose count keeps growing are the leak.

Leave room for the snapshot. In our test, a process limited to 60 MB of heap
wrote a 169 MB file, and Node.js needs extra memory while it writes. The file
holds everything in the program's memory, including secrets, so don't share it.

A common fix is to stop loading whole files or results at once:

```js
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';

let count = 0;
for await (const line of createInterface({ input: createReadStream('events.ndjson') })) {
  if (JSON.parse(line).type === 'order') count++; // one line in memory at a time
}
console.log(count);
```

If the process uses far more memory than the heap, the rest is outside it.
Buffers don't count toward the heap limit: 200 MB of them showed up as 3 MB of
`heapUsed` and 202 MB of `external` in `process.memoryUsage()`. Raising the heap
won't help there.

### Worker threads

A worker thread that hits its limit stops with `ERR_WORKER_OUT_OF_MEMORY`, and
the main process keeps running if you handle the worker's `error` event. Set its
limit when you create it:

```js
new Worker('./report.js', { resourceLimits: { maxOldGenerationSizeMb: 512 } });
```

## Running the app on Gregale

**Builds** run in their own microVM with 2048 MB, where Node.js 24 picked a limit
of 1092 MB. A build script that needed 1,250 MB failed there with exit code 134.
The same build passed after we set the option in the build script:

```json
"build": "NODE_OPTIONS=--max-old-space-size=1536 node build.js"
```

See [build memory](/docs/build#memory) for builds that need more than that.

**A running app** has the memory you set, up to the plan's ceiling (256 MB on
Free, 512 MB on Hobby, 1024 MB on Pro, 2048 MB on Scale). Set the heap to about
three quarters of it, or half on 256 MB, so the rest of the process fits. Then
restart so that it applies:

```sh
gregale env set --app my-api --plain NODE_OPTIONS=--max-old-space-size=384   # for a 512 MB app
gregale app restart my-api --fresh --wait
```

**After a crash,** `gregale logs my-api --since 1h` shows which of the two it was,
and `gregale app health my-api` counts the kills:

```text
2 out-of-memory kills in the last 24 hours; the newest reached 200 MB on a 256 MB limit
```

Raise the memory with `gregale app update my-api --ram MB`.

If only one route needs the extra RAM, such as a report or an export, [move that
route to its own app](/articles/move-memory-heavy-route-to-own-app) and keep the
rest small.

Related: [exit code 137 and OOMKilled](/articles/exit-code-137-oomkilled) and
[ECONNRESET](/articles/econnreset-socket-hang-up) for what clients see when a
server dies mid-request.

Sources: Node.js [command-line options](https://nodejs.org/api/cli.html) and
[worker limits](https://nodejs.org/api/worker_threads.html#new-workerfilename-options),
the [signal manual page](https://man7.org/linux/man-pages/man7/signal.7.html),
[Next.js memory usage](https://nextjs.org/docs/app/guides/memory-usage) and
[Jest's configuration](https://jestjs.io/docs/configuration#workeridlememorylimit-numberstring),
checked on 25 December 2026. The snapshot and buffer sizes are from our own tests
with Node.js 26.5 the same day. The limits by memory size, the crashes and the
build ran with Node.js 24.24 on Gregale's production servers on 28 December 2026.
