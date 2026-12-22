**`getaddrinfo ENOTFOUND` means Node.js couldn't turn a hostname into an IP
address.** The message ends with the name it tried, as in
`Error: getaddrinfo ENOTFOUND api.example.com`. Most often that name is wrong:
a typo, a full URL where a bare hostname belongs, or an environment variable
that isn't set. Otherwise it's a name that only resolves somewhere else, such
as a Docker Compose service name or a host on a private network. Read the name
in the message first; it usually shows which case you're in.

`getaddrinfo` is the operating system's name lookup. Node's `dns.lookup()`
calls it for `http`, `net`, `fetch` and most database drivers, and reports
`ENOTFOUND` when the name has no address. Node's documentation notes that some
lookups failing for other reasons get the same code.

## Read the hostname in the message

| The message ends with                   | What happened                                                                                                                      |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `ENOTFOUND undefined`                   | The hostname came from an environment variable that isn't set, and JavaScript turned `undefined` into the string `"undefined"`.    |
| `ENOTFOUND https://api.example.com`     | A full URL was passed where a hostname belongs, such as the `host` option of `http.request()` or a database `host` setting.        |
| `ENOTFOUND db` or `ENOTFOUND postgres`  | A Docker Compose service name, which only resolves on the Compose network.                                                         |
| `ENOTFOUND registry.npmjs.org`          | npm can't resolve its registry: no network, a proxy that needs configuring, or broken DNS.                                         |
| `getaddrinfo EAI_AGAIN api.example.com` | Not ENOTFOUND: the lookup failed temporarily because the DNS server didn't answer. Retry, then check the network and the resolver. |

## Common causes

### 1. A typo, or a record that doesn't exist

`dig +short api.example.com` printing nothing means DNS has no address for the
name. Check the spelling, and for a record you just created, wait for it to
reach the resolver you're using.

### 2. The variable isn't set where the code runs

A `.env` file loaded on your laptop isn't loaded in CI, a container or a host,
so `process.env.DATABASE_HOST` is `undefined` there. Log the hostname, not the
whole URL with its password, when the app starts:

```js
console.log('db host:', new URL(process.env.DATABASE_URL).hostname);
```

### 3. A URL in place of a hostname

`http.request({ host: 'https://api.example.com' })` looks up the whole string.
Pass `host: 'api.example.com'`, or pass the URL itself to `fetch()` or
`http.request(new URL(...))`.

### 4. A name that only resolves somewhere else

Compose service names resolve only between containers on the Compose network,
Kubernetes names such as `api.default.svc.cluster.local` only inside the
cluster, and company hostnames only on the company VPN. The same code fails on
any other machine. Use the hostname that's valid where the code runs, from
configuration.

> **On Gregale:** deploy a Compose file as a project and its services call
> each other by name through URLs Gregale injects: each `depends_on` entry gets
> a `GREGALE_SERVICE_<NAME>_URL` variable, and every service answers at
> `http://<name>.svc.gregale:10081`. See
> [private networking without a VPC](/articles/private-microservice-networking-no-vpc)
> for the setup and measured call times.

### 5. DNS inside a container or behind a VPN

A container uses the resolver in its `/etc/resolv.conf`; when that resolver is
unreachable, lookups fail, usually as `EAI_AGAIN`. VPN clients and proxies on
developer machines can also intercept lookups.

## Find the cause

```sh
node -e "require('node:dns').lookup('api.example.com', console.log)"
dig +short api.example.com
```

`dig` asks DNS directly, while `dns.lookup()` goes through the system, which
also reads `/etc/hosts`. If `dig` finds the name and Node doesn't, compare the
two: a stale `/etc/hosts` entry or a different resolver is the usual
difference.

## Running the app on Gregale

- **Name lookups go to Gregale's resolver.** DNS over HTTPS or TLS from the app
  doesn't work, and hostnames that only exist on your company network don't
  resolve.
- **Call your other services by their Gregale name:**
  `http://<name>.svc.gregale:10081`, or the `GREGALE_SERVICE_<NAME>_URL`
  variables Gregale injects for each `depends_on` entry in a Compose project.
  See how [private service networking](/solutions/multi-service-networking)
  works and [how to call another app by name](/docs/internal-services#call-another-app-by-name).
- **Read the database URL from the environment.** `gregale add postgres --app
my-api` binds a managed database to the app as `DATABASE_URL`, so don't
  hard-code a Compose hostname such as `postgres` in the app. See
  [managed PostgreSQL](/docs/postgres).
- **Set the variables the code expects** with `gregale env push`. See the
  [.env file guide](/articles/env-file) for how Gregale reads a `.env` file.

Related: [ERR_NAME_NOT_RESOLVED](/articles/err-name-not-resolved) and
[DNS_PROBE_FINISHED_NXDOMAIN](/articles/dns-probe-finished-nxdomain) (the
browser's versions), [ECONNREFUSED](/articles/econnrefused) and
[connect ETIMEDOUT](/articles/etimedout).

Sources: the Node.js [dns](https://nodejs.org/api/dns.html#dnslookuphostname-options-callback)
and [errors](https://nodejs.org/api/errors.html#common-system-errors)
documentation, checked on 9 December 2026. The `undefined` and URL messages
were reproduced with Node.js the same day.
