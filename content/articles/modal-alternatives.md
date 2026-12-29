**For GPU work, the closest Modal alternatives are Runpod if you want your own
Docker image, Beam if you want the same style of Python code, Baseten or Replicate
if you want to serve a model, and Google Cloud Run if you are already on Google
Cloud. For Python APIs that don't need a GPU, look at Cloud Run, Gregale (we make
it), Railway, Render or Fly.io.** Modal is very good at one thing: you add a few
lines to a Python function and it runs on a GPU, on as many machines as you need.
The usual reasons to look further are a normal container, a database next to it, or
a model that is ready to call.

| What you need                                     | Start with                                                   |
| ------------------------------------------------- | ------------------------------------------------------------ |
| To run your own Docker image on a GPU             | [Runpod](#runpod) or [Google Cloud Run](#google-cloud-run)   |
| The same way of working, with other GPUs          | [Beam](#beam)                                                |
| To call a model that someone has already packaged | [Replicate](#replicate-and-fal) or [fal](#replicate-and-fal) |
| To serve your own model to customers              | [Baseten](#baseten)                                          |
| Only an API that calls OpenAI or Anthropic        | [No GPU needed: pick an app host](#if-you-dont-need-a-gpu)   |
| A backend with Postgres and a fixed monthly price | [Gregale](#gregale) or [Render](#the-other-app-hosts)        |

_Gregale publishes this page, and Gregale has no GPUs. Prices come from each
vendor's own pages, checked on December 25, 2026._

## What Modal costs

The Starter plan is $0 a month and includes $30 of credits every month, 3 people,
250 containers and 10 GPUs at a time. Team is $250 a month with $100 of credits and
50 GPUs at a time. After the credits you pay per second:

| Resource        | Per hour |
| --------------- | -------: |
| 1 CPU core      |   $0.047 |
| 1 GiB of memory |   $0.008 |
| T4 GPU          |    $0.54 |
| L4 GPU          |    $0.74 |
| A10 GPU         |    $0.99 |
| A100, 80 GB     |    $2.69 |
| H100            |    $4.29 |

Three details change the real bill:

- **Loading counts.** You pay while your code imports packages and loads the model.
- **A container stays up for 60 seconds after its last input, and that is billed.**
  You can change it with `scaledown_window`.
- **Choosing a region costs more:** 1.15 to 1.75 times the base price.

Starter also has limits that matter for a public app: no domain of your own, logs
for one day and 5 scheduled functions.

A small API with a quarter of a core and 512 MiB, running all month, is about $11.
That fits in the free credits. So for a small Python API, price is rarely the
reason to leave Modal.

## GPU alternatives compared

Prices are per hour of running time, for one GPU, scaling to zero where the
platform does it.

| Platform              | Small GPU                  | H100        | Scales to zero                          | What you deploy                |
| --------------------- | -------------------------- | ----------- | --------------------------------------- | ------------------------------ |
| **Modal**             | T4 $0.54, L4 $0.74         | $4.29       | Yes, after 60 seconds                   | Python functions               |
| **Runpod Serverless** | 16 GB from $0.58, L4 $0.75 | $5.89       | Yes, after 5 seconds                    | A Docker image with a handler  |
| **Beam**              | RTX 4090 $0.69             | $3.50       | Yes, and you set how long it stays warm | Python functions, or an image  |
| **Baseten**           | A10G $1.21, L4 $1.70       | $6.50       | Yes, after 15 minutes by default        | A model packaged with Truss    |
| **Replicate**         | T4 $0.81                   | $5.49       | Yes, but private models bill idle time  | A model packaged with Cog      |
| **Google Cloud Run**  | L4 $0.67                   | Not offered | Yes                                     | Any container that serves HTTP |
| **Koyeb**             | RTX 4000 $0.50, L4 $0.70   | $2.50       | Yes, after 5 minutes                    | Any container                  |

Modal, Beam and Cloud Run add CPU and memory to the GPU price. On Cloud Run an L4
needs at least 4 vCPUs and 16 GiB, which brings it to about $1.05 an hour. Koyeb
needs a Pro plan for new accounts: $29 a month with $10 of compute in it.

The price per hour is only half of the answer. If a model takes 40 seconds to load
and each visit is a cold start, you pay for 40 seconds to get one short answer.
Measure that with your own model before you compare anything else.

### Runpod

Rents GPUs in two ways: Serverless, which scales to zero, and Pods, which are
machines you keep. An H100 as a Pod starts at $2.89 an hour, so work that runs for
hours costs less there than on Serverless.

- **Better than Modal when:** you have a Docker image, want a wide choice of GPUs, or
  need a machine to log in to.
- **Watch out for:** more of the setup is yours. You write the handler, and storage
  is billed separately: a network volume is $0.07 per GB a month.

### Beam

The nearest to Modal in style: you decorate Python functions, and it bills per
millisecond while your code runs.

- **Better than Modal when:** an RTX 4090 is enough for your model.
- **Watch out for:** CPU and memory are billed next to the GPU, and can cost more than
  it. Beam's own example is an RTX 4090 at $0.69 that becomes $1.77 an hour with 4
  vCPUs and 16 GiB.

### Baseten

For teams that serve a model to customers and want help with speed and capacity.
It also sells popular open models by the token.

- **Better than Modal when:** the model is the product.
- **Watch out for:** the GPU prices here are the highest in the table.

### Replicate and fal

Both have a large list of models that you call with one request. No packaging, no
servers. fal is made for images, video and sound, and bills most models per
result.

- **Better than Modal when:** someone has already published the model you want.
- **Watch out for:** on Replicate, a private model runs on its own machine, and you
  also pay while it waits. Public models don't have that cost.

### Google Cloud Run

An ordinary container with a GPU added. Google says that an instance with a GPU
starts in about 5 seconds. Your model still has to load after that.

- **Better than Modal when:** your data and logins are on Google Cloud already.
- **Watch out for:** two GPU types only, L4 and RTX PRO 6000, in some regions.

**Fly.io isn't on this list any more.** Older comparisons still name it, but its GPU
pages now lead to a post that explains why it stopped.

## If you don't need a GPU

Many Python apps on Modal only call a model through an API. The GPU is at OpenAI or
Anthropic, and your code waits for the answer. Any app host can run that, and you
get things Modal leaves to you: a database, your own domain without a Team plan, and
a test copy for each pull request.

| Host                 | Lowest price                                                 | Postgres                              | When nobody calls the API                    |
| -------------------- | ------------------------------------------------------------ | ------------------------------------- | -------------------------------------------- |
| **Google Cloud Run** | 180,000 vCPU-seconds and 2 million requests a month are free | Separate: Cloud SQL, billed all month | Nothing to pay                               |
| **Gregale**          | Gregale Hobby: $10 a month for 5 apps                        | One database included                 | Pauses about a second after the last request |
| **Railway**          | $5 a month, with $5 of usage                                 | From a template                       | Sleeps, if you turn it on                    |
| **Render**           | $7 a month for 512 MB                                        | From $6 a month                       | Paid services keep billing                   |
| **Fly.io**           | $2.19 a month for 256 MB                                     | From $4 a month                       | Machines can stop                            |

### Gregale

We make this one. It runs FastAPI, Flask, Django or any Dockerfile as a normal web
app, without decorators.

- **Pricing:** Gregale Free is $0 for 1 app with 256 MB and 20 GB-RAM-hours a
  month, and stops at the allowance rather than billing you. Paid plans are
  Hobby $10, Pro $30 and Scale $99 a month; Hobby covers 5 apps with 512 MB
  each and 200 GB-RAM-hours, with a Postgres database and hosting for MCP servers.
- **Better than Modal when:** the app is a web API or an MCP server with a database,
  and you want one price with a hard spend cap.
- **Watch out for:** No GPUs. Memory stops at 512 MB per app on Hobby and 2 GB on
  Scale, so a model in the same process won't fit. A request can take 1 minute on
  Hobby and 15 on Scale, while a Modal function can run for 24 hours. It has one
  region, in Canada.

### The other app hosts

- **Railway** when you also want Redis or MongoDB in the same project.
- **Render** when you want the same bill every month.
- **Fly.io** when the API must be close to users in several countries.

## Use both

You don't have to choose. A common setup keeps the model on Modal and moves
everything else:

1. The web API, the database and the login run on an app host.
2. Modal keeps one function that loads the model, with a web address of its own.
3. The API calls that address, saves the result, and answers the user.

Give the call a timeout that is longer than your model's cold start, and protect the
address with a secret, because anyone who has it can spend your GPU credits.

## Move a FastAPI app from Modal to a normal host

On Modal, the app sits inside a decorated function:

```python
@app.function(image=image, secrets=[modal.Secret.from_name("prod")])
@modal.asgi_app()
def web():
    from main import api
    return api
```

`main.py` with the FastAPI object `api` is all that a normal host needs:

1. Put the packages from `modal.Image` into `requirements.txt`.
2. Copy the values from Modal's secrets into environment variables.
3. Replace `modal.Volume` and `modal.Dict` with a database or object storage.
4. Turn each `modal.Cron` into a schedule on the new host.
5. Start it locally: `uvicorn main:api --host 0.0.0.0 --port 8080`, then open `/docs`.

On Gregale, put the start command in a `Procfile` and deploy the folder:

```bash
echo 'web: uvicorn main:api --host 0.0.0.0 --port $PORT' > Procfile
gregale deploy --name my-api --secrets-file app.env
curl -i https://YOUR_APP_URL/docs
```

[Deploy FastAPI](/docs/deploy-fastapi) has the details.

## When to stay on Modal

- You run your own model, train, or process thousands of files at once.
- You want to stay in Python and never write a Dockerfile.
- Your monthly use fits in the $30 of credits.

## What we checked

Prices and limits come from the vendors' pages on December 25, 2026. We didn't run a
model on these platforms, so we don't compare their speed or cold starts. Hourly
prices are the per-second prices multiplied by 3,600.

## Related pages

- [Host a Gradio demo that scales to zero](/articles/host-gradio-demo-scale-to-zero)
- [Host a Python FastMCP server](/articles/host-python-fastmcp-server)
- [Host a Streamlit app without sleeping](/articles/host-streamlit-app-without-sleeping)
- [Run a Python script on a schedule](/articles/run-script-on-schedule-cron-hosting-compared#make-the-job-safe-to-run-twice-or-not-at-all)

## Sources

[Modal pricing](https://modal.com/pricing),
[Modal scaling](https://modal.com/docs/guide/scale),
[Modal timeouts](https://modal.com/docs/guide/timeouts),
[Runpod pricing](https://www.runpod.io/pricing),
[Runpod Serverless billing](https://docs.runpod.io/serverless/pricing),
[Beam pricing](https://www.beam.cloud/pricing),
[Baseten pricing](https://www.baseten.co/pricing/),
[Baseten autoscaling](https://docs.baseten.co/deployment/autoscaling/overview),
[Replicate pricing](https://replicate.com/pricing),
[fal pricing](https://fal.ai/pricing),
[Cloud Run GPUs](https://docs.cloud.google.com/run/docs/configuring/services/gpu),
[Cloud Run pricing](https://cloud.google.com/run/pricing),
[Koyeb pricing](https://www.koyeb.com/pricing),
[Fly.io on GPUs](https://fly.io/blog/wrong-about-gpu/),
[Railway pricing](https://railway.com/pricing),
[Render pricing](https://render.com/pricing),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[Gregale pricing](/pricing).
