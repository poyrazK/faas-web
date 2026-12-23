**Tests that run against a real, deployed copy of your app find mistakes that
unit tests can't: a missing variable, a migration that fails, a service name
that doesn't resolve.** With `gregale test` (we make it) one command deploys
the app and its helper services, gives it an empty PostgreSQL database, sends
requests, checks the answers and deletes everything. Our run took just under
five minutes and left nothing behind. It is in beta on every plan; a test with
a database needs Hobby or above.

| Step                                      | Time in our run |
| ----------------------------------------- | --------------- |
| Create two apps and an empty database     | 43 s            |
| Build and deploy both, run the migration  | 4 min 1 s       |
| Get the app ready                         | 5 s             |
| Send three requests and check the answers | 2 s             |
| Delete the apps and the database          | 3 s             |

Most of the time is the build. The copy is built from your source the same way
production is, and that is the point.

## Describe the test

Our example is a small shop. The order service asks an inventory service for
stock and saves the order in Postgres. Save this as `gregale-test.yaml`:

```yaml
version: 1
scenarios:
  order:
    project: shop
    source: ./app
    postgres: true
    timeout: 10m
    secrets:
      INVENTORY_URL: ${service.inventory.url}
    services:
      inventory:
        source: ./inventory
    requests:
      - name: place-order
        method: POST
        path: /orders
        json: { sku: mug, qty: 2 }
        expect: { status: 201 }
        capture: { order_id: '/id' }
    checks:
      - name: order-was-saved
        method: GET
        path: /orders/${steps.place-order.order_id}
        expect: { status: 200, json: { '/sku': mug, '/qty': 2 } }
      - name: sold-out-item-is-refused
        method: POST
        path: /orders
        json: { sku: lamp, qty: 1 }
        expect: { status: 409, json: { '/error': out_of_stock } }
```

- **`postgres: true`** creates a new database for this run only and sets
  `DATABASE_URL`. If `gregale.yaml` has a `release.command`, your migration
  runs against it before the app starts.
- **`services`** deploys the helper apps next to it. They can call each other,
  but nothing in the test can reach your production apps by name.
- **`capture`** takes a value from one answer and uses it in the next request.

## Run it

```sh
gregale test --validate                              # checks the file, needs no account
gregale test --scenario order --preflight            # checks your plan has room
gregale test --scenario order --profile warm --report result.json --junit result.xml
```

The exit code is 0 only when every check passed and cleanup finished. If your
laptop goes to sleep in the middle, the copy is removed after about an hour.

Each app in a test uses one developer slot while it runs. The example needs
two, which is what Hobby has. Free has one, Pro five and Scale ten.

## Run it in GitHub Actions

Group the scenarios into a suite at the end of the same file, then let the CLI
write the workflow:

```yaml
suites:
  release:
    scenarios:
      - { scenario: order, engine: real-vm, profile: warm }
```

```sh
gregale test ci init --suite release --engine real-vm \
  --profiles warm --max-workload-minutes 60
```

Before the first run, create a GitHub environment named `gregale-test` with the
variable `GREGALE_TEST_API_URL` and the secret `GREGALE_TEST_TOKEN`.

The workflow it writes starts **only when someone starts it by hand**. A real
deployment for every push would take minutes and use paid running time. Run it
before a release. If you want it on pull requests too, add that trigger
yourself, and leave out pull requests from forks, because those shouldn't get
your token.

## What to test here, and what not to

A run takes minutes, so keep it for things only a deployment can show:

| Test it here                                 | Test it with unit tests           |
| -------------------------------------------- | --------------------------------- |
| The app builds, starts and gets its settings | Price and tax rules               |
| The migration works on an empty database     | Every validation message          |
| Services find each other                     | Rare cases in one function        |
| One full path through your main feature      | Every combination of that feature |

Three to five scenarios are plenty for most apps.

An empty database hides one kind of problem: a migration that works on no rows
but locks or fails on a million. Test that on a copy of real data, for example
with a [pull request preview](/articles/preview-environments).

## What we tested

We ran the file above in production on December 22, 2026, with two Node.js 24
apps. All three requests passed on the `warm` profile, and the apps and the
database were gone afterward.

Not every run went that smoothly. Over the same half hour we started 14 runs of
this shop in different setups. Seven stopped during deployment with "a platform
problem stopped the release task". That was our fault and not the app's. Running
the test again worked, sometimes on the third try. The message says it was a
platform problem, so you can tell it from a real failure.

We generated the workflow and read it, but didn't run it on GitHub.

## How the options compare

| Option                   | What runs                          | Good to know                                     |
| ------------------------ | ---------------------------------- | ------------------------------------------------ |
| `gregale test`           | A deployed copy with its own data  | Beta; for apps on Gregale; minutes per run       |
| Testcontainers           | Your code plus databases in Docker | Much faster; doesn't test the deployment itself  |
| Docker Compose in CI     | All services on the CI machine     | Works with any host; different from production   |
| Preview per pull request | A deployed copy that stays up      | People can click through it; you write the tests |

Checked on December 22, 2026.

**Choose Testcontainers when** you want database tests on every push. They run
in seconds. Use both: Testcontainers for each commit, a deployed copy before a
release.

## Check it yourself

1. Write one scenario for the request that earns you money.
2. Run it with `--validate`, then `--preflight`, then for real.
3. Remove a required variable from the app and run it again. It should fail.
4. Look at `gregale dev list` afterward. It should be empty.
5. Add the workflow and start it by hand once.

## Sources

Gregale facts come from the run above and the
[scenario test guide](/docs/scenario-tests). Others, checked December 22, 2026:
[Testcontainers](https://testcontainers.com/).

## Related

- [A preview for each pull request](/articles/preview-environments)
- [Promote to production without rebuilding](/articles/promote-staging-to-production-without-rebuilding)
- [Check that an image starts before you deploy it](/articles/test-docker-image-boots-before-deploy)
- [Six bugs we found by following our own guides](/articles/bugs-we-found-writing-our-own-guides)
- [Run Playwright on every pull request](/articles/run-playwright-on-every-pull-request-real-backend)
