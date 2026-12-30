**Gregale can make every browser do a small proof-of-work calculation
before it sees your pages, and refuse scripts that don't, with one edge
rule and no CAPTCHA.** A `challenge` rule serves a short "Checking your
browser" page from the gateway. The browser solves it in well under a
second and gets a signed pass cookie. A scraper that doesn't run the page
gets `403 challenge_required` and never reaches your app, so it never wakes
an app that has scaled to zero. API clients with a verified API key or JWT
skip the challenge. Challenge rules are on Hobby ($10 a month) and above.
This page shows the commands, a production run, and how Anubis, Cloudflare,
Vercel and Railway compare.

## Start in log mode

```sh
gregale edge rule create --app my-site --kind challenge --match-host @app \
  --match-path '/*' --match '{"field":"verified_bot","op":"missing"}' --mode log
```

In log mode nothing is challenged. Every request the rule would have
challenged shows up as a `logged` event, so you can see which paths and
clients it would catch:

```sh
gregale edge rule events --app my-site
```

The `verified_bot missing` condition keeps search engine crawlers out of the
rule. "Verified" means the gateway checked the crawler. A request that only
claims to be Googlebot in its User-Agent is still challenged.

## Enforce it

```sh
gregale edge rule update RULE_ID --app my-site --mode enforce
```

From then on, a request that matches the rule and has no valid pass gets
one of two answers:

- **A page load** gets the challenge page. Its script finds a SHA-256 hash
  with enough leading zero bits, sends the answer, and reloads the page with
  a pass cookie. Nothing comes from a third party, so it works the same on
  your own domains.
- **Anything else** (an API call, an image, `curl`, `python-requests`) gets
  `403` with the code `challenge_required`.

A request that carries a verified Gregale API key, consumer key or JWT is
never challenged, so your API clients keep working. One pass covers every
challenge rule on that host.

## Tune difficulty, pass length and attack mode

```sh
gregale edge rule update RULE_ID --app my-site --kind challenge \
  --challenge-difficulty 16 --challenge-max-difficulty 20 --challenge-pass-ttl 3600
```

- `--challenge-difficulty` sets the leading zero bits, from 10 to 22
  (default 16). Each step doubles the work. The docs put the default at a
  fraction of a second on a laptop and about a second on an older mid-range
  phone; at 22 that phone takes 15 to 20 seconds.
- `--challenge-pass-ttl` sets how long a pass lasts, from 300 seconds to 24
  hours (default one hour).
- `--challenge-max-difficulty` lets the difficulty rise on its own under
  attack. When the rule serves more than four times its usual rate of
  challenge pages, and more than 60 a minute on one gateway, the difficulty
  goes up 2 bits a minute until it reaches the cap. It falls back as the
  load eases. Visitors who already hold a pass aren't affected.

An update replaces the whole challenge action, so pass every setting you
want to keep, plus `--kind challenge`.

## See what it did

```sh
gregale edge rule summary --app my-site
gregale edge rule events --app my-site --outcome rejected
```

The summary counts pages served, solved challenges, refused non-browser
requests, visitors who passed on an earlier solve, and verified API
clients. Events record each `challenged`, `rejected`, `solved` and `failed`
request, with the client's address, country, User-Agent and path. A visitor
without JavaScript sees a request ID on the challenge page. Look it up with
`gregale edge rule events --app my-site --request-id ID` and exempt that
address with a condition on the rule.

## Verified on Gregale

**December 9, 2026.** A Node.js app serving an HTML page at `/` and JSON at
`/api/x`, on production, with CLI rc.398. The rule matched `/*` with the
`verified_bot missing` condition. The app was deleted afterwards.

| Test                                                       | Result                                                                                                                                         |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Before the rule                                            | `/` and `/api/x` return `200`                                                                                                                  |
| Log mode                                                   | Both still `200`; the requests appear as `logged` events                                                                                       |
| Enforce, `curl` page load with `Accept: text/html`         | `403` with the "Checking your browser" page (6 KB, difficulty 16, `Cache-Control: no-store`, `X-Robots-Tag: noindex`, `X-Frame-Options: DENY`) |
| Enforce, `curl /api/x`                                     | `403`, problem JSON with `"code":"challenge_required"`                                                                                         |
| User-Agent `python-requests/2.32`                          | `403`                                                                                                                                          |
| User-Agent claiming to be Googlebot, from a normal network | `403`, because the crawler isn't verified                                                                                                      |
| A Chromium browser on a MacBook Pro (M3 Pro)               | Challenged and solved in the same second, then the app's page with `200`                                                                       |
| `fetch('/api/x')` from that page                           | `200`, the pass cookie covers same-site calls                                                                                                  |
| `--challenge-difficulty 23`                                | Refused: `difficulty must be in 10..22 leading zero bits`                                                                                      |
| `gregale edge rule summary`                                | `2 pages served, 1 solved, 1 non-browser refused, 2 passed on an earlier solve`                                                                |

