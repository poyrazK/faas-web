**ECONNREFUSED means your program reached a machine, and that machine said no:
nothing was listening at that address and port.** Usually the database or API
isn't running, it uses a different port, or `localhost` means something else
where your code runs, such as inside a container. Read the address and port in
the message, then check what listens there.

```text
Error: connect ECONNREFUSED 127.0.0.1:5432
                            └── address ┘ └ port
```

| The message shows                                            | Usual cause                                      | Go to                                          |
| ------------------------------------------------------------ | ------------------------------------------------ | ---------------------------------------------- |
| `127.0.0.1` and the port you expect                          | The service isn't running yet                    | [Start it](#1-the-service-isnt-running)        |
| `127.0.0.1`, and your code runs in Docker                    | `localhost` is the container itself              | [Docker](#2-localhost-inside-a-container)      |
| `::1`                                                        | `localhost` became an IPv6 address               | [Two addresses](#3-localhost-is-two-addresses) |
| An empty message, or `AggregateError`                        | Same as above, for both addresses                | [Two addresses](#3-localhost-is-two-addresses) |
| Port `80` or `443` that you never wrote                      | The URL has no port                              | [Port](#4-port-80-or-443-that-you-never-wrote) |
| An address you've never seen, such as `:7890`                | A proxy setting                                  | [Proxy](#5-a-proxy-that-isnt-running)          |
| "Unable to connect. Is the computer able to access the url?" | Bun's wording, for a refusal **or** a wrong name | [Bun](#the-same-error-in-other-languages)      |

## Find what is listening

Run this where the service should be:

- **macOS and Linux:** `sudo lsof -nP -iTCP:5432 -sTCP:LISTEN`
- **Linux, all programs:** `sudo ss -ltnp | grep 5432`
- **Windows:** `netstat -ano | findstr :5432`

No output means nothing listens: start the service. If there is output, look at
the address in front of the port. It decides who can connect:

| The server listens on         | You call `127.0.0.1` | You call `::1` | Another machine calls it |
| ----------------------------- | -------------------- | -------------- | ------------------------ |
| `127.0.0.1`                   | works                | refused        | refused                  |
| `::1`                         | refused              | works          | refused                  |
| `0.0.0.0`, or `*` marked IPv4 | works                | refused        | works                    |
| `[::]`, or `*` marked IPv6    | works                | works          | works                    |

Then test from the place where your **app** runs: `nc -vz 127.0.0.1 5432`. If
that works and the app still fails, the app uses another host or port than you
think.

## Causes and fixes

### 1. The service isn't running

It crashed, never started, or is still starting.

| Port    | Usually    | Start it (Linux / macOS with Homebrew)                                  |
| ------- | ---------- | ----------------------------------------------------------------------- |
| `5432`  | PostgreSQL | `sudo systemctl start postgresql` / `brew services start postgresql@18` |
| `3306`  | MySQL      | `sudo systemctl start mysql` / `brew services start mysql`              |
| `6379`  | Redis      | `sudo systemctl start redis-server` / `brew services start redis`       |
| `27017` | MongoDB    | `sudo systemctl start mongod` / `brew services start mongodb-community` |

If it works on the second try, your app starts faster than the database. In
Docker Compose, wait for a health check:

```yaml
services:
  app:
    build: .
    depends_on:
      db:
        condition: service_healthy
  db:
    image: postgres:18
    environment:
      POSTGRES_PASSWORD: example
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U postgres']
      interval: 2s
      retries: 15
```

Outside Compose, retry the first connection. Retry only a refusal, so a wrong
hostname still fails at once:

```js
async function waitFor(url, { tries = 8, delay = 250 } = {}) {
  for (let i = 1; ; i++) {
    try {
      return await fetch(url);
    } catch (err) {
      if (err.cause?.code !== 'ECONNREFUSED' || i === tries) throw err;
      await new Promise((r) => setTimeout(r, delay));
      delay = Math.min(delay * 2, 5_000);
    }
  }
}
```

A popular answer is to catch the error with `process.on('uncaughtException')`.
That keeps the process alive, but it still has no database.

### 2. localhost inside a container

Inside a container, `localhost` is that container, not your computer and not
the other containers.

- **Another container in the same Compose file:** use its service name and the
  port **inside** the container. With `ports: ['8001:5432']`, other containers
  use `db:5432`, and only your own computer uses `localhost:8001`.
- **A service on your computer:** use `host.docker.internal`. On Linux, add
  `extra_hosts: ['host.docker.internal:host-gateway']` first.
- **Your browser or Postman, calling a container:** the container must publish
  the port, and the app in it must listen on `0.0.0.0`, not `127.0.0.1`.

### 3. localhost is two addresses

`localhost` can be `127.0.0.1` (IPv4) and `::1` (IPv6). Node.js 20 and later
tries both, so when both are refused you get an `AggregateError` with an empty
message. The two real errors are inside:

```js
fetch('http://localhost:5432').catch((err) => {
  console.log(err.message); // "fetch failed"
  console.log(err.cause.code); // "ECONNREFUSED"
  console.log(err.cause.errors?.map((e) => e.message));
  // ["connect ECONNREFUSED ::1:5432", "connect ECONNREFUSED 127.0.0.1:5432"]
});
```

`connect ECONNREFUSED ::1:5432` alone comes from Node.js 17 to 19 or a client
that tries one address. Write `127.0.0.1` instead of `localhost`.

The reverse happens too. In our test a Node.js server started with
`listen(port, 'localhost')` accepted only `::1`, so `127.0.0.1` was refused. Dev
servers that listen on `localhost` by default can do the same. Start them on all
addresses, for example `vite --host`.

### 4. Port 80 or 443 that you never wrote

`ECONNREFUSED 127.0.0.1:80` means the URL has no port, and `:443` means it's an
`https://` URL with no port. In Postman or Bruno, change `http://localhost` to
`http://localhost:3000`, and check that a variable didn't lose its port. If the
port is 443, your local server probably speaks only `http://`.

### 5. A proxy that isn't running

If the address belongs to nothing in your code, look for a proxy variable:

```sh
env | grep -i _proxy
```

A VPN or debugging tool may have set it and then stopped. Remove it with
`unset HTTP_PROXY HTTPS_PROXY`. Postman and Bruno have their own proxy setting.

### 6. A firewall that rejects

A rule that rejects gives ECONNREFUSED. One that drops gives
[ETIMEDOUT](/articles/etimedout), after a long wait. An instant refusal from a
cloud database usually means a wrong port, not a firewall.

## Refused, silent or reset: 13 connections from a deployed app

How a connection fails says more than the code alone. On December 28, 2026 we
let one Node.js 24 app, running on Gregale (our hosting platform), connect to
everything that people usually get wrong:

| The app connected to                             | Result                                 | Time     |
| ------------------------------------------------ | -------------------------------------- | -------- |
| `127.0.0.1:5432`, no database there              | `connect ECONNREFUSED 127.0.0.1:5432`  | 0 ms     |
| `localhost:5432`                                 | `connect ECONNREFUSED 127.0.0.1:5432`  | 1 ms     |
| Itself on `127.0.0.1:3000`                       | Connected                              | 0 ms     |
| Itself on `[::1]:3000`                           | `connect ECONNREFUSED ::1:3000`        | 0 ms     |
| `db:5432`, a Compose name that isn't deployed    | `connect ECONNREFUSED 10.100.0.1:5432` | 3 ms     |
| `undefined:5432`, a variable that isn't set      | `connect ECONNREFUSED 10.100.0.1:5432` | 4 ms     |
| `http://api:3000`, a service that isn't deployed | `fetch failed`, cause ECONNREFUSED     | 7 ms     |
| Its own second service, on the right port        | 200 OK                                 | 34 ms    |
| The same service, on a port it doesn't use       | `read ECONNRESET`                      | 38 ms    |
| `example.com:443`                                | Connected                              | 10 ms    |
| `example.com:5432`, a port the host blocks       | No answer                              | over 6 s |
| `10.0.0.5:5432`, a private address               | No answer                              | over 6 s |
| `example.com:25`, the mail port                  | No answer                              | over 6 s |

- **Every refusal took 7 ms or less.** Something answered "no" at once, so the
  mistake is an address, a port or a program that isn't running.
- **Every blocked connection was silent.** We stopped waiting after 6 seconds.
  If yours hangs first, you have a firewall problem, whatever the code says.
- **A missing variable looks like a dead database.** `undefined` and `db` were
  refused by `10.100.0.1`, an address of the platform's internal network. On a
  laptop the same bug prints [`ENOTFOUND undefined`](/articles/getaddrinfo-enotfound).
  If you don't recognise the address, print the hostname your app uses.
- **`localhost` was IPv4 only there.** A server that listens on `::1` on your Mac
  can be unreachable once it's deployed.

### When your own app is the one refusing

The host has to reach your app too, so the two listening mistakes from
[the table above](#find-what-is-listening) also break a deploy. We shipped both on purpose:

| Mistake                                              | What the deploy printed                                               |
| ---------------------------------------------------- | --------------------------------------------------------------------- |
| `listen(3000, '127.0.0.1')`                          | `your app is listening on 127.0.0.1 — gateway traffic can't reach it` |
| Listening on 4000 while the host sets `PORT` to 3000 | `your app isn't accepting traffic on the port we expect`              |

Both deploys failed, and the version before them kept all of the traffic. On a
host that doesn't check this, you see a 502 instead. The fix is one line:

```js
server.listen(process.env.PORT ?? 3000, '0.0.0.0');
```

## The same error in other languages

We ran the same refused connection on December 24, 2026:

| Client      | What it prints                                                           |
| ----------- | ------------------------------------------------------------------------ |
| Node.js 26  | `connect ECONNREFUSED 127.0.0.1:5439`, or `fetch failed` with a cause    |
| Bun 1.3     | `Unable to connect. Is the computer able to access the url?`             |
| Python 3    | `ConnectionRefusedError: [Errno 61] Connection refused` (`111` on Linux) |
| Ruby 4      | `Failed to open TCP connection … (Connection refused - connect(2) …)`    |
| PHP 8       | `Failed to open stream: Connection refused`                              |
| `curl`      | `curl: (7) Failed to connect to localhost port 5439`                     |
| `redis-cli` | `Could not connect to Redis at 127.0.0.1:5439: Connection refused`       |

**Bun hides the difference.** It gave the same message and the same code,
`ConnectionRefused`, for a closed port and for a hostname that doesn't exist. So
when a tool built with Bun prints it, check the name first with
`curl -v <the URL>`: exit code 7 is a refusal, 6 is a name that doesn't resolve.

## Similar errors

| Code                                                       | Meaning                                              |
| ---------------------------------------------------------- | ---------------------------------------------------- |
| [ETIMEDOUT](/articles/etimedout)                           | No answer at all: dropped packets or a wrong address |
| [ENOTFOUND](/articles/getaddrinfo-enotfound)               | The hostname has no address                          |
| [ECONNRESET](/articles/econnreset-socket-hang-up)          | It connected, then the other side cut the connection |
| [ERR_CONNECTION_REFUSED](/articles/err-connection-refused) | The same refusal in a browser (Chrome error -102)    |

## Running the app on Gregale

- `127.0.0.1` is your app and its [companions](/docs/companions). Reach your
  other services [by name](/articles/private-microservice-networking-no-vpc), as
  `http://<name>.svc.gregale:10081` or on the port the service listens on, and a
  [managed PostgreSQL](/docs/postgres) database through `DATABASE_URL`.
- A service that has scaled to zero doesn't refuse. The call waits while Gregale
  wakes it, about 0.2 seconds in our test.
- Blocked destinations time out. This lists each one with the reason and the
  command that allows it, where there is one:

  ```sh
  gregale app my-api network blocked --since 1h
  ```

  ```text
  tcp [2606:4700:10::ac42:93f3]:5432  port_not_open  attempts=1
    why: Apps may connect to ports 80 and 443 and to the extra ports they open; port 5432 is not open.
    run: gregale app my-api egress-ports add 5432
  ```

  Extra ports are a Pro and Scale feature.

Sources, checked on December 24, 2026: Node.js
[system errors](https://nodejs.org/api/errors.html#common-system-errors) and
[`autoSelectFamily`](https://nodejs.org/api/net.html#socketconnectoptions-connectlistener),
Docker's [Compose networking](https://docs.docker.com/compose/how-tos/networking/)
and [startup order](https://docs.docker.com/compose/how-tos/startup-order/),
[Vite's `server.host`](https://vite.dev/config/server-options) and the
[errno manual page](https://man7.org/linux/man-pages/man3/errno.3.html). We ran
the listening table and the messages in other languages on a Mac, and the 13
connections and the two failed deploys on Gregale's production servers. The
Docker, Windows and Linux steps follow the documentation.
