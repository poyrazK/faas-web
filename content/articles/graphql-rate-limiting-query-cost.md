**Rate-limit a GraphQL API by query cost, not by request count. Estimate
each operation's cost before it runs, by multiplying list sizes down the
selection, then reject operations over a per-operation maximum and spend
the rest from a per-tenant budget of points per second. In our test a 10
requests-per-second limit let every heavy report through, 884,160 database
reads in 10 seconds. A cost limit stopped them with HTTP 429, and the
tenant sending small queries never noticed.**

```js
// cost = sum over fields of (multiplier of the parent list); lists multiply by `first`
function cost(selections, multiplier = 1) {
  let total = 0;
  for (const field of selections) {
    if (!field.selectionSet) continue; // scalars are free
    total += multiplier; // one read per parent
    const first = argValue(field, 'first') ?? defaultPageSize(field);
    const childMultiplier = isList(field) ? multiplier * first : multiplier;
    total += cost(field.selectionSet.selections, childMultiplier);
  }
  return total;
}
// onExecute: reject cost > 5,000; take `cost` tokens from the tenant's
// bucket (2,000 points/s, burst 2,000); empty bucket -> 429 with Retry-After
```

## What we saw

graphql-yoga 6.2.0 with graphql 17.1.0 on Node 26.5, on 20 December 2026.
Every object or list field cost one simulated database read per parent
object, like resolvers without a data loader. Two tenants sent traffic for
10 seconds: acme 8 requests a second of `{ product(id: "42") { name price
} }`, cost 1, and globex 8 a second of a report.

The heavy report was `customers(first: 50) { orders(first: 20) {
items(first: 10) { product { name } } } }`. Our estimate said 11,051, and
the server counted exactly 11,051 reads per query.

| Limit                         | globex reports          | acme p95 | Database reads |
| ----------------------------- | ----------------------- | -------- | -------------- |
| None                          | 80 run                  | 8.8 ms   | 884,160        |
| 10 requests/s per tenant      | 80 run (all under 10/s) | 14.7 ms  | 884,160        |
| Cost: 5,000 max per operation | 80 rejected, HTTP 429   | 10.5 ms  | 80             |

The request limit didn't fire at all: 8 requests a second is under 10, and
each of them was worth 11,051 reads. The cost limit rejected each report
before it ran:

```text
Query cost 11051 exceeds the limit of 5000
```

A mid-sized report, `customers(first: 20) { orders(first: 10) {
items(first: 2) { product { name } } } }`, cost 621. Under the request
limit all 80 ran. Under the cost budget, 35 ran and 45 got 429 "Cost
budget exhausted": 21,815 reads, which is the 2,000-point burst plus 2,000
points a second for 10 seconds. acme's 80 small queries all ran.

The rejection was a GraphQL error with `extensions.code: RATE_LIMITED`,
the cost, and `http: { status: 429, headers: { "retry-after": ... } }`,
which Yoga turned into the HTTP status, so clients and proxies see an
ordinary 429.

## Why request limits miss GraphQL abuse

### 1. One request can be any size

A GraphQL request is a program. Two requests a second can be 2 reads or
22,000, and a request limit can't tell them apart.

### 2. Nested lists multiply

Cost grows with the product of the page sizes. Make `first` required, or
give lists a default and a maximum in the schema, so the estimate has
numbers to work with.

### 3. Depth limits aren't cost limits

The heavy and mid-sized reports have the same shape and differ only in
`first`. Any depth limit loose enough for the report that costs 621 also
allows the one that costs 11,051.

## Libraries checked

Checked 20 December 2026, against npm and each project's README:

| Package                                                                                                      | Version | Does                                |
| ------------------------------------------------------------------------------------------------------------ | ------- | ----------------------------------- |
| [@escape.tech/graphql-armor-cost-limit](https://www.npmjs.com/package/@escape.tech/graphql-armor-cost-limit) | 2.4.4   | Rejects operations over a max cost  |
| [@escape.tech/graphql-armor-max-depth](https://www.npmjs.com/package/@escape.tech/graphql-armor-max-depth)   | 2.4.3   | Rejects operations over a max depth |
| [graphql-query-complexity](https://www.npmjs.com/package/graphql-query-complexity)                           | 2.0.0   | Computes cost with field estimators |

These cap the cost or depth of one operation. The per-tenant budget over
time, points per second, was a small token bucket keyed by tenant in our
own plugin.

## On Gregale

Gregale's [edge rate limits](/docs/edge-rate-limits) count requests, on
every plan. Requests over the limit get 429 at the edge and never wake
your app, and `--throttle-key-by jwt_claim` or `api_key` gives each tenant
its own bucket. The edge can't see what a GraphQL operation costs, so use
it as the outer limit (a ceiling on requests per tenant that protects the
app from floods) and keep the cost budget inside the app, as above.

Related: [per-tenant API rate limiting](/articles/per-tenant-api-rate-limiting-without-redis), [429 Too Many Requests](/articles/429-too-many-requests), [rate limiting an API per IP](/articles/rate-limit-api-per-ip-without-code), [edge rules for rate limiting](/articles/edge-rules-rate-limiting-trace-testing) and [gRPC vs REST between services](/articles/grpc-vs-rest-internal-services).

Sources: the npm packages linked above and the [graphql-yoga
docs](https://the-guild.dev/graphql/yoga-server/docs), checked 20 December 2026. Results reproduced locally with graphql-yoga 6.2.0, graphql 17.1.0
and Node 26.5.
