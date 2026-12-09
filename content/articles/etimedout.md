**`ETIMEDOUT` means a network operation got no answer in time.** In Node.js it
usually reads `Error: connect ETIMEDOUT 203.0.113.10:443`: the TCP connection
to that address never completed. Nothing refused it and nothing accepted it;
the packets were dropped or went nowhere. Find out why that address doesn't
answer from the machine your code runs on. The usual reasons are a firewall or
IP allowlist, a blocked outbound port, a wrong address, or a server that's
down.

A refusal is different: `ECONNREFUSED` proves a machine answered and turned the
connection down, so the address is right and nothing listens on the port.

## The forms it takes

| Message                                                    | What timed out                                                                                                                                |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `connect ETIMEDOUT 203.0.113.10:5432`                      | Opening the TCP connection. Node sets no connect timeout of its own, so the operating system gives up; on Linux that takes about two minutes. |
| `read ETIMEDOUT`                                           | An open connection stopped answering, so its retransmissions went unacknowledged.                                                             |
| `AggregateError [ETIMEDOUT]`                               | Node.js 18.18, 20 and later try a host's IPv6 and IPv4 addresses in turn and report every failed attempt together.                            |
| `TypeError: fetch failed`, cause `UND_ERR_CONNECT_TIMEOUT` | The built-in `fetch` gave up connecting after its default 10 seconds.                                                                         |
| `ECONNABORTED` from axios                                  | axios's own `timeout`. Its `http` adapter reports `ETIMEDOUT` instead when `transitional.clarifyTimeoutError` is set.                         |

## Common causes

### 1. A firewall or IP allowlist drops your traffic

Database services and partner APIs often accept connections only from listed
IP addresses, and cloud security groups drop anything they don't allow. The
classic sign: the connection works from your laptop and times out from the
server. Add the server's outbound address to the allowlist, or connect over the
provider's private network.

### 2. The outbound port is blocked

Most cloud providers block or restrict outbound port 25, so a mailer that
sends straight to SMTP times out in production. Use the mail provider's
submission port (587 or 465) or its HTTP API. Office and school networks
block other ports too.

### 3. The address is wrong or unreachable

An address where no machine answers, or a private address such as `10.0.0.5`
copied from inside another network, times out rather than refusing. Compare
`dig +short db.example.com` with the address you expect.

### 4. IPv6 doesn't route from your network

Before Node.js 18.18 and 20.0, a host whose IPv6 address doesn't route from
your network can time out even though IPv4 would work. Newer versions try both
by default. On older ones, `--dns-result-order=ipv4first` puts IPv4 addresses
first.

### 5. The server is down or overloaded

A machine that's off, or a server whose listen queue is full, stops answering
new connections.

## Find the cause

1. **From the same machine or container:** `nc -vz -w 5 HOST PORT`. A timeout
   confirms the packets aren't answered; "refused" means a machine answered.
2. **From another network:** if it works from your laptop, look at firewalls,
   allowlists and outbound rules on the server's side.
3. **Fail faster while you debug:** pass `signal: AbortSignal.timeout(5000)`
   to `fetch`, or set the driver's connect timeout, so each attempt fails in
   seconds rather than minutes.

## Running the app on Gregale

Gregale drops the outbound connections it blocks, so the app's client reports a
timeout, not a refusal. Blocked on every plan:

- private ranges (`10.0.0.0/8`, `100.64.0.0/10`, `172.16.0.0/12`,
  `192.168.0.0/16`) and link-local and metadata addresses (`169.254.0.0/16`);
- port 25, with 465 and 587 open only to destinations on the app's
  [egress allowlist](/docs/networking#outbound-connections) (Hobby and up);
- ports other than 80 and 443, until a Pro or Scale app opens them with
  `gregale app egress-ports add <port>`;
- an IP address the app never looked up: connect by hostname.

`gregale app APP_ID network blocked --since 7d` lists each blocked attempt with
the reason and the setting that would allow it. For a database or API that
allowlists source addresses, a Scale app can pin a
[static egress IP](/docs/static-egress-ip), or the app can use a
[managed PostgreSQL](/docs/postgres) database instead.

Related: [ECONNREFUSED](/articles/econnrefused),
[ECONNRESET and socket hang up](/articles/econnreset-socket-hang-up),
[ERR_CONNECTION_TIMED_OUT](/articles/err-connection-timed-out) (the browser's
version), and [context deadline exceeded](/articles/context-deadline-exceeded)
(Go's).

Sources: the Node.js [errors](https://nodejs.org/api/errors.html#common-system-errors)
and [net](https://nodejs.org/api/net.html#socketconnectoptions-connectlistener)
documentation, undici's [Client options](https://github.com/nodejs/undici/blob/main/docs/docs/api/Client.md)
and the [axios README](https://github.com/axios/axios#handling-errors),
checked on 9 December 2026. The `fetch` failure was reproduced with Node.js
the same day.
