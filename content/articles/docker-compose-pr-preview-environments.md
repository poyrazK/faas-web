**With a Docker Compose file and a GitHub repository, Gregale can give every pull request its
own running copy of all your services.** If a pull request changes your API and the pricing
service behind it, the preview runs both changed versions together. It never calls the
pricing service in production, or the one from another pull request.

We checked that on December 26, 2026 with two services and two open pull requests. Each pull
request changed only the price:

| Address                   | Answer from `/price`   | Ready after opening |
| ------------------------- | ---------------------- | ------------------- |
| Production                | `{"price_cents":1000}` |                     |
| Preview of pull request A | `{"price_cents":1100}` | 24 seconds          |
| Preview of pull request B | `{"price_cents":1200}` | 33 seconds          |

Then we pushed a new price to pull request A. Its preview showed it 35 seconds later, at the
same address. Production and pull request B didn't change.

[Download the example](/examples/docker-compose-pr-preview-environments.zip) to try it.

## 1. The Compose file

```yaml
x-gregale-service-policy: declared
services:
  api:
    build: ./api
    ports: ['8080:8080']
    x-gregale-access: public
    depends_on: [pricing]
    environment:
      PRICING_URL: http://pricing:8080
  pricing:
    build: ./pricing
    expose: ['8080']
    x-gregale-allow-callers: [api]
    x-gregale-preview-calls: deny
```

It still works on your laptop with `docker compose up`. On Gregale, the lines mean:

- **`ports`** gives the API an address on the internet. **`expose`** keeps pricing private:
  from outside, it answers `404`.
- **`depends_on`** tells Gregale that the API may call pricing.
- **`x-gregale-allow-callers`** says that only the API may do so.
- **`x-gregale-preview-calls: deny`** stops a preview from calling pricing in production.

In the code, use the address that Gregale gives you, and the Compose name on your laptop:

```js
const pricing = process.env.GREGALE_SERVICE_PRICING_URL || process.env.PRICING_URL;
```

That variable is what makes previews work. In production it leads to the production pricing
service, and in a preview to the one from the same pull request.
[Calls between services](/docs/internal-services) explains it in detail.

## 2. Deploy it and connect GitHub

```bash
gregale deploy --project --project-slug my-shop --prefix my-shop- --dry-run
gregale deploy --project --project-slug my-shop --prefix my-shop-
```

The first command only shows the plan. Check that the API is public and pricing is internal.
Our two services were live 39 seconds after the second command.

Then [install the Gregale GitHub App](/docs/deploy-from-github) for the repository and link
the API to your main branch:

```bash
gregale github link my-shop-api --repo OWNER/REPOSITORY --branch main
```

## 3. Open a pull request

Gregale builds the changed services and adds a check called `gregale-preview`. When it says
that the preview is live, the address is in a comment on the pull request. Go by the check:
in our run, the title of the comment still said "deploying" after the preview was ready.

Now do the test that matters. Open two pull requests with different prices, and call `/price`
on both previews and on production. Three different answers mean that nothing is mixed up. If
a preview shows the production price, stop and look at `depends_on` and the variable above.

## What a preview gets, and what it doesn't

| Part                          | In the preview                                                                        |
| ----------------------------- | ------------------------------------------------------------------------------------- |
| All services of the project   | Yes. Only the ones you changed are built again                                        |
| Normal settings of production | Yes, copied                                                                           |
| Passwords and keys            | **No.** You set test values, and only previews see them                               |
| Managed Postgres              | Its own copy, from Hobby, after you run `gregale postgres previews set DATABASE copy` |
| Scheduled jobs                | Copied, but switched off                                                              |

Set the test values like this:

```bash
gregale env set --app my-shop-api --env pr-preview STRIPE_KEY=sk_test_...
```

We tested the services and the addresses. The rows about Postgres and scheduled jobs come
from [the documentation](/docs/environment-branches).

## When you close the pull request

The preview stays for a 24-hour grace period and is then deleted, so a link in a chat
still works the same afternoon. When we closed pull request B, its address kept answering,
and its end was set to exactly one day later. We didn't wait for the deletion itself.

## Limits

- **How many at once:** 1 on Free, 2 on Hobby, 5 on Pro and 20 on Scale. See
  [pricing](/pricing).
- **Copies of the whole environment are in beta,** on Hobby and higher. On Free, a pull
  request gets a simpler preview. Projects from before the change keep that kind too, until
  you run `gregale github setup --preview-mode branch`.
- **No previews for forks.** A stranger's pull request never runs on your account.
- **Compute costs the same as in production** while a preview is awake. Most of the time it
  sleeps.

## How other platforms do it

| Platform       | Previews of several services                                                                                |
| -------------- | ----------------------------------------------------------------------------------------------------------- |
| **Gregale**    | Reads your Compose file. Each pull request gets all services, and calls to production are refused           |
| **Shipyard**   | Made for this. Builds a copy for each pull request from a Compose file                                      |
| **Coolify**    | Runs on your own server, and also takes Compose files. Previews are deleted when the pull request is closed |
| **Render**     | Copies the services in its own `render.yaml` file. Needs the Pro workspace plan or higher                   |
| **Railway**    | Copies the environment when a pull request opens, and deletes it when it is merged or closed                |
| **Northflank** | You draw a template of services, databases and addresses, and each pull request gets one                    |

Checked against each vendor's public documentation on December 26, 2026:
[Shipyard](https://docs.stackgen.com/shipyard),
[Coolify](https://coolify.io/docs/applications/ci-cd/github/preview-deploy),
[Render](https://render.com/docs/preview-environments),
[Railway](https://docs.railway.com/guides/environments),
[Northflank](https://northflank.com/docs/v1/application/release/set-up-preview-blueprints).

## Next steps

When previews work, take the same file to production with
[how to deploy a Docker Compose app](/articles/deploy-docker-compose-app-to-production),
which adds migrations that run before the app starts.
[Pull request previews](/docs/preview-environments) covers settings and problems,
[the project policy](/docs/preview-environments#project-github-deployment-policy) says who gets
one, and [apps with several services](/docs/multi-service) explains the rest of the Compose
file.
