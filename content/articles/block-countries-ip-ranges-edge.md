**Gregale can refuse requests from chosen countries or IP ranges at its
gateway, before they reach your app, with one command and no code.** A
`geo` rule denies or allows countries by ISO code and works on every plan,
Free included. For a set of countries or ranges you reuse across apps, a
rule list holds them in one place, and editing the list updates every rule
that uses it within seconds. A refused request is answered at the edge, so
a parked app never wakes for it. Edge rules and lists are in beta. This
page shows both, a production run from a blocked country, and what Vercel
and Cloudflare offer.

## Block a country

```sh
gregale edge rule create --app my-api --kind geo \
  --match-host @app --match-path '/**' \
  --geo-deny KP --geo-deny IR --name "block KP and IR"
```

A request from a denied country gets 403 with an RFC 7807 body and the code
`geo_denied`. `--geo-allow` does the opposite: only the listed countries get
through. Scope a rule to part of an app with `--match-path`, for example
`/admin/**`, and make it temporary with `--expires-in 2h` or `--expires-at`.

Countries come from the DB-IP country database that Gregale installs and
updates monthly, not from headers the client or a CDN sends, so a client
cannot claim another country. An address the database places in no country
passes a `deny`-only rule and is refused by an `allow` rule. If the database
cannot be read, a matched `geo` rule answers 503 rather than skip the
check.

## Keep the countries or ranges in a list

A list is a named set of countries, IP ranges, hosts, ASNs or strings that
many rules can share:

```sh
gregale edge rule-list create blocked-countries --kind country --item KP --item IR
gregale edge rule create --app my-api --kind ip \
  --match-host @app --match-path '/**' \
  --ip-deny 0.0.0.0/0 --ip-deny ::/0 \
  --match '{"field":"country","op":"in_list","list":"blocked-countries"}' \
  --name "block listed countries"
```

The rule denies every address, but only for requests whose country is in
the list, so it refuses exactly the listed countries with 403 `ip_denied`.
The same pattern works for IP ranges (`--kind ip` and `client_ip`) and for
networks (`--kind asn` and `asn`). To change who is blocked, edit the list,
not the rules:

```sh
gregale edge rule-list update blocked-countries --add RU
gregale edge rule-list update blocked-countries --remove IR
```

The update prints which rules use the list. A list cannot be deleted while
a rule uses it, and a rule that names a list your account does not have is
rejected.

## Verified on Gregale, December 8, 2026

The test sent requests from a connection in Turkey (`TR`) to a Node.js
function.

- **Country rule.** With a `geo` rule denying `TR`, the next request got
  403:

```json
{
  "title": "Country denied",
  "status": 403,
  "code": "geo_denied",
  "detail": "client country matches a deny entry on this edge rule"
}
```

- **List rule.** With the `geo` rule deleted and the `ip` rule above using
  a country list holding `TR` and `KP`, requests got 403 `ip_denied`
  ("the request matches edge rule …, which refuses it").
- **Editing the list.** `gregale edge rule-list update --remove TR` printed
  the rule that used the list. The first retry, 2 seconds later, got 200.
- **Clean-up.** The rule and the list were deleted afterwards.

## How other hosts block countries

Checked on each host's own pages on December 8, 2026:

| Host       | Country and IP blocking                                                                   | Plans                                                            |
| ---------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Gregale    | `geo` rules by country; `ip` rules by range; reusable lists of countries, ranges and ASNs | `geo` on every plan; `ip` rules and lists on Hobby and above     |
| Vercel     | WAF custom rules with conditions such as IP address, country and continent                | Custom rules and IP blocking are free on all plans               |
| Cloudflare | Custom rules in front of any origin                                                       | 5 rules on Free, 20 on Pro, 100 on Business, 1,000 on Enterprise |

Cloudflare works in front of any host, Gregale included, but only for
traffic that goes through Cloudflare's proxy. A Gregale rule runs at the
platform's own gateway, so it needs no other service in front.

## Limits

| Plan  | `geo` rules per app | `ip` rules | Lists per account | Items per list |
| ----- | ------------------: | ---------- | ----------------: | -------------: |
| Free  |                   1 | No         |                 0 |              0 |
| Hobby |                   5 | Yes        |                 5 |            100 |
| Pro   |                  25 | Yes        |                20 |          1,000 |
| Scale |                 100 | Yes        |               100 |         10,000 |

- An app has 5, 25, 100 or 500 rules in all, by plan.
- The client IP is the one the platform's proxy chain vouches for, not an
  `X-Forwarded-For` value the client sent.
- Responses to requests an `ip` or `geo` rule covers are sent with
  `CDN-Cache-Control: private`, so the CDN does not serve one client's
  allowed response to a refused client.
- A VPN or proxy in an allowed country gets through. Country blocking is a
  filter on network location, not on identity.

## Sources

Gregale facts come from the production run above, `gregale edge rule` and
`gregale edge rule-list` help in CLI rc.398 and the
[edge rules docs](/docs/edge-rules#geo). Other hosts, checked December 8,
2026:
[Vercel WAF rule configuration](https://vercel.com/docs/vercel-firewall/vercel-waf/rule-configuration),
[Vercel WAF usage and pricing](https://vercel.com/docs/vercel-firewall/vercel-waf/usage-and-pricing),
[Cloudflare custom rules](https://developers.cloudflare.com/waf/custom-rules/).
