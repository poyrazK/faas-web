**List the allowed callers on the service that is being called, and have the
network refuse everyone else before the request reaches your code.** An internal
address alone isn't enough, because every other service you run can still call
it. On Gregale (we make it) this is a few lines in the Compose file. In our test
the shop could create a charge, and a reporting service in the same project got
`403` for the same request.

```yaml
services:
  storefront:
    build: ./storefront
    ports: ['8080:8080']
    depends_on: [charges]
  reports:
    build: ./reports
    ports: ['8081:8080']
  charges:
    build: ./charges
    expose: ['8080']
    x-gregale-allow-call-scopes:
      storefront:
        methods: [GET, POST]
        path_prefixes: [/charge]
```

`charges` has no public address. Only `storefront` may call it, only with `GET`
and `POST`, and only under `/charge`.

## What each caller gets

These are the answers from our run:

| Caller     | Request          | Answer | Why                                       |
| ---------- | ---------------- | ------ | ----------------------------------------- |
| storefront | `GET /charge`    | 200    | Allowed                                   |
| storefront | `POST /charge`   | 200    | Allowed                                   |
| storefront | `GET /charge/42` | 200    | Below the allowed path                    |
| storefront | `DELETE /charge` | 403    | Method isn't on the list                  |
| storefront | `GET /charges`   | 403    | A different path, not one below `/charge` |
| reports    | `GET /charge`    | 403    | Caller isn't on the list                  |

The two kinds of refusal have different texts, which helps when you're looking
for a mistake: `target does not allow this service caller` and `target service
does not allow this caller method and path`.

The `/charges` row is worth a second look. A simple "starts with" test would
have let it through. Path rules here match whole parts of the path.

## Why internal isn't enough

By default, services in the same account or cluster can usually reach each
other. That's handy on day one. Later you have twenty of them, and one is an old
image tool with a known hole. Whoever gets into that one can now ask the billing
service for anything.

A caller list limits the damage. It also answers a question that comes up in
every security review: "what can call this?"

## Only the names

If you don't need rules for methods and paths, list the callers:

```yaml
charges:
  build: ./charges
  x-gregale-allow-callers: [storefront]
```

| Value          | Who may call                     |
| -------------- | -------------------------------- |
| Left out       | Every service the default allows |
| `[storefront]` | Only this one (up to 100 names)  |
| `[]`           | Nobody                           |

Be careful with the difference between left out and empty. An empty list closes
the service completely.

For an app without a Compose file, put the same rules in a JSON file:

```sh
gregale app binding service configure charges --file policy.json --dry-run
gregale app binding service configure charges --file policy.json
```

## Do I still need a token between services?

For most internal calls, no. Gregale knows which app a call comes from, so a
caller can't pretend to be another one, and there's no shared password to
rotate.

You still need two checks in your own code:

- **Which customer is this for?** The rule says that the storefront may ask for
  a charge. It doesn't say that this user may see charge 42. Pass the user on in
  a signed token and check it.
- **Is the amount allowed?** A caller that is allowed can still send nonsense.

If a service outside Gregale has to call it, use a public route with its own key
or signature, and keep the internal rules for the rest.

## Add it to a running system

1. Write down who calls the service today. The logs know better than you do.
2. Add the list with every caller you found, and release it.
3. Watch for `403` answers for a week. Weekly jobs are easy to forget.
4. Then make it smaller: remove methods and paths that nobody uses.

Gregale checks the rule before it wakes the service. A caller that isn't allowed
can't keep a sleeping service awake, and that keeps the bill down too.

## What we tested

We ran this on production on December 23, 2026, with three small Node.js 24
services in one project. Every row in the table above is a real answer. The
refusals took between 5 and 41 ms. We also opened the internal service's name
from the internet and got `404`.

We didn't test a caller from another project, and we didn't try the JSON version
for a single app.

## How the options compare

| Option                      | Decides by                        | Good to know                                                        |
| --------------------------- | --------------------------------- | ------------------------------------------------------------------- |
| Gregale call rules          | Calling app, method and path      | Lives in the Compose file; for apps on Gregale                      |
| Kubernetes NetworkPolicy    | Pod labels, addresses and ports   | Can't see methods or paths; needs a network plugin that supports it |
| Istio AuthorizationPolicy   | Service identity, method and path | The closest match on Kubernetes; you run the mesh                   |
| Cloudflare service bindings | Which Worker has the binding      | No public address needed; for Workers                               |
| A shared key in a header    | Whoever knows the key             | Works anywhere; the key leaks and has to be rotated                 |

Checked on December 23, 2026.

**Choose Istio when** you run many teams on one Kubernetes cluster and have
people to look after it. **Choose NetworkPolicy when** you only need to say which
service may open a connection.

## Check it yourself

1. Pick your most sensitive internal service.
2. Call it from a service that has no business there. Does it answer?
3. Add the caller list and try again. You should get `403`.
4. Call it from the allowed one. It should still work.
5. Try a path that only looks like an allowed one, like `/charges` for
   `/charge`.

## Sources

Gregale facts come from the run above and
[the guide to allowed callers](/docs/internal-services-allowed-callers). Others,
checked December 23, 2026:
[Kubernetes network policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/),
[Istio authorization policy](https://istio.io/latest/docs/reference/config/security/authorization-policy/),
[Cloudflare service bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/).

## Related

- [Private services on Gregale](/features/private-services)
- [Timeouts and retries without charging twice](/articles/timeouts-retries-between-services-without-charging-twice)
- [Private networking between services without a VPC](/articles/private-microservice-networking-no-vpc)
- [Move a memory-heavy route to its own app](/articles/move-memory-heavy-route-to-own-app)
