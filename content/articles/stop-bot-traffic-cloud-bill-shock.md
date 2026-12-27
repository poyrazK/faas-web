**On Gregale, bots that you refuse never start your app, and they cost you nothing.** A scanner
that looks for passwords, a scraper or a fake search engine gets its answer in front of the app.
If your app is asleep, it stays asleep. Your real visitors keep getting in.

We tried it on December 26, 2026. Our test shop was asleep. In 52 seconds we sent it 330
requests, most of them hostile:

| What we sent                                                           | How many | Answer                     | Reached the app |
| ---------------------------------------------------------------------- | -------: | -------------------------- | --------------: |
| Scanner paths: `/.env`, `/wp-login.php`, `/.git/config` and seven more |      120 | `403`                      |               0 |
| Attacks: SQL injection, a script in the address, `../../etc/passwd`    |       60 | `403`                      |               0 |
| Crawlers, one of them pretending to be Googlebot                       |       60 | `403`                      |               0 |
| Visits to a protected report, without a sign-in token                  |       30 | `401`                      |               0 |
| Normal visits to the price page                                        |       60 | `200`, from the saved copy |               0 |

The shop slept through all of it. The app counts its own requests, and its counter went up by
exactly one: our own visit afterwards.

## Set it up

Two ready-made recipes, a firewall, a rate limit and a saved copy of the price page:

```bash
gregale edge rule recipe apply block-scanner-paths --app my-shop
gregale edge rule recipe apply block-unverified-bots --app my-shop

gregale edge rule create --app my-shop --kind waf --waf-mode block \
  --match-host @app --match-path '/**'

gregale edge rule create --app my-shop --kind throttle --match-host @app --match-path '/**' \
  --throttle-key-by ip --throttle-requests-per-second 5 --throttle-burst 20

gregale edge cache GET /prices for 5m --app my-shop
```

The recipes start in log mode: they count what they would refuse, and refuse nothing. Look at
the counts for a day, then switch them on:

```bash
gregale edge rule stats --app my-shop
gregale edge rule update RULE_ID --mode enforce
```

You don't deploy anything. A rule works about a second after you create it.

## When one visitor asks too often

A bot can also look like a normal browser. Then the number of requests gives it away. We sent
150 requests from one address in 3 seconds, with the rate limit from above:

| Answer                             | Requests |
| ---------------------------------- | -------: |
| `200`                              |       33 |
| `429 Too Many Requests`, try later |      117 |

Three seconds later, the same address got a normal answer again. More about this in
[limit requests per visitor](/articles/rate-limit-api-per-ip-without-code).

## Things to know

- **Real search engines get in.** The bot recipe checks where a request comes from. Our
  Googlebot came from a laptop, so it was refused.
- **AI crawlers can be refused too.** Our GPTBot and ClaudeBot requests got `403`. If you want
  AI crawlers on your site, watch the recipe in log mode first, or
  [choose crawler by crawler](/docs/security).
- **Plain scripts aren't in the bot recipe.** `python-requests` got through at first. One more
  rule stopped it, and `curl` with it. Leave this rule out if customers call your API with
  scripts:

  ```bash
  gregale edge rule create --app my-shop --kind ip --match-host @app --match-path '/**' \
    --match '{"field":"ua_family","op":"eq","value":"tool"}' \
    --ip-deny 0.0.0.0/0 --ip-deny ::/0
  ```

- **A saved copy is for pages that everybody sees.** Requests with a cookie or an
  `Authorization` header go to the app.

## The last safety net

Every paid plan starts with a hard spend cap, so a mistake can't become an open bill. With the
first setting, the most you can pay in a month before tax is $20 on Hobby, $80 on Pro and $249
on Scale. You can change it:

```bash
gregale billing spend-cap          # show it
gregale billing spend-cap 2500     # at most $25.00 on top of the plan
```

When a cap is reached, new requests can't start your apps. That is why the rules above come
first: the bots don't use up the money that your visitors need. See
[hard spend caps](/articles/hard-cloud-spend-caps).

## How other platforms compare

| Platform    | Bots that you refuse                                                                                                                                                    | When the money limit is reached                                                            |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| **Gregale** | Cost nothing and don't wake the app                                                                                                                                     | A hard cap, on by default. New requests can't start your apps                              |
| **Vercel**  | Requests that the firewall refuses don't count as usage. Bot Protection is on all plans. The OWASP rules need Enterprise, or a Priority project for $200 a month on Pro | Can pause production. The checks aren't continuous, so it can happen several minutes later |
| **Railway** | Protects against attacks on the network layer. For the rest, its docs point to a separate firewall                                                                      | A hard limit takes all workloads offline                                                   |

Render protects every service against DDoS attacks through Cloudflare. On Google Cloud, a budget
with a spend cap pauses the services until you lift it, and after that they can take up to one
hour to work normally again.

Checked on December 26, 2026:
[Vercel firewall usage](https://vercel.com/docs/manage-cdn-usage),
[Vercel managed rules](https://vercel.com/docs/vercel-firewall/vercel-waf/managed-rulesets),
[Vercel WAF prices](https://vercel.com/docs/vercel-firewall/vercel-waf/usage-and-pricing),
[Vercel Spend Management](https://vercel.com/docs/spend-management),
[Railway networking limits](https://docs.railway.com/networking/public-networking/specs-and-limits),
[Railway cost control](https://docs.railway.com/pricing/cost-control),
[Render DDoS protection](https://render.com/docs/ddos-protection),
[Google Cloud budgets](https://docs.cloud.google.com/billing/docs/how-to/budgets).

## What it costs

There is no price per rule and no price per refused request. Edge rules are in beta. Rate limits
work on every plan. The bot recipes and saved copies need Hobby ($10 a month), and the firewall
needs Pro ($30). See [pricing](/pricing).

## Try it on a sample

[gregale-dev/edge-waf-rate-limit-starter](https://github.com/gregale-dev/edge-waf-rate-limit-starter)
is a small API that comes with the rules and with requests to replay.

## Related

- [Add a firewall to an API without code](/articles/add-owasp-waf-to-api-without-code)
- [Answer from a saved copy while the app sleeps](/articles/cache-api-responses-while-app-sleeps)
- [Check sign-in tokens before a request reaches your app](/articles/validate-jwt-at-the-edge)
- [Docs: security](/docs/security), [edge rules](/docs/edge-rules) and [cost controls](/docs/cost-controls)
