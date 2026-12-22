**ECONNREFUSED means your program tried to open a connection and the other
side refused it: nothing was listening at that address and port.** The
database, cache or API you're calling isn't running, is on a different host
or port, or "localhost" doesn't mean what the code assumes, which is the usual
case inside containers. Find the address in the error, then check that
something listens there.

It looks like this in different runtimes:

```text
Error: connect ECONNREFUSED 127.0.0.1:5432                          # Node.js
ConnectionRefusedError: [Errno 111] Connection refused              # Python
connection to server at "localhost" (127.0.0.1), port 5432 failed: Connection refused   # psycopg / libpq
```

## Refused vs timed out

| Error            | What happened                                                                        |
| ---------------- | ------------------------------------------------------------------------------------ |
| **ECONNREFUSED** | The address answered at once and refused: nothing listening, or a firewall rejecting |
| ETIMEDOUT        | No answer: a firewall dropping packets, the wrong IP address, a blocked network      |
| ENOTFOUND        | DNS has no address for the host name                                                 |

## Common causes

### 1. The service isn't running

The database or cache crashed, never started, or is still starting. Check it
and read its log:

```sh
docker compose ps
ss -ltnp | grep 5432    # on the service's host: is anything listening?
```

> **On Gregale:** a call to a service that has scaled to zero waits while
> Gregale restores the service, then goes through, so a parked service doesn't
> cause ECONNREFUSED. Services in a Gregale project also wake together: when
> one starts waking, Gregale starts the services it usually calls, so the
> waits overlap. See [waking chained services together](/articles/chained-cold-starts-wake-services-together).

The names, the URLs and who may call whom are in [private networking without a
VPC](/articles/private-microservice-networking-no-vpc).

### 2. localhost inside a container

Inside a container, `localhost` is the container itself, not your machine and
not the other containers. In Docker Compose, use the service name
(`postgres://db:5432`). To reach a service on the host, use
`host.docker.internal` on Docker Desktop; on Linux, add
`--add-host=host.docker.internal:host-gateway` (or `extra_hosts` in Compose).

### 3. Connecting before the service is ready

The app starts faster than the database and its first connection is refused.
In Compose, wait for a health check with
`depends_on: { db: { condition: service_healthy } }`, and retry the first
connection with a short backoff either way.

### 4. A missing setting falls back to localhost

`DATABASE_URL` or `REDIS_URL` isn't set in this environment, so the client
library uses its default, usually `localhost` and the standard port. Print the
host and port the app actually uses (not the password) at startup.

### 5. localhost resolved to IPv6

`connect ECONNREFUSED ::1:5432` means Node resolved `localhost` to the IPv6
address while the service listens on IPv4 only. Connect to `127.0.0.1`, or
make the service listen on both. Since Node 20, `net.connect` tries both
address families by default, which hides this in most cases.

### 6. A firewall that rejects

A rule that rejects the connection gives ECONNREFUSED; one that drops it gives
ETIMEDOUT.

## Find the cause

From the same place the app runs (the same container, the same machine):

```sh
nc -vz db 5432       # "succeeded" / "open": reachable; "refused": nothing listening
getent hosts db      # what the host name resolves to there
```

If it's refused here, fix the service, port or host. If it works here but the
app still fails, the app is using a different host or port than you think.

## Running the app on Gregale

Inside your app's microVM, `127.0.0.1` is your app and its
[companions](/docs/companions): they share one network, and each process gets
the companions' loopback addresses in variables such as
`FAAS_WORKLOAD_DATABASE_PROXY_ADDR=127.0.0.1:5432`. A database on your laptop
or in another service is not at `localhost`. For
[managed PostgreSQL](/docs/postgres), attach the database and read
`DATABASE_URL`, which reaches it through a connection pooler.

Gregale drops outbound connections it doesn't allow: private ranges
(`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `100.64.0.0/10`), link-local
and metadata addresses, and port 25. So they time out instead of being
refused. List what your app tried and why each was blocked:

```sh
gregale app APP_ID network blocked --since 7d
```

See [networking](/docs/networking#see-what-was-blocked) and the
[blocked destinations](/docs/egress-denylist).

Related: [ECONNRESET and socket hang up](/articles/econnreset-socket-hang-up)
for connections that open and then break,
[connect ETIMEDOUT](/articles/etimedout) for connections nothing answers, and
[ERR_CONNECTION_REFUSED](/articles/err-connection-refused) for the browser's
version of this error.

Sources: Node.js [common system errors](https://nodejs.org/api/errors.html)
and [net documentation](https://nodejs.org/api/net.html), the
[errno manual page](https://man7.org/linux/man-pages/man3/errno.3.html) and
Docker's [Compose startup order](https://docs.docker.com/compose/how-tos/startup-order/),
checked on 8 December 2026.