**December 30, 2026.** We let a different app fall asleep, then sent it 60
requests from a plain script. Every one came back `403`, and the app never
woke. Then we wrote a script with no browser at all, only an HTTP
client that solved the same calculation the page does. It got a pass and
reached the app every time, because the challenge raises the price of
automation rather than identifying it: solving took 15 to 500 milliseconds
at the default difficulty of 16, and 1.6 to 6.3 seconds at the maximum of 22. One thing helped without any extra work: a script built on Node's own
`fetch()` always sends a browser's `Sec-Fetch-Mode` header set to `cors`,
which alone gets it refused, before it even sees the page. A scraper built
to look like a page load, rather than a script calling an API, gets past
that and pays the solve cost instead.

Not tested: verified API key and JWT bypass, a verified search crawler, and
the automatic difficulty rise under attack. Those come from the
[security docs](/docs/security#browser-challenge).

## How other options compare

Checked December 9, 2026.

|                                | Gregale `challenge` rule                                                      | Anubis                                                                   | Cloudflare                                                             | Vercel                                                                        |
| ------------------------------ | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| What it is                     | A rule on the gateway in front of your app                                    | An open-source reverse proxy you run in front of your app (MIT)          | Managed Challenge action in WAF custom rules, or the Turnstile widget  | Attack Challenge Mode, or the challenge action in WAF custom rules            |
| Scope                          | Per host and path, with conditions                                            | Per bot policy rule                                                      | Per custom rule expression                                             | Attack Challenge Mode covers the whole site; custom rules can target paths    |
| How the browser proves itself  | SHA-256 proof of work, no third-party script                                  | SHA-256 proof of work, difficulty set per policy rule                    | Cloudflare's challenge platform; Turnstile needs a widget on your page | Vercel's challenge                                                            |
| Search crawlers                | Pass with the `verified_bot` condition                                        | Google, Bing, DuckDuckGo, Apple and others allowed by the default policy | Configure in your rule expression                                      | Known bots pass Attack Challenge Mode                                         |
| API clients                    | A verified API key, consumer key or JWT skips it                              | Write a policy rule for them                                             | Write an expression that skips them                                    | Attack Challenge Mode: standalone APIs and non-browser clients may be blocked |
| Cost                           | Hobby $10 a month and above; 3 rules per app on Hobby, 10 on Pro, 25 on Scale | Free, plus a server to run it on                                         | Custom rules on every plan (5 on Free); Turnstile free                 | Attack Challenge Mode free on all plans; custom rules on all plans            |
| Effect on a scaled-to-zero app | Challenged requests never wake it                                             | The proxy runs all the time                                              | Blocked at Cloudflare, before your origin                              | Blocked at Vercel's firewall                                                  |

Railway's WAF has Under Attack Mode: while it's on, every new visitor to
the service gets a browser check and non-browser traffic is turned away, so
it's built for incidents rather than always-on use. Render and Fly.io don't
have a built-in browser challenge; the usual answer there is Cloudflare or
Anubis in front of the app.

### Anubis in front of an app that sleeps

Anubis is a good choice for a server that is on anyway. In front of an app that
scales to zero it works against you, because every request reaches the proxy
first. Keep the proxy running and you pay for 730 hours a month while the app
sleeps. Let the proxy sleep too, and each burst of bots wakes it. A check on
the gateway answers before either one starts.

## Limits

- **It needs JavaScript and cookies.** A visitor with JavaScript off sees a
  message and a request ID instead of your page.
- **It raises the cost of scraping; it doesn't identify people.** A pass is
  tied to the browser's address range (IPv4 /24 or IPv6 /48) and
  User-Agent, but the gateway keeps no record of passes. Until it expires,
  a pass works for anyone in that range with the same User-Agent. Keep the
  pass short on paths under attack, and add a `throttle` rule keyed by
  client address for a range that keeps coming back.
- **Cross-site calls that rely on cookies fail.** The pass cookie isn't sent
  across sites, and the challenge page won't load in a frame on another
  site. Calls from other sites work when they carry a verified JWT or API
  key. Leave other cross-site paths out of the rule.
- **Not on Free.** Challenge rules start at Hobby. They also reach accounts
  one by one as they launch; until then, creating one returns
  `422 edge_feature_unavailable`.

For scrapers that run a real browser, pair the challenge with
[rate limits](/articles/edge-rules-rate-limiting-trace-testing) and
[country or IP blocks](/articles/block-countries-ip-ranges-edge). For attacks
in request content, add the
[OWASP WAF rule](/articles/add-owasp-waf-to-api-without-code). For what bot
traffic costs on platforms that bill per request, see
[stop bot traffic from running up your cloud bill](/articles/stop-bot-traffic-cloud-bill-shock).

## Sources

Gregale facts come from the production run above, `gregale edge rule` help
in CLI rc.398 and the [security docs](/docs/security#browser-challenge).
Other options, checked December 9, 2026:
[Anubis README](https://github.com/TecharoHQ/anubis),
[Anubis default bot policy](https://github.com/TecharoHQ/anubis/blob/main/data/botPolicies.yaml),
[Cloudflare WAF custom rules](https://developers.cloudflare.com/waf/custom-rules/),
[Cloudflare Turnstile plans](https://developers.cloudflare.com/turnstile/plans/),
[Vercel Attack Challenge Mode](https://vercel.com/docs/vercel-firewall/attack-mode),
[Vercel WAF custom rules](https://vercel.com/docs/vercel-firewall/vercel-waf/custom-rules),
[Railway WAF](https://docs.railway.com/networking/waf).
