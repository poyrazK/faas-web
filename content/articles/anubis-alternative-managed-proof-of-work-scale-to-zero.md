**Running a self-hosted [Anubis](https://github.com/TecharoHQ/anubis) proof-of-work proxy protects against scrapers without CAPTCHAs, but requires a container running 24/7—which defeats scale-to-zero on Fly.io autostop, Railway Serverless, or Cloud Run. On Gregale, the SHA-256 proof-of-work `challenge` and OWASP WAF rules execute directly inside the platform edge gateway, rejecting automated scrapers with `403 challenge_required` before your app microVM wakes.**

## Why self-hosted PoW proxies break idle billing

Tools like Anubis (`TecharoHQ/anubis`) act as an HTTP reverse proxy in front of your backend. When an unverified client hits your domain, the proxy serves a SHA-256 proof-of-work page in the browser. Because the proxy itself terminates every incoming request:

- Keeping Anubis inside a dedicated container means you pay for an always-on proxy container `730` hours/month even when your main app sleeps.
- Scaling Anubis to zero means every single scraper burst wakes the proxy container first, turning bot traffic into compute wake charges or cold-start stalls.

Moving the check to the gateway reverses the sequence: the edge evaluates the rule, serves the `6 KB` SHA-256 browser check (or rejects non-browser clients with `403`), and never sends a packet to your paused or parked microVM.

## Configure pre-wake PoW + OWASP WAF on Gregale

Create the rule in `log` mode first with `verified_bot missing` so verified search crawlers are left alone while you inspect matching traffic:

```sh
gregale edge rule create --app my-site --kind challenge --match-host @app \
  --match-path '/*' --match '{"field":"verified_bot","op":"missing"}' --mode log

gregale edge rule events --app my-site
```

Switch to enforcement and optionally raise difficulty automatically under spike conditions:

```sh
gregale edge rule update RULE_ID --app my-site --kind challenge --mode enforce \
  --challenge-difficulty 16 --challenge-max-difficulty 20 --challenge-pass-ttl 3600
```

- **Difficulty bounds:** `--challenge-difficulty` accepts `10` to `22` leading zero bits (default `16`). A `16`-bit SHA-256 puzzle solves in a fraction of a second on a modern laptop (`~1s` on older mid-range phones).
- **Automatic attack escalation:** If `--challenge-max-difficulty` is set, triggering more than `4x` your usual challenge rate and more than `60` challenges/minute on a gateway increases difficulty by `2` bits/minute up to your cap, then steps back down when load drops.
- **API keys & crawlers skip cleanly:** Requests presenting a verified Gregale API key, consumer key, or JWT bypass the challenge completely, and `verified_bot missing` exempts verified search engines (while rejecting spoofed `Googlebot` User-Agents).
- **Verified production behavior:** In Gregale's December 9, 2026 production verification (documented in [Block scrapers without a CAPTCHA](/articles/block-scrapers-without-captcha-proof-of-work)), `curl` and `python-requests` calls received `403 challenge_required` at the gateway without waking the app, while Chromium on an M3 Pro solved the puzzle in under a second and received a signed pass cookie covering same-origin `fetch()` calls.

Pair browser challenges with `--kind waf` (OWASP Core Rule Set) and rate-limiting (`--kind throttle`) to drop SQLi/XSS payloads and headless browser floods at the edge before your app boots.

## Architecture comparison: Anubis vs managed gateway rules

Checked December 9, 2026:

| Capability                         | Gregale `challenge` edge rule                                         | Self-hosted Anubis (`TecharoHQ/anubis`)                        | Cloudflare Managed Challenge / Turnstile             |
| ---------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------- |
| **Where the check runs**           | Built-in Gregale edge gateway                                         | Separate reverse-proxy container you operate                   | Cloudflare edge proxy in front of origin             |
| **Effect on scale-to-zero origin** | Origin microVM never wakes for blocked/challenged bots                | Proxy container stays awake 24/7 or wakes on every bot request | Origin does not wake for Cloudflare-blocked requests |
| **Proof-of-work mechanism**        | Zero-third-party SHA-256 challenge (`10..22` bits)                    | Zero-third-party SHA-256 challenge (`botPolicies.yaml`)        | Proprietary Cloudflare challenge / Turnstile widget  |
| **Authorized API bypass**          | Automatic for verified API keys, consumer keys & JWTs                 | Manual policy expressions                                      | Custom WAF rule expressions                          |
| **Minimum cost**                   | Included on Hobby (`$10`/mo: `3` rules/app), Pro (`10`), Scale (`25`) | Free OSS, plus compute cost of proxy instance                  | Free tier includes `5` custom rules / Turnstile free |

## Limits

- **Not available on Free:** Edge `challenge` and `waf` rules require **Hobby (`$10`/mo)** or above (`3` rules per app on Hobby, `10` on Pro, `25` on Scale). As rules roll out progressively per account, unenabled accounts return `422 edge_feature_unavailable`.
- **Requires browser JS and cookies:** Non-JS browsers receive a request ID to exempt manually; cross-site cookie calls will not carry the same-origin pass cookie unless authenticated with a verified JWT or API key.
- **Headless browser scrapers:** Real headless browsers can execute SHA-256 challenges, so pair `challenge` with per-IP `--kind throttle` rules (`300s`–`86400s` pass TTLs).

See [Edge security & WAF](/features/edge-security), [Block scrapers without a CAPTCHA](/articles/block-scrapers-without-captcha-proof-of-work), and [Edge rules docs](/docs/edge-rules).

## Sources

Gregale behavior comes from [Security docs](/docs/security#browser-challenge), [Edge rules](/docs/edge-rules), and the December 9, 2026 production test in [Block scrapers without a CAPTCHA](/articles/block-scrapers-without-captcha-proof-of-work). External comparison sources: [TecharoHQ/anubis](https://github.com/TecharoHQ/anubis) and [Cloudflare WAF custom rules](https://developers.cloudflare.com/waf/custom-rules/).
