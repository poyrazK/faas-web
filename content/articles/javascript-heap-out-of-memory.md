**`FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of
memory` means V8, Node.js's JavaScript engine, hit its heap limit: the program
needed more memory for JavaScript objects than the limit allows, and garbage
collection couldn't free enough.** The heap limit is separate from how much
memory the machine has. Raise it with `--max-old-space-size` when the work
genuinely needs more (large builds are the usual case), and look for a leak
when memory climbs steadily until the crash.

The process aborts, which shells report as exit code 134 (128 + SIGABRT).

## Raise the heap limit

The option takes a size in MiB. Pass it on the command line or, for tools
started by npm scripts, through `NODE_OPTIONS`:

```sh
node --max-old-space-size=4096 server.js
NODE_OPTIONS=--max-old-space-size=4096 npm run build
```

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

## Servers that run out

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

## Running the app on Gregale

Builds on Gregale run in their own microVM with 2048 MB. A build that runs out
of memory fails as a resource failure: set
`NODE_OPTIONS=--max-old-space-size=1536` or use fewer bundler workers. See
[build memory](/docs/build#memory).

At runtime, the instance's memory is the app's RAM setting, up to the plan's
ceiling (256 MB on Free, 512 MB on Hobby, 1024 MB on Pro, 2048 MB on Scale).
Set the heap below it, about three quarters, so the rest of the process fits:

```sh
gregale env set --app my-api NODE_OPTIONS=--max-old-space-size=384   # for a 512 MB app
```

If the process goes past the instance's RAM anyway, it's killed, and
`gregale debug status APP` lists the out-of-memory kill with the memory peak.
Raise the RAM with `gregale app update APP --ram MB`.

If only one route needs the extra RAM, such as a report or an export, [move that
route to its own app](/articles/move-memory-heavy-route-to-own-app) and keep the
rest small.

Related: [exit code 137 and OOMKilled](/articles/exit-code-137-oomkilled) and
[ECONNRESET](/articles/econnreset-socket-hang-up) for what clients see when a
server dies mid-request.

Sources: Node.js [command-line options](https://nodejs.org/api/cli.html) and
the [signal manual page](https://man7.org/linux/man-pages/man7/signal.7.html),
checked on 8 December 2026.
