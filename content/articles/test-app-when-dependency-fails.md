**To learn what your app does when another service fails, make that service
fail on purpose in a copy of your app, and look at what the customer gets.**
With `gregale test` (we make it) you describe the outage in a file: normal,
broken, repaired. We ran the same shop in two versions. When the stock service
was slow, the simple version kept a customer waiting for 20 seconds. The
careful one answered in 1.2 seconds. The tool is in beta on every plan.

| The stock service… | Simple version                   | Careful version                    |
| ------------------ | -------------------------------- | ---------------------------------- |
| works              | `201`, order saved               | `201`, order saved                 |
| answers `503`      | `500 internal`                   | `503 stock_unknown`, nothing saved |
| takes 20 seconds   | `201` after 20.2 s               | `503 stock_unknown` after 1.2 s    |
| works again        | Not reached: the test had failed | `201`, order saved                 |

## Describe the outage

This is the scenario for a service that answers with errors. Each step has its
own requests and checks:

```yaml
version: 1
scenarios:
  inventory-down:
    project: shop
    source: ./app
    postgres: true
    timeout: 10m
    secrets:
      INVENTORY_URL: ${service.inventory.url}
    services:
      inventory:
        source: ./inventory
    steps:
      - name: normal
        requests:
          - name: place-order
            method: POST
            path: /orders
            json: { sku: mug, qty: 1 }
            expect: { status: 201 }
      - name: inventory-down
        chaos:
          duration: 2m
          rules:
            - { to: inventory, kind: http_status, status_code: 503, percent: 100, min_matches: 1 }
        checks:
          - name: order-is-refused
            method: POST
            path: /orders
            json: { sku: mug, qty: 1 }
            expect: { status: 503, json: { '/error': stock_unknown } }
          - name: nothing-was-saved
            method: GET
            path: /orders/count
            expect: { status: 200, json: { '/count': 1 } }
      - name: inventory-back
        clear_chaos: true
      - name: recovery
        checks:
          - name: orders-work-again
            method: POST
            path: /orders
            json: { sku: mug, qty: 1 }
            expect: { status: 201 }
```

```sh
gregale test --scenario inventory-down --profile warm --report outage.json
```

For the slow case, change one line to
`{to: inventory, kind: latency, latency: 20s, percent: 100, min_matches: 1}`.

`min_matches: 1` matters more than it looks. The test fails if the fault never
touched a call. Without it, a typo in the service name would give you a green
test that proved nothing.

## What the careful version does

The difference is a handful of lines around one call:

```js
async function stock(sku) {
  const res = await fetch(`${process.env.INVENTORY_URL}/stock/${sku}`, {
    signal: AbortSignal.timeout(1000),
  });
  if (!res.ok) throw new Error(`inventory answered ${res.status}`);
  const { available } = await res.json();
  if (!Number.isInteger(available)) throw new Error('inventory sent no number');
  return available;
}
```

1. **A time limit.** `fetch` in Node.js waits for minutes by default. One second
   is plenty for a stock check.
2. **A check of the status.** `fetch` doesn't throw on a `503`.
3. **A check of the answer.** This one is easy to miss. If the number is
   missing, `undefined < 1` is `false` in JavaScript, so
   `if (available < qty)` doesn't refuse the order. An empty answer would have
   sold something nobody has.
4. **An honest reply.** The app returns `503` with `Retry-After: 5`, so the
   caller knows it can try again. A `500` says only that something broke.

Decide per call whether you can go on without the answer. An order needs the
stock. A product page can hide its recommendations and still load.

## Check three things, not one

- **What the customer gets.** A clear answer, soon.
- **What was saved.** No order without stock, no payment without an order. That
  is why the scenario counts orders during the outage.
- **What happens afterward.** Some apps stay broken after the other service is
  back, because of a dead connection or a full queue. The last step looks for
  that.

## Other failures you can cause

| Fault                                  | What it finds                     |
| -------------------------------------- | --------------------------------- |
| `429` or `503` with `Retry-After`      | Retries that come too fast        |
| Broken or cut-off JSON with a `200`    | Code that trusts every `200`      |
| The call works, but its answer is lost | Double charges when you try again |
| The service's name doesn't resolve     | An app that crashes at startup    |

Start with slow and `503`. They are the two that happen most.

## What we tested

We ran these in production on December 22, 2026: two versions of a small Node.js
24 shop, a stock service and an empty Postgres for each run. A run took between
one and a half and four minutes, mostly for the build. The faults exist only
inside the test copies.

We had expected the simple version to accept an order without stock. It didn't,
because the injected `503` had no JSON in it and the parser failed first. The
hole in point 3 is real, but this test didn't show it.

Four runs stopped with a Gregale platform error before the app was deployed: the
first try of both `503` tests, and two tries of the slow test with the careful
version. We ran them again.

We didn't test faults on calls to services outside Gregale. Those need a small
relay in between.

## How the options compare

| Option                        | What it can break                   | Good to know                                        |
| ----------------------------- | ----------------------------------- | --------------------------------------------------- |
| `gregale test`                | Calls between your services         | Beta; deploys a copy, so minutes per run            |
| A fake service in a unit test | Whatever you write                  | Seconds; the best place to start                    |
| Toxiproxy                     | Any TCP connection                  | Open source; runs anywhere; you build the scenario  |
| AWS Fault Injection Service   | AWS servers, networks and databases | For systems already on AWS; can run on live systems |

Checked on December 22, 2026.

**Choose Toxiproxy when** your app doesn't run on Gregale, or you want to break
a database connection in a local test.

## Check it yourself

1. List the services your main request calls. Pick the one you trust most.
2. Write the three steps: normal, broken, repaired.
3. Run it with a `503`, then with a 20-second delay.
4. Fix what you find, and keep the test.

## Sources

Gregale facts come from the run above and
[Inject dependency faults into a scenario](/docs/scenario-tests-dependency-faults).
Others, checked December 22, 2026:
[Toxiproxy](https://github.com/Shopify/toxiproxy),
[AWS Fault Injection Service](https://docs.aws.amazon.com/fis/latest/userguide/what-is.html).

## Related

- [Scenario tests on Gregale: what they can break](/features/scenario-tests)
- [Set a time limit for each route](/articles/504-gateway-timeout#give-each-route-its-own-limit)
- [What a 503 answer means](/articles/503-service-unavailable)
- [What a 504 answer means](/articles/504-gateway-timeout)
- [Six bugs we found by following our own guides](/articles/bugs-we-found-writing-our-own-guides)
- [Retry between services without charging twice](/articles/timeouts-retries-between-services-without-charging-twice)
