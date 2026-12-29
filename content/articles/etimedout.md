**`ETIMEDOUT` means a network operation got no answer in time.** In Node.js it
usually reads `Error: connect ETIMEDOUT 203.0.113.10:443`: the TCP connection
to that address never completed. Nothing refused it and nothing accepted it.
The packets were dropped or went nowhere, so find out why that address doesn't
answer from the machine your code runs on:

```sh
nc -vz -w 5 203.0.113.10 443       # from the machine that shows the error
nc -vz -w 5 203.0.113.10 443       # from another network, such as your laptop
```

| Result                             | What it means                                                      | Fix                                                                            |
| ---------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Fails on the server, works at home | A firewall, IP allowlist or missing outbound route on one side     | [Allow the server's address](#1-a-firewall-or-ip-allowlist-drops-your-traffic) |
| Fails everywhere                   | The address or port is wrong, or the server is down                | [Check the address](#3-the-address-is-wrong-or-unreachable)                    |
| "Connection refused"               | A machine answered, and nothing listens on that port               | See [ECONNREFUSED](/articles/econnrefused)                                     |
| Works in both, fails now and then  | An overloaded server, or an idle connection that a gateway dropped | [Retry, and keep connections alive](#retry-a-timeout-safely)                   |

## The forms it takes

The code depends on the client, not on the cause. We connected each one to an
address that never answers, with Node.js 26.5 on 25 December 2026:

| Client                               | Error                                                      | Default connect timeout                    |
| ------------------------------------ | ---------------------------------------------------------- | ------------------------------------------ |
| `net`, `http`, `https`               | `connect ETIMEDOUT 10.255.255.1:443`                       | None. macOS gave up after 75 s             |
| `fetch`                              | `TypeError: fetch failed`, cause `UND_ERR_CONNECT_TIMEOUT` | 10 s                                       |
| `fetch` with `AbortSignal.timeout()` | `TimeoutError: The operation was aborted due to timeout`   | Yours                                      |
| axios 1.23 with `timeout`            | `ECONNABORTED`, "timeout of 2000ms exceeded"               | None, so it waits for the operating system |
| `pg` 8.23 (PostgreSQL)               | `timeout expired`, with no `code`                          | None: set `connectionTimeoutMillis`        |
| `mysql2` 3.27                        | `connect ETIMEDOUT`                                        | 10 s (`connectTimeout`)                    |
| `ioredis` 6.2                        | `connect ETIMEDOUT`                                        | 10 s (`connectTimeout`)                    |

On Linux the operating system takes about two minutes to give up. Three more
forms you may see:

- **`read ETIMEDOUT`**: an open connection stopped answering, so its
  retransmissions went unacknowledged.
- **`AggregateError [ETIMEDOUT]`**: Node.js 18.18, 20 and later try a host's
  IPv6 and IPv4 addresses in turn and report every failed attempt together.
- **`ETIMEDOUT` from axios's own timeout**: set
  `transitional: { clarifyTimeoutError: true }` and axios reports `ETIMEDOUT`
  instead of `ECONNABORTED`.

## Common causes

### 1. A firewall or IP allowlist drops your traffic

Database services and partner APIs often accept connections only from listed
IP addresses, and cloud security groups drop anything they don't allow. The
classic sign: the connection works from your laptop and times out from the
server. Add the server's outbound address to the allowlist, or connect over the
provider's private network. To see which address the server uses, run
`curl -s https://checkip.amazonaws.com` on it.

### 2. The outbound port is blocked

Most cloud providers block or restrict outbound port 25, so a mailer that
sends straight to SMTP times out in production. Use the mail provider's
submission port (587 or 465) or its HTTP API. Office and school networks
block other ports too.

### 3. The address is wrong or unreachable

An address where no machine answers, or a private address such as `10.0.0.5`
copied from inside another network, times out rather than refusing. Compare
`dig +short db.example.com` with the address in the error.

### 4. IPv6 doesn't route from your network

Before Node.js 18.18 and 20.0, a host whose IPv6 address doesn't route from
your network can time out even though IPv4 would work. Newer versions try both
by default. On older ones, `--dns-result-order=ipv4first` puts IPv4 addresses
first.

### 5. The server is down or overloaded

A machine that's off, or a server whose listen queue is full, stops answering
new connections.

## Fix it where it happens

### AWS Lambda

A function that isn't attached to a VPC can reach the internet. One that is
attached can't, until its private subnets have a route to a NAT gateway.
That's the usual reason a function times out right after you connect it to a
VPC to reach a database. Check three things:

1. Every subnet the function uses is private and has a default route to a NAT
   gateway. If only some do, the errors come and go.
2. The function's security group allows the outbound port, and the database's
   security group allows the function's group in.
3. If the subnet has a network ACL, it allows return traffic on ports
   1024–65535.

A NAT gateway also drops connections that sit idle for 350 seconds. A pool that
reuses one after a quiet spell can then time out, so turn on TCP keepalive.

### npm install

`npm error code ETIMEDOUT` means npm couldn't reach the registry. Check which
registry and proxy npm is using:

```sh
npm config get registry
npm config get proxy; npm config get https-proxy
npm ping
```

A leftover proxy setting from an old network is a common reason:
`npm config delete proxy` and `npm config delete https-proxy` remove it. On a
network that requires a proxy, set `HTTPS_PROXY` instead. npm already retries
twice. For a slow link rather than a blocked one, raise `fetch-retries` and
`fetch-timeout`.

### Postman

Open the Postman Console to see the proxy and address Postman really used. By
default it takes the operating system's proxy settings. If your code or `curl`
works and Postman doesn't, check the proxy settings first, then
**Settings > App settings > Request timeout**, which may be set too short.

### Database clients

Set a connect timeout, so a blocked port shows up in seconds instead of minutes:

```js
// pg
new Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000,
  keepAlive: true,
});
// mysql2
mysql.createPool({ uri: process.env.DATABASE_URL, connectTimeout: 5000, enableKeepAlive: true });
// ioredis
new Redis(process.env.REDIS_URL, { connectTimeout: 5000 });
```

## Retry a timeout safely

A retry helps when the timeouts come and go. It can't help when a firewall
drops every attempt. Give each attempt its own short timeout, wait longer
between attempts, and stop after a few:

```js
const RETRYABLE = new Set([
  'ETIMEDOUT',
  'ECONNRESET',
  'ECONNREFUSED',
  'EAI_AGAIN',
  'UND_ERR_CONNECT_TIMEOUT',
]);

async function getWithRetry(url, { attempts = 3, timeoutMs = 5000 } = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    } catch (err) {
      const code = err.name === 'TimeoutError' ? 'ETIMEDOUT' : err.cause?.code;
      if (attempt === attempts || !RETRYABLE.has(code)) throw err;
      const wait = Math.random() * 250 * 2 ** attempt;
      console.warn(`${code} on attempt ${attempt}, retrying in ${Math.round(wait)} ms`);
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
}
```

In our test it got through a server that ignored the first two requests, gave
up after three attempts on an address that never answers, and didn't retry a
hostname that doesn't exist.

Retry only requests that are safe to repeat. A `connect` timeout means the
request was never sent. A timeout while waiting for the response doesn't tell
you whether the server did the work, so a payment or an order needs an
[idempotency key](/articles/api-idempotency-key) before you repeat it.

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
the reason and the setting that would allow it, so you don't have to guess
which side dropped the packets. For a database or API that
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
documentation, undici's [Client options](https://github.com/nodejs/undici/blob/main/docs/docs/api/Client.md),
the [axios README](https://github.com/axios/axios#handling-errors),
[node-postgres's client options](https://node-postgres.com/apis/client),
AWS's guides to [ETIMEDOUT in Lambda](https://repost.aws/knowledge-center/lambda-function-etimedout-error)
and [NAT gateway timeouts](https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-troubleshooting.html),
[npm's config reference](https://docs.npmjs.com/cli/v11/using-npm/config) and
[Postman's troubleshooting page](https://learning.postman.com/docs/sending-requests/troubleshooting-api-requests/),
checked on 25 December 2026.
