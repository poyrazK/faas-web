**ERR_CONNECTION_REFUSED means the browser reached the server's address, but
nothing there accepted the connection on that port.** The machine answered the
connection attempt with a refusal, which happens when no program listens on
the port, when the server listens only on `127.0.0.1`, or when a firewall
rejects the connection. Start the server, make it listen on the address and
port you are connecting to, and check the firewall.

Chrome reports it as error -102, "a connection attempt was refused". If the
site isn't yours, the only fixes on your side are the URL (the port, `http://`
vs `https://`) and any VPN or proxy in the way; the rest of this page is for
the person running the server.

## Refused vs timed out vs not resolved

| Chrome error                                                   | What happened                                                                           |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| **ERR_CONNECTION_REFUSED**                                     | The address answered and refused: nothing listening, or a firewall rejecting            |
| [ERR_CONNECTION_TIMED_OUT](/articles/err-connection-timed-out) | No answer at all: a firewall dropping packets, a wrong IP address, a machine that's off |
| [ERR_NAME_NOT_RESOLVED](/articles/err-name-not-resolved)       | DNS has no address for the name                                                         |
| [ERR_CONNECTION_RESET](/articles/err-connection-reset)         | The connection was accepted, then cut off                                               |

A refusal is fast and definite, which narrows the search: the request reached a
machine, and the problem is what runs on it.

## Common causes

### 1. The server isn't running

The app crashed, failed to start, or the development server was stopped. On
the server, see what listens:

```sh
ss -ltnp            # every listening TCP socket and the process that owns it
ss -ltnp | grep 3000
```

Nothing on the port means nothing to connect to: start the server and read its
output or log for why it stopped.

> **On Gregale:** an app that has scaled to zero still accepts the connection.
> Gregale holds the request while the app wakes, and a browser sees a short
> waking page if that takes more than 1.5 seconds, then the app. See
> [what browsers see while an app wakes](/docs/scale-to-zero-wake-page).

### 2. It listens on 127.0.0.1 only

A server bound to `127.0.0.1` (or `localhost`) accepts connections from the
same machine and refuses every other one, including from your laptop to a VM
and from the host into a Docker container. In the `ss` output, `127.0.0.1:3000`
means local only, while `0.0.0.0:3000`, `*:3000` or `[::]:3000` means every
interface. Bind to all interfaces:

```sh
uvicorn main:app --host 0.0.0.0 --port 8000
flask run --host=0.0.0.0
vite --host
```

### 3. The wrong port, or a port Docker didn't publish

The app runs on 3000 and the browser asks for 8080, or the app runs in a
container whose port isn't published. `docker ps` shows the mapping in its
PORTS column; without `-p 8080:8080` (or `ports:` in Compose) the host has
nothing listening there.

### 4. https:// to a server that only speaks http

`https://` connects to port 443. A development server listening on port 80 or
3000 has nothing on 443, so the connection is refused. A browser that
remembers HSTS for the name keeps upgrading to `https://` even when you type
`http://`.

### 5. A firewall that rejects

A firewall rule that **rejects** (`ufw reject`, `iptables -j REJECT`) gives a
refusal. A rule that **drops** gives a timeout instead. Check `ufw status`,
`iptables -L`, and your cloud provider's security group.

## Find the cause

1. **Connect from the server itself:** `curl -v http://127.0.0.1:3000/`. If
   that works and remote connections are refused, the bind address or a
   firewall is the cause.
2. **Connect from where the browser is:** `nc -vz example.com 443`. "Connection
   refused" confirms the port is closed on that address.
3. **Check DNS:** `dig +short example.com`. A refusal from an address you don't
   recognise means the name still points at an old server.

## Running the app on Gregale

On Gregale the browser never connects to your app directly. It connects to
Gregale's edge, which always listens on ports 80 and 443, redirects plain HTTP
to HTTPS and forwards the request to your app. So ERR_CONNECTION_REFUSED on an
app's domain usually means the domain doesn't point at Gregale yet: compare
`dig +short` with the records `gregale domain doctor` expects. See
[custom domains](/docs/custom-domains).

Your app must listen on `0.0.0.0` and on the port in `$PORT` (8080 unless you
set one). Gregale waits for that port to accept connections before it sends
the app traffic, and rejects localhost-only binds and development servers
before upload where it can detect them. For an image,
`gregale doctor --image IMAGE --boot` runs it locally the way Gregale starts
it and names the mistake, such as a server bound to `127.0.0.1` or to a port
other than `$PORT`; see [booting an image locally](/docs/container-compatibility#boot-the-image-locally-before-deploying).

When Gregale can't connect to a running instance, the visitor doesn't get a
browser connection error: Gregale answers 503 with a code such as
`bad_gateway` or `app_unavailable`. The [503 guide](/articles/503-service-unavailable#how-gregale-reports-it)
explains each code.

For the server-side version of this error, see
[ECONNREFUSED](/articles/econnrefused). For every HTTP status, see the
[HTTP status codes reference](/articles/http-status-codes).

Sources: Chromium's [network error list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h)
and the [ss manual page](https://man7.org/linux/man-pages/man8/ss.8.html),
checked on 8 December 2026.
