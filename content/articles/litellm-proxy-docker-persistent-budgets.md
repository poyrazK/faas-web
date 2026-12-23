**Run the LiteLLM proxy with Postgres from the first day, because budgets need
a database. In our test, a key that had used up its $0.10 budget was still
refused after a restart. But LiteLLM writes spend to the database in the
background, so when we killed the process right after three calls, that $0.06
was never recorded and the key could spend it again. Stop the container with
SIGTERM and a grace period, and set a monthly limit at the provider too.**

| What we did                                    | Budget kept?                                       |
| ---------------------------------------------- | -------------------------------------------------- |
| Spent the whole budget, then restarted         | Yes, the next call was refused                     |
| Stopped the proxy with SIGTERM after 3 calls   | Yes, the spend was written on the way out          |
| Killed it with SIGKILL after 3 calls           | No, $0.06 was lost: 8 calls on a 5-call budget     |
| 40 calls at once, cost estimated correctly     | Yes, exactly 5 were allowed                        |
| 40 calls at once, real cost above the estimate | No, 10 were allowed: $0.20 spent on a $0.10 budget |

## What we tested

On 22 December 2026 we ran LiteLLM 1.114.2 on Python 3.12 with its own
Postgres 16 database and a mock provider, so no real tokens were bought. Each
call cost $0.02 and one key had a $0.10 budget, enough for five calls. We ran
the Python package, not the Docker image; the image runs the same proxy. We
didn't test a Postgres outage or a restore from backup.

## The smallest setup that keeps budgets

You need the proxy, Postgres and two secrets that never change:

```yaml
services:
  litellm:
    image: docker.litellm.ai/berriai/litellm:<version>
    command: ['--config', '/app/config.yaml', '--port', '4000']
    ports: ['4000:4000']
    environment:
      DATABASE_URL: postgresql://llm:${DB_PASSWORD}@db:5432/litellm
      LITELLM_MASTER_KEY: ${LITELLM_MASTER_KEY}
      LITELLM_SALT_KEY: ${LITELLM_SALT_KEY}
      OPENAI_API_KEY: ${OPENAI_API_KEY}
    volumes: ['./config.yaml:/app/config.yaml:ro']
    stop_grace_period: 60s
    depends_on:
      db: { condition: service_healthy }
  db:
    image: postgres:16
    environment:
      POSTGRES_USER: llm
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      POSTGRES_DB: litellm
    volumes: ['pg:/var/lib/postgresql/data']
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U llm -d litellm']
      interval: 5s
volumes:
  pg:
```

```yaml
# config.yaml
model_list:
  - model_name: chat
    litellm_params:
      model: openai/gpt-6-luna
      api_key: os.environ/OPENAI_API_KEY
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  database_url: os.environ/DATABASE_URL
```

Pin the image to a version you have tested. Then create a key with a budget
and use it until it stops:

```sh
curl -s http://localhost:4000/key/generate \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"models": ["chat"], "max_budget": 0.10, "budget_duration": "30d"}'
```

A request over budget returns HTTP `422` with the type `budget_exceeded`.
Handle that code in your app. It isn't a `429`, so a retry loop written for
rate limits may treat it as a bad request, or repeat it.

## Why a budget can still leak

### Spend reaches Postgres late

Right after a call, the database still showed $0.00. The spend appeared within
13 seconds. LiteLLM's production guide even suggests writing in batches every
60 seconds to spare the database. During that window the total exists only in
memory, which is why SIGKILL lost it and SIGTERM didn't. An out-of-memory
kill behaves like SIGKILL.

### Reservation depends on the estimate

LiteLLM reserves an estimated cost before a call, which is how 40 simultaneous
calls were held to five. When our mock billed more input than LiteLLM had
counted, 10 calls got through. Its documentation says the same: reservation
reduces overspend from concurrent calls without making the cap a hard ceiling.

### Several workers need Redis

Without Redis, each worker keeps its own counters. Four workers can then allow
close to four times a rate limit, and budgets are checked separately too. Add
Redis before the second worker, not after.

## What it costs to run

LiteLLM is open source under the MIT license and adds no markup. The cost is
the service around it. The project's guide says to start load testing at 1
vCPU and 4 GiB of memory per worker. At Railway's list rates of $20 per vCPU
and $10 per GB a month, one worker that used all of that would be about $60 a
month, before Postgres and Redis. Real use may be lower; measure it with your
traffic.

Then there is the work: upgrades with database migrations, backups, alerts on
the proxy itself, and someone who answers when it's down, because every AI
feature now depends on it. Single sign-on for more than five users and audit
logs need the paid Enterprise license.

## Which to pick

- **LiteLLM** when prompts must stay on your infrastructure, when you use many
  providers, or when you want nested budgets for organizations, teams and
  members. Its customer management is free for up to five customer
  organizations.
- **A hosted gateway** when one person would be running it part-time. The
  [comparison of gateways with customer
  limits](/articles/vercel-ai-gateway-alternatives-customer-spend-limits)
  covers four.
- **No gateway** when you have one provider and one app. Provider limits and a
  usage table may be enough.

## Verify it

Repeat our test with your own setup, using a key with a small budget:

1. Spend it, restart the proxy, and check for `422`.
2. Spend part of it, kill the container, and compare the key's spend with the
   provider's usage page.
3. Restore last night's database backup into a second proxy with the same salt
   key, and check that keys still work. With a different `LITELLM_SALT_KEY`,
   stored provider credentials can't be decrypted.

## On Gregale

On Gregale (we run it), instances have at most 2,048 MB of memory, on Scale,
which is below the 4 GiB per worker that LiteLLM suggests. For a production
LiteLLM proxy, use a host with larger machines. If you'd rather not run a
proxy, Gregale has its own [AI gateway](/docs/ai-gateway) in beta for apps
hosted there: it reserves cost before each call, and limits spend per app,
per user and per customer with your own provider key. It has far fewer
providers than LiteLLM.

Related: [build or buy an LLM router](/articles/build-vs-buy-llm-router),
[sharing OpenAI rate limits between
customers](/articles/openai-api-rate-limits-multi-tenant-fairness) and [Docker
hosting cost by hours used](/articles/docker-container-hosting-cost-duty-cycle).

Sources: our measurements; LiteLLM [Docker quick
start](https://docs.litellm.ai/docs/proxy/docker_quick_start),
[budgets](https://docs.litellm.ai/docs/proxy/users), [production
checklist](https://docs.litellm.ai/docs/proxy/prod), [customer
management](https://docs.litellm.ai/docs/proxy/customers) and
[Enterprise](https://docs.litellm.ai/docs/enterprise); [Railway
pricing](https://railway.com/pricing).

A gateway is also a good place to [keep personal data out of prompts](/articles/remove-personal-data-from-prompts-before-model).
