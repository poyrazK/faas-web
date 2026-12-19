**`Error: listen EADDRINUSE: address already in use :::3000` means another
socket already holds that port, so your Node.js server could not bind to it.**
The `:::3000` is the address Node tried: `::` is "every interface" (IPv6 and,
on most systems, IPv4 too) and `3000` is the port. The other socket is
usually a copy of your own app: a dev server that didn't exit, a second
`listen()` call, or a test run that started the server.

Find the process that owns the port, then stop it or move one of them:

```sh
lsof -nP -iTCP:3000 -sTCP:LISTEN       # macOS and Linux
ss -ltnp 'sport = :3000'               # Linux
netstat -ano | findstr :3000           # Windows; the last column is the PID
```

```sh
kill 41883        # the PID from lsof; use taskkill /PID 41883 /F on Windows
```

## What we saw

We started an HTTP server on port 58200 with Node.js 26.5 on macOS, then
started a second copy of the same script:

```text
node:events:487
      throw er; // Unhandled 'error' event
      ^

Error: listen EADDRINUSE: address already in use :::58200
    at Server.setupListenHandle [as _listen2] (node:net:2167:16)
    at listenInCluster (node:net:2224:12)
    at Server.listen (node:net:2344:7)
```

`lsof` named the first process:

```text
COMMAND   PID    USER   FD   TYPE  DEVICE SIZE/OFF NODE NAME
node    41883 poyrazk   12u  IPv6  0x86b2…      0t0  TCP *:58200 (LISTEN)
```

The error is emitted as an `'error'` event on the server. With no listener
for that event, Node throws it and the process exits. Node's own
documentation calls `EADDRINUSE` one of the most common errors raised when
listening.

## Common causes

### 1. The previous run is still alive

`Ctrl+Z` suspends a process instead of stopping it, a terminal tab you
closed may have left a background job, and a crashed `nodemon` or
`ts-node-dev` sometimes leaves its child running. `lsof` shows the PID. If
it's your old server, stop it. If this happens on every restart, check that
your watcher sends a signal the app handles, and close the server on
`SIGTERM`:

```js
process.on('SIGTERM', () => server.close(() => process.exit(0)));
```

### 2. The app calls `listen()` twice

A common Express layout has `app.js` that creates the app and `server.js`
that starts it. If `app.js` also calls `app.listen()`, or a test file
imports a module that listens, the second call fails in the same process.
Export the app without listening and call `listen()` in one place:

```js
// app.js
export const app = express();

// server.js
import { app } from './app.js';
app.listen(process.env.PORT ?? 3000);
```

Test frameworks such as Supertest accept the app object and bind their own
ephemeral port, so tests never need `listen()`.

### 3. Something else on the machine uses the port

On macOS, the AirPlay Receiver runs inside Control Center and listens on
port 5000: on our machine `lsof` showed `ControlCe` holding `*:5000`, a
common default for Flask and other dev servers. Turn off AirPlay Receiver in
System Settings or use another port. Databases, Docker port mappings and
other dev servers take their own defaults too.

### 4. Two Node processes in one container or VM

A process manager with two entries, `npm start` that runs both a build
watcher and a server, or a sidecar that listens on the app's port makes two
processes compete inside one network namespace. Only one of them can bind.

### 5. A different address on the same port

A socket bound to one address doesn't always block another address. On
macOS, our server on `:::58200` did not stop a second server from binding
`127.0.0.1:58200`. That leaves two servers on one port, each answering on
different addresses, which is harder to debug than the error. Bind every
server to the same host value and let `EADDRINUSE` tell you about the
conflict.

## Handle the error instead of crashing

When a port conflict is expected, such as a CLI that starts a local
callback server, listen for the event and choose what to do:

```js
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${err.port} is taken; set PORT to another value`);
    process.exit(1);
  }
  throw err;
});
```

To let the operating system choose a free port, listen on `0` and read the
port back from `server.address()`. In our test that returned port 50872.
That suits tests and local tools, not a web server that a proxy expects on a
known port.

## Port conflicts in other environments

Checked 19 December 2026:

| Where                                | What you see                                                                                      | How to find the owner                                                      |
| ------------------------------------ | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Node.js                              | `listen EADDRINUSE: address already in use :::3000`                                               | `lsof -nP -iTCP:3000 -sTCP:LISTEN`                                         |
| Python (`socket`, Uvicorn, Gunicorn) | `[Errno 48] Address already in use` on macOS, `[Errno 98]` on Linux                               | Same commands                                                              |
| Docker                               | `Bind for 0.0.0.0:3000 failed: port is already allocated`                                         | `docker ps` and its `PORTS` column                                         |
| Windows                              | `EADDRINUSE`, or `EACCES` when the port sits in a range Windows reserved                          | `netstat -ano`, `netsh interface ipv4 show excludedportrange protocol=tcp` |
| Gregale                              | Each instance has its own network; inside it, the app and its companions must use different ports | The deployment error names both workloads                                  |

## Ports on Gregale

Each [Gregale instance](/docs/app-instances) is one copy of your app in its
own microVM, so another app or another copy of yours can't hold your port.
Your server should listen on `0.0.0.0` and the port in the `PORT`
environment variable. For an image, Gregale takes that port from the
deployment, otherwise the image's single exposed TCP port, otherwise 8080:

```js
app.listen(Number(process.env.PORT ?? 3000), '0.0.0.0');
```

The one place a conflict can still happen is inside an instance. An app's
[companions](/docs/companions), such as an OpenTelemetry collector or a
database proxy, share its network namespace, so each one needs its own port.
Gregale checks this when it builds the deployment and fails it with
`workloads "main" and "<name>" both claim port <port>` instead of letting two
processes race for the port at startup.

To catch a wrong port before deploying an image, run it the way Gregale
does:

```sh
gregale doctor --image ghcr.io/acme/api:1.2 --boot
```

The [boot check](/docs/container-boot-check) reports whether the container
answered on `0.0.0.0:$PORT` and was still running 10 seconds after it
started.

Related: [ECONNREFUSED](/articles/econnrefused),
[npm ERR! code ELIFECYCLE](/articles/npm-err-code-elifecycle),
[ETIMEDOUT](/articles/etimedout) and
[No open ports detected](/articles/no-open-ports-detected).

Sources: Node.js [errors](https://nodejs.org/api/errors.html) and
[`net.Server` `listen()`](https://nodejs.org/api/net.html) documentation,
checked 19 December 2026. Error output reproduced locally with Node.js 26.5.0
on macOS.
