**Give one function the public address and tell it which paths belong to the
others.** Callers see one URL, such as `api.example.com`, and each function is
still built, scaled and limited on its own. On Gregale (we make it) you do this
with two settings in one file: one function is the `entry`, and the others list
their `routes`. We deployed three functions this way, and all seven paths we
tried went to the right one.

```yaml
functions:
  - name: web
    root: functions/web
    entry: true
  - name: users
    root: functions/users
    routes: ['/users', '/users/*']
  - name: admin
    root: functions/admin
    routes: ['/users/admin/*']
```

```sh
gregale deploy
```

Everything that no route claims goes to `web`.

## Which function answers?

These are the answers from our run. Every request went to the address of `web`:

| Path                | Answered by | Why                                          |
| ------------------- | ----------- | -------------------------------------------- |
| `/`                 | web         | No route matches                             |
| `/about`            | web         | No route matches                             |
| `/users`            | users       | Exact match                                  |
| `/users/7`          | users       | Below `/users/`                              |
| `/users/admin/keys` | admin       | Two routes match, and the longer one wins    |
| `/usersx`           | web         | Only looks like `/users`                     |
| `/admin`            | web         | The admin function has `/users/admin/*` only |

Your handler receives the full path. The `users` function sees `/users/7`, not
`/7`, so its own routing doesn't change when you test it alone.

## The project

```text
my-api/
  gregale.yaml
  functions/
    web/handler.js
    users/handler.js
    admin/handler.js
```

A handler is one exported function:

```js
export async function handler(event) {
  return {
    statusCode: 200,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ function: 'users', path: event.path }),
  };
}
```

The functions can use different languages. A Python function next to two Node.js
functions is fine, and Go works too. If you want to share code between them,
name the files with `handler:` instead of `root:`. Then all of them are built
from the same folder and can import from it.

Run `gregale deploy --dry-run` first. It lists each function with the name it
will get, such as `my-api-users`, and changes nothing.

## Your own domain

Attach the domain to the entry function only. The routes apply there too, so
`api.example.com/users/7` reaches the `users` function. There is one
certificate, and browsers need no CORS setup between the paths, because
everything has the same origin.

Each function also keeps an address of its own. That's useful for a test, and
easy to forget: a check for a login that you do in `web` doesn't protect
`users`. Check the login in every function, or
[let the platform check it](/docs/edge-rules) before any of them runs.

## Why not one big function?

One function with a router inside is often the better start. Split it when you
have a reason:

| Good reason to split                            | Not a reason                        |
| ----------------------------------------------- | ----------------------------------- |
| One route needs far more memory than the others | The file is getting long            |
| One part is in another language                 | "Microservices are better"          |
| One part must keep working when another fails   | Each resource "should" have its own |
| Two teams release at different times            | You might need it one day           |

Splitting has a price. A quiet function goes to sleep, so three quiet functions
have three first requests that wait for a start, and not one. Each function also
counts as an app in your plan. On the Free plan, which includes one app, this
setup doesn't fit.

If memory is your only reason, see
[how to move one heavy route to its own app](/articles/move-memory-heavy-route-to-own-app).

## When a deployment fails halfway

The functions are deployed in the order of the list. If the second one fails,
the third isn't tried, and the summary says which ones are live. New routes only
take effect after every function has been deployed. So a half-finished release
never sends `/users` to a function that isn't there.

If you delete a function from the file, its app stays until you delete it
yourself. The deployment reminds you.

## What we tested

We deployed the file above to production on December 23, 2026, with three
Node.js functions. The table shows real answers. We also looked at the rules
Gregale created. There were three, named after their functions, and `gregale edge
rule list` shows them.

The deployment itself was slow that day. Our first try was still preparing the
first function when we stopped it after 85 seconds. The second try finished in
about two and a half minutes. We didn't test a custom domain or a mix of
languages.

## How the options compare

| Option                      | Where the paths are set                   | Good to know                                                |
| --------------------------- | ----------------------------------------- | ----------------------------------------------------------- |
| Gregale functions project   | `routes:` in `gregale.yaml`               | Longer path wins; each function has its own limits          |
| Vercel Functions            | The file's place in the `api` folder      | Least to write; part of your site's project                 |
| AWS API Gateway with Lambda | A list of routes, or the `$default` route | Many options; billed for each request on top of Lambda      |
| Cloudflare Workers routes   | A pattern for each Worker                 | The most specific pattern wins; the domain is on Cloudflare |
| One function with a router  | Your code                                 | Simplest; everything shares one memory limit                |

Checked on December 23, 2026.

**Choose Vercel when** the functions belong to a frontend that is already there.
**Choose API Gateway when** your functions are on Lambda and you need its request
checks or usage plans.

## Check it yourself

1. Create three small handlers that return their own name.
2. Run `gregale deploy --dry-run`, then deploy.
3. Call `/`, `/users/1` and `/users/admin/x` on the entry address.
4. Call a path that only looks similar, like `/usersx`.
5. Delete the three apps when you're done.

## Sources

Gregale facts come from the run above and
[the guide to one address for several functions](/docs/functions-one-address).
Others, checked December 23, 2026:
[Vercel Functions](https://vercel.com/docs/functions),
[API Gateway routes](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-develop-routes.html),
[Cloudflare Workers routes](https://developers.cloudflare.com/workers/configuration/routing/routes/).

## Related

- [Functions on Gregale: languages, limits and one address](/features/functions)
- [Move a memory-heavy route to its own app](/articles/move-memory-heavy-route-to-own-app)
- [Serve React and FastAPI from one domain](/articles/host-frontend-and-api-on-same-domain#example-react-and-fastapi)
- [AWS Lambda alternatives for event-driven work](/articles/aws-lambda-alternatives-event-driven)
- [Call one serverless function from another](/articles/call-one-serverless-function-from-another)
