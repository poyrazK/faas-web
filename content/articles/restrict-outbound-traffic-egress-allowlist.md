**An egress allowlist lets an app connect only to the address ranges you
list, so a compromised dependency cannot send your data anywhere else.** On
Gregale, `gregale app egress-allowlist add` takes CIDR ranges per app, and
every other destination is refused, hostnames included. It is in beta on
Hobby and above, with 8, 16 or 64 entries by plan. This page shows the
setup, a production run with GitHub's API as the only allowed destination,
how to find what was blocked, and what Vercel, Render and Fly.io offer.

## What an app can reach without an allowlist

By default a Gregale app can open TCP connections to public hosts on ports
80 and 443, by hostname. Gregale's resolver allows the addresses each lookup
returns, so a connection to an IP address the app never looked up is
refused. Private ranges, cloud metadata addresses and port 25 are refused
on every plan; [SSRF protection with egress denylists](/articles/ssrf-protection-egress-denylist-paas)
covers that baseline.

An allowlist changes both rules:

- Only the listed ranges are reachable. Every other destination is
  refused, even one the app looked up by name.
- Listed ranges are reachable without a lookup and on any TCP port, apart
  from the ports closed on every plan (25, remote administration such as 22
  and 3389, SMB, IRC and common mining ports).

## Pin an app to the services it calls

```sh
gregale app egress-allowlist add my-api 140.82.112.0/20
gregale app egress-allowlist add my-api 192.30.252.0/22
gregale app egress-allowlist show my-api
```

Entries are CIDR ranges, not hostnames, so list every range each service
publishes. Many publish theirs: GitHub at `api.github.com/meta`, for
example. A service behind a CDN with changing addresses is hard to pin this
way; call it through a proxy you control, or leave that app without an
allowlist.

`gregale app egress-allowlist remove` drops one entry and `clear` removes
the allowlist, which returns the app to the default rules.

## Verified on Gregale, December 8, 2026

The test app was a Node.js function with one route that fetches a fixed
target: `api.github.com`, `example.com` or `httpbin.org`. The allowlist held
GitHub's two API ranges above.

- **Applied without a deploy.** The CLI printed that running instances
  apply it within seconds, and the next request used it.
- **Allowed.** The request to `api.github.com` returned 200.
- **Refused.** The requests to `example.com` and `httpbin.org` failed in the
  app with `ETIMEDOUT`: the connection timed out rather than being
  rejected, so give outbound calls a short connect timeout.
- **What was blocked.** About 20 seconds later, `network blocked` listed
  each address the app had tried, with the reason and the command that
  would allow it:

```text
$ gregale app my-api network blocked
tcp 104.20.23.154:443  outside_allowlist  attempts=1  last=2026-12-08T09:37:55Z
  why: The app has an egress allowlist and this address is not in it.
  fix: Add the destination to the allowlist; allowlisted addresses are reachable on any open TCP port.
  run: gregale app my-api egress-allowlist add 104.20.23.154/32
```

Add a range only after checking that the address belongs to a service you
meant to call: the list shows what the app tried, which is exactly what you
want to see when a dependency starts calling somewhere new.

## Find what an app needs before you turn it on

Run the app with no allowlist and look at where it connects, then add those
ranges before you switch the allowlist on. Once it is on, `network blocked`
shows anything you missed (`--since 7d` for the last week), and
`network doctor` warns when anything was blocked in the last 24 hours. The
API is `GET /v1/apps/{slug}/egress/blocked`.

Gregale records the destination of a blocked attempt, not the rule that
refused it, so the reason is worked out from the destination and the app's
current settings. Repeats from one instance within 10 minutes count once.

## How other hosts control outbound traffic

Checked on each host's own pages on December 8, 2026:

| Host    | Restrict where an app connects?                                                                               |
| ------- | ------------------------------------------------------------------------------------------------------------- |
| Gregale | Yes: a per-app CIDR allowlist on Hobby and above, plus a denylist on every plan                               |
| Vercel  | Egress Firewall, in private beta with a waitlist; it covers Vercel Functions and sandboxes, builds come later |
| Render  | Not on its outbound page, which covers shared regional ranges and dedicated outbound IPs                      |
| Fly.io  | Not on its egress page, which covers static egress IPs per app and region                                     |

Render's and Fly.io's outbound pages are about which addresses your app
connects from, so third parties can allowlist you; for that on Gregale,
see [static egress IP on scale-to-zero](/articles/static-egress-ip-scale-to-zero).
Neither page offers a way to limit where your app connects to.

## Limits

| Plan  | Allowlist entries per app |
| ----- | ------------------------: |
| Free  |                         — |
| Hobby |                         8 |
| Pro   |                        16 |
| Scale |                        64 |

- Entries are CIDR ranges, one per `add`. Hostnames are not accepted.
- Private ranges (`10.0.0.0/8`, `100.64.0.0/10`, `172.16.0.0/12`,
  `192.168.0.0/16`) and link-local and metadata addresses
  (`169.254.0.0/16`) stay refused even when listed.
- DNS always goes to Gregale's resolver, so DNS over HTTPS or TLS does not
  work, with or without an allowlist.
- Only TCP leaves an app, apart from DNS.
- Without an allowlist, Pro and Scale apps can open up to 8 and 32 more
  ports than 80 and 443 with `gregale app egress-ports add`.

## Sources

Gregale facts come from the production run above, `gregale app
egress-allowlist` help in CLI rc.398 and the
[networking docs](/docs/networking#outbound-connections). Other hosts,
checked December 8, 2026:
[Vercel Egress Firewall](https://vercel.com/docs/vercel-firewall/egress-firewall),
[Render outbound IP addresses](https://render.com/docs/outbound-ip-addresses),
[Fly.io egress IP addresses](https://fly.io/docs/networking/egress-ips/).
