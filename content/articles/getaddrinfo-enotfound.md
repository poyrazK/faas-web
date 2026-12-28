**`getaddrinfo ENOTFOUND` means Node.js asked for the IP address of a hostname
and got none.** The name it tried is at the end of the message, and it usually
shows the mistake: `undefined` is a missing variable, `https://…` is a URL where
a hostname belongs, and `db` is a Docker name used outside Docker. If the name
looks right, test it with `nslookup`. The server itself isn't the problem yet,
because your program never reached it.

## Read the name in the message

We made each of these fail in Node.js 26 on December 24, 2026.

| The message ends with                      | What went wrong                                           | Fix                                                            |
| ------------------------------------------ | --------------------------------------------------------- | -------------------------------------------------------------- |
| `ENOTFOUND undefined`                      | A variable isn't set, and JavaScript wrote it as text     | [Set the variable](#1-the-variable-isnt-set)                   |
| `ENOTFOUND https://api.example.com`        | A full URL in a `host` setting                            | Use `api.example.com`                                          |
| `ENOTFOUND https`                          | The URL has `https://` twice                              | Remove one, often from the variable                            |
| `ENOTFOUND localhost:3000`                 | The port is inside the `host` setting                     | Use `host: 'localhost', port: 3000`                            |
| `ENOTFOUND example.com/api`                | The path is inside the `host` setting                     | Move it to `path`                                              |
| `ENOTFOUND {{baseUrl}}`                    | Postman, Bruno or a template didn't fill in the variable  | [Choose the environment](#4-postman-bruno-and-other-api-tools) |
| `ENOTFOUND "example.com"` or a stray space | Quotes or a space came along from a `.env` file or a copy | Remove them                                                    |
| `ENOTFOUND app`, your database user        | The password has a `#`, `/` or `?`                        | [Encode the password](#2-the-password-breaks-the-url)          |
| `ENOTFOUND db` or `postgres`               | A Compose service name, used outside its network          | [Use the right name](#3-the-name-only-works-somewhere-else)    |
| `ENOTFOUND host.docker.internal`           | Docker's name for your computer, unknown here             | [Use the right name](#3-the-name-only-works-somewhere-else)    |
| `ENOTFOUND registry.npmjs.org`             | npm has no network or needs a proxy                       | [Fix DNS](#5-dns-is-broken-on-the-machine)                     |
| A correct public name                      | No record, or broken DNS                                  | [Test the name](#test-the-name)                                |

With `fetch`, the message is only `TypeError: fetch failed`. The name is in
`err.cause.message`.

### The same mistake can print a different error on your host

A laptop asks an ordinary DNS server. Many hosts and clusters run their own,
so a wrong name can get a different answer there. On December 28, 2026 we ran
the same lookups with Node.js on a Mac and inside an app deployed on Gregale, our
hosting platform:

| Name the app looked up                    | On our laptop | In the deployed app                        |
| ----------------------------------------- | ------------- | ------------------------------------------ |
| `undefined`, `db`, `postgres`, `app`      | ENOTFOUND     | An internal address, then **ECONNREFUSED** |
| `localhost:3000`, `example.com/api`       | ENOTFOUND     | ENOTFOUND                                  |
| `"example.com"`, with the quotes          | ENOTFOUND     | ENOTFOUND                                  |
| `host.docker.internal`                    | ENOTFOUND     | ENOTFOUND                                  |
| `api.default.svc.cluster.local`           | ENOTFOUND     | **EAI_AGAIN**                              |
| `api.internal.example.com`, never created | ENOTFOUND     | ENOTFOUND, after 69 ms                     |

The first row is the surprise. A missing `DATABASE_URL` that says
`getaddrinfo ENOTFOUND undefined` on your laptop said
`connect ECONNREFUSED 10.100.0.1:5432` once deployed, because the platform's own
name server answers short names. If a deployed app is refused by an address
starting with `10.` that you never wrote, print the hostname before you look at
the database.

The Kubernetes name failed there with EAI_AGAIN, which looks like a passing
network problem. It isn't one, and a retry won't help: the name exists only
inside a cluster.

## Test the name

Run these on the machine or in the container where the error happens:

```sh
node -e "require('node:dns').lookup('api.example.com', console.log)"
nslookup api.example.com
```

- **Both fail:** the name has no address. Check the spelling and the DNS
  records. A name can exist and still fail, because it needs an A or AAAA
  record. We got ENOTFOUND for a name that has only a TXT record.
- **`nslookup` works and Node.js fails:** Node.js asks the operating system,
  which also reads `/etc/hosts` and the VPN's settings. Look there.
- **Both work, but your app fails:** the app uses another name. Print it.

## Causes and fixes

### 1. The variable isn't set

A `.env` file on your laptop isn't read in CI, in a container or on a host. Check
the variable when the app starts, so you see its name instead of `undefined`:

```js
import { lookup } from 'node:dns/promises';

async function checkHost(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  const { hostname } = new URL(value);
  const { address } = await lookup(hostname);
  console.log(`${name}: ${hostname} -> ${address}`); // no password in the log
}

await checkHost('DATABASE_URL');
```

It prints `DATABASE_URL: localhost -> ::1`, or stops with
`DATABASE_URL is not set`. In GitHub Actions, remember that pull requests from
forks don't get your secrets, so the variable is empty there.

#### What this check does to a bad release

Stopping at startup sounds risky for a live app. We tried it on December 28,
2026: an app with this check was serving on Gregale, and we gave it a
`DATABASE_URL` with a hostname that doesn't exist, in two ways.

| How the wrong value arrived       | What happened to the new copy                                                              | What visitors got                    |
| --------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------ |
| We changed it and restarted       | It crashed at every start with `getaddrinfo ENOTFOUND db.internal.example.com` in the logs | 200 on all 8 requests, old version   |
| We deployed a new version with it | The deploy failed before it got any traffic and printed the same line                      | The old version kept 100% of traffic |

Without the check, an app like this starts, passes its health check and fails on
the first request that needs the database. The check moves the error
from your users to your deploy log. It only helps on a host that keeps the old
version until the new one answers, so confirm that yours does.

### 2. The password breaks the URL

In a connection string, `#`, `/` and `?` end the host part. We parsed these with
Node.js:

| Connection string                        | Host that Node.js reads |
| ---------------------------------------- | ----------------------- |
| `postgres://app:12#ss@db.example.com/x`  | `app`                   |
| `postgres://app:p@ss#1@db.example.com/x` | `ss`                    |
| `postgres://app:pa#ss@db.example.com/x`  | none: `Invalid URL`     |
| `postgres://app:p%23ss@db.example.com/x` | `db.example.com`        |

Encode the password before you put it in the URL:

```sh
node -p "encodeURIComponent('p@ss#1')"   # p%40ss%231
```

### 3. The name only works somewhere else

- **Compose service names** (`db`, `redis`) work only between containers on the
  same Compose network. From your own computer, use `localhost` and the
  published port. If both sides are containers, check that they share a network
  and that the other one is running: `docker compose ps`.
- **`host.docker.internal`** works in Docker Desktop. On Linux, add
  `extra_hosts: ['host.docker.internal:host-gateway']` to the service.
- **Kubernetes names** such as `api.default.svc.cluster.local` work only inside
  the cluster.
- **Company names** work only on the company network or its VPN.

The same code needs a different name in each place, so read it from
configuration.

### 4. Postman, Bruno and other API tools

- **`{{baseUrl}}` in the error:** no environment is selected, or the variable's
  name is spelled differently. Choose the environment and save the value.
- **It works by hand and fails in a monitor or scheduled run:** those run in
  Postman's cloud, which can't reach `localhost`, your VPN or a private name.
- **It works in the browser and fails in the tool:** your company may use a
  proxy that the browser knows about and the tool doesn't. Set the proxy in the
  tool.

### 5. DNS is broken on the machine

If every name fails, the machine can't reach a DNS server.

- **Your computer:** turn the VPN off and on, then clear the cache
  (`ipconfig /flushdns` on Windows; `sudo dscacheutil -flushcache`, then
  `sudo killall -HUP mDNSResponder` on macOS).
- **A container:** compare `docker run --rm alpine nslookup example.com` with
  the same lookup on the host. If only the container fails, set `dns` in
  Docker's `daemon.json` to a server your network allows.
- **npm:** check `npm config get registry` and `npm config get proxy`.

If `localhost` itself isn't found, the line `127.0.0.1 localhost` is missing
from `/etc/hosts`.

## ENOTFOUND or EAI_AGAIN?

| Code                                     | Meaning                                       | What to do                        |
| ---------------------------------------- | --------------------------------------------- | --------------------------------- |
| `ENOTFOUND`                              | The name has no address                       | Fix the name. A retry won't help  |
| `EAI_AGAIN`                              | The DNS server didn't give an answer in time  | Retry, then check network and DNS |
| [`ECONNREFUSED`](/articles/econnrefused) | The name works, but nothing listens there     | Start the service or fix the port |
| [`ETIMEDOUT`](/articles/etimedout)       | The name works, but the server doesn't answer | Check the firewall                |

Node.js documents one exception: a lookup can also fail with `ENOTFOUND` for
other reasons, such as a process that has run out of file descriptors. If a
name works most of the time and fails under load, look at those.

## The same error in other languages

| Client   | What it prints for a name that doesn't exist                                   |
| -------- | ------------------------------------------------------------------------------ |
| Python 3 | `[Errno 8] nodename nor servname provided, or not known` (macOS)               |
| Python 3 | `[Errno -2] Name or service not known` (Linux)                                 |
| Ruby 4   | `Failed to open TCP connection to … (getaddrinfo(3): nodename nor servname …)` |
| PHP 8    | `php_network_getaddresses: getaddrinfo for … failed`                           |
| `curl`   | `curl: (6) Could not resolve host`                                             |
| Bun 1.3  | `Unable to connect. Is the computer able to access the url?`                   |
| Chrome   | [ERR_NAME_NOT_RESOLVED](/articles/err-name-not-resolved)                       |

We ran all of them on a Mac except the Linux line. Bun prints the same sentence
for a [refused connection](/articles/econnrefused), so check the name first.

## Running the app on Gregale

- **Between your services:** `http://<name>.svc.gregale:10081` works for every
  service. In our test the Compose style worked too, with the short name and the
  port the service listens on, such as `http://api:8080`. A name with no service behind it resolves
  and is then refused, so check the spelling with `gregale app list`.
  [Private networking without a VPC](/articles/private-microservice-networking-no-vpc)
  has the details.
- **Before you deploy,** `gregale deploy` warns about variables that your code
  reads and the app doesn't have.
- **The database:** `gregale add postgres --app my-api` sets `DATABASE_URL` for
  you, and `gregale env push` uploads the variables from
  [a `.env` file](/articles/env-file).
- **After you fix a value,** run `gregale app restart my-api --fresh --wait`.
  Running copies keep the old value until they start again.

Names that exist only on your company network don't resolve there.

Sources, checked on December 24, 2026: Node.js
[`dns.lookup()`](https://nodejs.org/api/dns.html#dnslookuphostname-options-callback)
and [system errors](https://nodejs.org/api/errors.html#common-system-errors),
the [getaddrinfo manual page](https://man7.org/linux/man-pages/man3/getaddrinfo.3.html),
Docker's [Compose networking](https://docs.docker.com/compose/how-tos/networking/)
and [`host.docker.internal`](https://docs.docker.com/desktop/features/networking/networking-how-tos/),
Postman's [monitor FAQ](https://learning.postman.com/docs/monitoring-your-api/faqs-monitors/)
and GitHub on [secrets in workflows](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets).
We ran the names in the first table on a Mac and the deployed app on Gregale's
production servers. We didn't run Postman, Bruno or Docker for this page.
