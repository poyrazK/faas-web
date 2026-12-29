**Ship a breaking change as a new version next to the old one, never in its
place. Mark the old version with `Deprecation` and `Sunset` headers, count
which API keys still call it, and retire it only when that count reaches
zero or the sunset date passes. In our test, changing the response in place
broke both old clients on all 60 of their calls. URL versioning and header
versioning each kept all 90 calls working. A brownout that refused 1 in 10
old-version requests with `410` showed each old client 3 failures in 30
calls before the real cutoff.**

The headers on every old-version response:

```http
Deprecation: @1796083200
Sunset: Wed, 30 Jun 2027 00:00:00 GMT
Link: <https://api.example.com/docs/migrate-v2>; rel="deprecation", <https://api.example.com/docs/sunset>; rel="sunset"
```

`Deprecation` is a Unix timestamp, here 1 December 2026, the day the old
version was deprecated. `Sunset` is when it stops answering.

## What we saw

Our test API returned one order. Version 1 had `total_cents` and
`customer_name`. Version 2 replaced them with `amount` and a `customer`
object. Two old clients, a mobile app and a partner integration, were
written against version 1, and one web app against version 2. Each client
made 30 calls per setup, on 20 December 2026:

| Setup                                          | Old clients (60 calls)                           | New client (30 calls) | Old-version calls in the server log |
| ---------------------------------------------- | ------------------------------------------------ | --------------------- | ----------------------------------- |
| Response changed in place                      | 0 succeeded: `TypeError` reading `customer_name` | 30 succeeded          | 0: nothing to count                 |
| URL versions, `/v1/` and `/v2/`                | 60 succeeded, deprecation headers present        | 30 succeeded          | 60, split by API key                |
| Header version, `API-Version: 2026-12-01`      | 60 succeeded, deprecation headers present        | 30 succeeded          | 60, split by API key                |
| URL versions with a 1-in-10 brownout of `/v1/` | 54 succeeded, 6 got `410`                        | 30 succeeded          | 60, split by API key                |

The in-place change returned `200` every time. Nothing on the server failed;
the old clients crashed while reading the response. That's why this kind of
break shows up in app-store reviews and partner tickets, not in your error
rate.

We then compared the OpenAPI files for each change with `gregale api spec
diff`, which exits `2` when it finds a breaking change:

| Change                                            | Result                                                       | Exit |
| ------------------------------------------------- | ------------------------------------------------------------ | ---- |
| v1 response replaced by v2 on the same path       | 4 `BREAKING` rows: 2 fields removed, 2 required fields added | 2    |
| `/v2/orders/{id}` added next to `/v1/orders/{id}` | No rows                                                      | 0    |
| Both versions on one path as `oneOf`              | 3 `BREAKING` rows and 1 `UNKNOWN` union change               | 2    |
| `/v1/orders/{id}` removed after migration         | 1 `BREAKING` row: path removed                               | 2    |

## Why it works this way

### Old clients can't upgrade on your schedule

A web app ships when you deploy. A mobile release waits for store review and
then for users to update, and a partner integration changes when the partner
plans it. Until each of them moves, the old response shape is a contract you
still have to serve.

### URL and header versions fail differently

Both kept every client working in our test. The difference is in operations:

- **URL versions** show up in access logs, dashboards and route metrics
  without extra work, and caches treat `/v1/` and `/v2/` as different
  resources.
- **Header versions** keep one URL, so a cache in front must vary on the
  header (`Vary: API-Version`) or it can serve a v2 body to a v1 client. A
  request without the header needs a default version, which is usually the
  version the API key was created on.
- **Contract tools** handle URL versions cleanly: adding `/v2/` diffed as
  safe. Describing two shapes on one path took a `oneOf`, which the diff
  couldn't prove safe. With header versioning, keep one OpenAPI file per
  version and compare each against its own previous release.

### You can't retire what you can't count

The in-place row had nothing to count: every call looked like a v2 call.
With versions, the server log showed exactly which API keys still called v1.
That list is your retirement checklist. Send the owners the migration link,
and retire the version only when the list is empty or the sunset date
passes.

### Brownouts find clients that ignore headers

Most clients never read `Deprecation` or `Sunset`. A scheduled brownout,
refusing a share of old-version requests with `410` and a problem body that
links to the migration guide, turns a header nobody reads into an error
someone gets paged for. Start small, announce the window in your changelog,
and stop the brownout as soon as you have the contact you needed.

## How public APIs handle it

Checked 20 December 2026, against each provider's versioning docs:

| API                                                                            | Where the version goes                     | Default when omitted                                    | Support window                                                        |
| ------------------------------------------------------------------------------ | ------------------------------------------ | ------------------------------------------------------- | --------------------------------------------------------------------- |
| [GitHub REST](https://docs.github.com/en/rest/about-the-rest-api/api-versions) | `X-GitHub-Api-Version` header, date-named  | `2022-11-28`                                            | Previous version kept at least 24 months after a new one              |
| [Stripe](https://docs.stripe.com/api/versioning)                               | `Stripe-Version` header, date-named        | The account's default version                           | Monthly releases without breaking changes; breaking ones twice a year |
| [Shopify](https://shopify.dev/docs/api/usage/versioning)                       | Request URL, quarterly date-named versions | A retired version is served by the oldest supported one | Each stable version at least 12 months, 9 months of overlap           |

All three name versions by date, so a client can tell how old its version
is, and each answers a request without a current version in a documented
way instead of failing silently.

## Retire a version step by step

1. Ship v2 next to v1 and confirm the contract diff shows no breaking rows.
2. Add `Deprecation`, `Sunset` and `Link` headers to v1 responses and post
   the dates in the changelog.
3. Log the version and API key on every request. Each week, list the keys
   still on v1 and contact their owners.
4. A few weeks before the sunset date, run short brownouts and watch the
   list shrink.
5. When the list is empty, remove v1. The contract diff will show a breaking
   row for the removed path, which is expected at this step, and nowhere
   else.

To verify, call v1 after the removal and expect `410` or `404`, and check
the log for v1 calls in the following days.

## On Gregale

On Gregale (we run it), `gregale api spec diff` runs locally on two OpenAPI
files and exits `2` on a breaking change, as in the table above. The
[OpenAPI deploy gate](/articles/openapi-breaking-change-deploy-gate), in
preview, uses the same comparison before a release takes traffic. It can
also probe up to ten static `GET` routes marked `x-gregale-hosting-check:
true` on the new version first; marking one route per live version, such as
`/v1/health` and `/v2/health`, catches a deploy that drops an old version by
accident. Ship v2 behind a [canary](/articles/canary-deploys) if the change
also touches shared code.

Related: [block a breaking schema change before
merge](/articles/block-breaking-schema-change-before-merge), [roll back from
GitHub Actions after a failed smoke
test](/articles/github-actions-rollback-after-failed-smoke-test) and [canary,
blue-green or rolling](/articles/canary-deploys#canary-blue-green-or-rolling).

Sources: measurements on one machine with Node 26.5 and the `gregale` CLI,
20 December 2026; [RFC 9745](https://www.rfc-editor.org/rfc/rfc9745.html)
for `Deprecation` and [RFC 8594](https://www.rfc-editor.org/rfc/rfc8594.html)
for `Sunset`.
