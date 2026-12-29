**Every app on Gregale is locked out of private networks, spam ports and mining pools, from the
first deploy.** You don't set anything up. If a visitor tricks your app into opening an internal
address, or a bad package tries to reach out, the connection never leaves.

That trick has a name: server-side request forgery, or SSRF. An app that opens addresses for
people, such as a link preview, a webhook sender or an AI agent's fetch tool, is asked to open an
address inside the network instead.

We tried it on December 26, 2026, from inside a running app:

| The app tries to open                    | Result                   |
| ---------------------------------------- | ------------------------ |
| `api.github.com`, a normal website       | Connected in about 55 ms |
| `10.0.0.1`, private network              | Refused at once          |
| `172.16.0.1`, `192.168.1.1`, private too | Nothing, no answer       |
| `100.64.0.1`, a provider's inner network | Nothing, no answer       |
| `github.com` on port `22`                | Nothing, no answer       |
| A mail server on port `25`               | Nothing, no answer       |
| A chat server on port `6697`             | Nothing, no answer       |
| `1.1.1.1` as a bare number               | Nothing, no answer       |

The last row surprises people. An app may only connect to addresses that it looked up by name. A
fixed number that is hidden in a bad package gets nowhere, unless you allow it.

## See what was stopped, and why

```bash
gregale app network blocked my-app
```

```text
tcp 192.168.1.1:80  internal_address  attempts=1
  why: Private, carrier-grade NAT and other internal address ranges are blocked.
  fix: Use the destination's public address or hostname. A private network is reachable only
       through a private network attachment.

tcp 1.1.1.1:443  unresolved_address  attempts=1
  why: Apps may connect only to addresses they looked up through the platform resolver; this
       address was never resolved, or its lookup expired.
  fix: Connect by hostname instead of a hard-coded IP address, or allowlist the address. […]
  run: gregale app my-app egress-allowlist add 1.1.1.1/32
```

Each attempt was in the list within about a minute. An address that you don't know in this list
is a good reason to look at your packages.

## The famous metadata address

On many clouds, `http://169.254.169.254/latest/meta-data/` gives an app the keys of its server.
It's the first thing an attacker asks a link preview for. We asked our own link preview, and the
answer was `404`. On Gregale that address never leaves the app's own small machine. A service of
ours answers there, and it only knows facts about the app itself, such as its release. It has no
keys. `metadata.google.internal` doesn't exist at all.

## What you still have to check yourself

Your app can always reach **itself**. In our test, the link preview could open `127.0.0.1`, the
app's own address. If your app has an admin page that trusts local callers, a visitor could read
it that way. So keep a check in your code:

- Allow only `http` and `https`, and only the ports `80` and `443`.
- Look up the name, and refuse `127.0.0.0/8`, `::1` and `0.0.0.0`.
- Do the same check again after every redirect.

The platform stops the way into other networks. It can't know which of your own pages are secret.

## The full list

These stay closed for every app on every plan. Your own allowlist can't open them either:

| Kind               | Closed                                                                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Private IPv4       | `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `100.64.0.0/10`, `169.254.0.0/16`                                                               |
| IPv6               | `::1/128`, `fc00::/7`, `fe80::/10`, `ff00::/8`, and ranges that hide an IPv4 address: `64:ff9b::/96`, `64:ff9b:1::/48`, `2001::/32`, `2002::/16` |
| Remote control     | Ports `22`, `23`, `3389`, `5900`                                                                                                                 |
| Mail               | Ports `25`, `2525`. Ports `465` and `587` only to mail providers that you allow                                                                  |
| Other name servers | Ports `53`, `853`                                                                                                                                |
| Windows sharing    | Ports `135`, `137`, `138`, `139`, `445`                                                                                                          |
| Mining pools       | Ports `3333`, `4444`, `5555`, `7777`, `14433`, `14444`, `45700`                                                                                  |
| Chat networks      | Ports `6660` to `6669`, `6697`                                                                                                                   |

Gregale also checks where a container image comes from. An image address that leads to a local or
reserved range, such as `127.0.0.0/8` or `198.18.0.0/15`, is refused.

So this platform isn't for an app that has to use SFTP on port `22`, or that sends mail to port
`25` itself. Send mail through your mail provider's HTTPS API.

## Go further: name the only places your app may reach

The list above says where an app can't go. You can also turn it around, and allow only the few
servers that your app needs. Then a stolen key has nowhere to go. See
[restrict outbound traffic](/articles/restrict-outbound-traffic-egress-allowlist).

## How other platforms compare

| Platform              | Stopping an app from opening private addresses                                                |
| --------------------- | --------------------------------------------------------------------------------------------- |
| **Gregale**           | On for every app on every plan. An allowlist entry can't open it                              |
| **Google Cloud Run**  | You send all traffic through your own network and write firewall rules there                  |
| **Azure App Service** | You connect the app to a virtual network (Basic tier and up), and block with a security group |
| **Vercel**            | Egress Firewall, in private beta: a list of allowed domains or address ranges                 |
| **Fly.io**            | Network policies through the Machines API, written as ports and protocols                     |
| **Heroku**            | Port 25 is closed on Common Runtime. We found no filter by address in the docs                |
| **Render**            | Port 25 is closed for all services. We found no filter by address in the docs                 |
| **Railway**           | Mail ports are closed below the Pro plan. We found no filter by address in the docs           |

Checked on December 26, 2026:
[Cloud Run Direct VPC egress](https://docs.cloud.google.com/run/docs/configuring/vpc-direct-vpc),
[Azure virtual network integration](https://learn.microsoft.com/en-us/azure/app-service/overview-vnet-integration),
[Vercel Egress Firewall](https://vercel.com/docs/vercel-firewall/egress-firewall),
[Fly.io network policies](https://docs.fly.io/machines/guides-examples/network-policies),
[Heroku port 25](https://devcenter.heroku.com/changelog-items/2198),
[Render free services](https://render.com/docs/free),
[Railway outbound networking](https://docs.railway.com/networking/outbound-networking).

## What it costs

Nothing. It's part of every plan, Free included. See [pricing](/pricing).

## Related

- [Let an app reach only the servers you name](/articles/restrict-outbound-traffic-egress-allowlist)
- [Call other APIs without keeping their keys in your app](/articles/zero-secret-outbound-api-relay)
- [Why every app gets its own small machine](/articles/microvm-isolation)
- [Docs: blocked outbound destinations](/docs/egress-denylist), [security](/docs/security) and [networking](/docs/networking)
