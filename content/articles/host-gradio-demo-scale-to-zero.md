**Host a Gradio app on Hugging Face Spaces if it needs a GPU or the Hugging Face
audience, on Render for a fixed monthly price, on Google Cloud Run or Modal if
you want to pay by the second, and on Gregale if it should sleep between visitors
and still open fast.** `demo.launch(share=True)` isn't hosting: the link stops
after a week, and your own computer has to stay on.

| Your Gradio app                                     | Use                                         | What it costs                                  |
| --------------------------------------------------- | ------------------------------------------- | ---------------------------------------------- |
| Needs a GPU, or should be found by the ML community | [Hugging Face Spaces](#hugging-face-spaces) | From $9 a month (PRO), GPUs from $0.40 an hour |
| A CPU demo people open now and then                 | [Gregale](#gregale)                         | $10 a month for 5 apps                         |
| Always on, for one fixed price                      | [Render](#render)                           | From $7 a month for 512 MB                     |
| Lives inside your company's Google Cloud            | [Google Cloud Run](#google-cloud-run)       | Per use, with a monthly allowance              |
| Short bursts of heavy compute, GPUs included        | [Modal](#modal)                             | Per second, $30 of credits a month             |
| Only has to be shown to someone today               | [`share=True`](#sharetrue-or-a-real-host)   | Nothing                                        |

_Gregale publishes this page. Every limit and price names its vendor and comes
from that vendor's own docs or pricing page, or Gradio's, checked on December 25, 2026. The Gregale numbers are from our own test on November 30, described below._

## At a glance

A demo is visited in bursts: a link goes round, people try it, then nobody opens it
for days. Hosts handle the quiet days differently.

| Host                                | When an idle demo sleeps                                | How it wakes                                | Longest wait for the next visitor            |
| ----------------------------------- | ------------------------------------------------------- | ------------------------------------------- | -------------------------------------------- |
| **Hugging Face Spaces** (CPU Basic) | After 48 hours without use                              | The next visitor restarts it                | A full restart, with the model loading again |
| **Hugging Face Spaces** (paid)      | Never by default; you can set a sleep time              | The next visitor restarts it                | None, or a full restart                      |
| **Render** (Free web service)       | After 15 minutes without inbound traffic                | The next request                            | About one minute, Render says                |
| **Render** (paid)                   | Never                                                   | No need to                                  | None                                         |
| **Google Cloud Run**                | When idle, unless you keep a minimum instance           | The next request starts a container         | Python, Gradio and the model start again     |
| **Modal**                           | 60 seconds after its last connection closes, by default | The next request starts a container         | Python, Gradio and the model start again     |
| **Gregale** (Hobby)                 | Parked after its idle timeout                           | The next request restores a memory snapshot | Restored in 75 and 77 ms in our test         |

## share=True or a real host?

`share=True` gives your running app a public `gradio.live` address through a tunnel:

```python
demo.launch(share=True)
```

It's right for showing a colleague something this afternoon. Gradio's docs say the
link expires after one week. The app runs on your computer, so it goes away when you
close the laptop or restart the notebook. Anyone with the link can use it, and
your code runs with your files next to it.

For anything you put in a README, a paper or a job application, use a host.

## Before you deploy: three lines that matter anywhere

```python
import os
import gradio as gr

demo = gr.Interface(fn=predict, inputs="text", outputs="text")
demo.queue(default_concurrency_limit=4, max_size=50)
demo.launch(server_name="0.0.0.0", server_port=int(os.environ.get("PORT", "7860")))
```

- **`server_name="0.0.0.0"`.** Gradio listens on `127.0.0.1` by default, so a host
  can't reach it, and the deploy fails or the page never loads.
- **`server_port` from `PORT`.** Render, Cloud Run and Gregale tell the app which
  port to use. Spaces expects 7860.
- **`default_concurrency_limit`.** Gradio runs one call of each function at a time
  unless you raise it. With Gradio 6.34.0 on our own computer, four visitors calling
  a one-second function at once waited 4.1 seconds by default and 1.1 seconds with
  the limit at 4. Leave it at 1 for a model that fills the memory.

Put `gradio` in `requirements.txt` with an exact version, such as
`gradio==6.34.0`. Load the model once, at the top of the file, not inside `predict`.

## Hugging Face Spaces

Spaces is where most Gradio demos live, and the easiest way to get a GPU behind
one. `gradio deploy` in the project folder creates the Space for you.

- **Who can create one:** a new Gradio or Docker Space needs a paid plan, PRO at $9
  a month for a personal account or Team at $20 per user. There's one exception.
  Free personal accounts in good standing, with a verified email and older than 30
  days, can host up to 2 Gradio Spaces on ZeroGPU.
- **CPU Basic** (2 vCPU, 16 GB) has no hourly cost, and sleeps after 48 hours
  without use. The next visitor restarts it.
- **CPU Upgrade** (8 vCPU, 32 GB) is $0.03 an hour, $22 a month if it never
  sleeps. A T4 small GPU is $0.40 an hour, $288 a month.
- **Paid hardware never sleeps unless you tell it to.** Set a sleep time in the
  Space's settings; a sleeping Space isn't billed.
- **ZeroGPU** shares GPUs between Spaces. You mark a function with `@spaces.GPU`,
  and it gets a GPU for 60 seconds by default. Visitors spend their own daily quota:
  2 minutes without an account, 5 with a free one, 40 with PRO. A visitor who runs
  out has to wait, so it suits demos better than products.

## Google Cloud Run

Cloud Run builds a Gradio app from source without a Dockerfile, as long as
`gradio` is in `requirements.txt`:

```bash
gcloud run deploy my-demo --source . --memory 2Gi \
  --timeout 3600 --session-affinity --max-instances 1
```

- **Gradio needs each visitor to reach the same instance.** Session affinity is off
  by default and best effort when it's on. One instance removes the problem for a
  demo.
- **`--timeout 3600`** raises the request limit from 5 minutes to 60, so a slow
  prediction isn't cut off. See [Cloud Run timeouts](/articles/cloud-run-timeout-limit).
- **It scales to zero.** The next visitor waits while Python, Gradio and your model
  load. `--min-instances 1` avoids that and bills around the clock.

## Render

A Gradio app runs on Render as an ordinary Python web service. The build command is
`pip install -r requirements.txt` and the start command is `python app.py`. Paid web
services stay on and start at $7 a month with 512 MB, which is tight for Gradio plus
a model.

Free web services spin down after 15 minutes without inbound traffic. The next
request spins the service back up, which takes about one minute while Render shows a
loading page. Each workspace gets 750 free instance hours a month.

## Modal

Modal serves a Gradio app from a container, by mounting it on a FastAPI app
behind `@modal.asgi_app()`. Containers stop after 60 idle seconds by default
(`scaledown_window` changes it), and you pay per second for CPU, memory and GPU.
The Starter plan includes $30 of credits a month. Gradio's own guide caps the app at
one container with `max_containers=1`, and lets many visitors share it with
`@modal.concurrent(max_inputs=100)`.

## Your own server or Docker

Any machine that runs a container can host Gradio. This image works on Render, Cloud
Run, a VPS or Gregale:

```dockerfile
FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
ENV GRADIO_SERVER_NAME=0.0.0.0
CMD ["python", "app.py"]
```

Behind nginx, turn off buffering and raise `proxy_read_timeout`, because Gradio
streams results and queue updates over a long HTTP response. If the app isn't at the
root of the domain, pass `root_path="/demo"` to `launch()`.

## Gregale

Gregale runs the app from your repository and parks it once nobody is using
it. The next request restores it from a snapshot of its memory, so the
Python process, Gradio and the model already loaded come back as they were,
without importing or loading anything again.

Two things to set up:

- **Load the model at import time.** Gregale takes the snapshot after the app
  starts, so a model loaded at module level is in memory when the app is
  restored. A model loaded on the first request would load again after every
  wake.
- **Give the health check a route of its own.** Gregale answers the app's
  health path at its edge for outside visitors. A Gradio route such as
  `/gradio_api/info`, which Gradio's client reads first, must reach the app,
  so mount Gradio on FastAPI and add `/healthz`:

```python
import os

import gradio as gr
import uvicorn
from fastapi import FastAPI

app = FastAPI()

@app.get("/healthz")
def healthz():
    return {"ok": True}

app = gr.mount_gradio_app(app, demo, path="/")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("PORT", "7860")))
```

```yaml
# gregale.yaml
access: public
hosting:
  health: /healthz
```

Gradio and its dependencies took 356 MB of app layer in our test, more than
the Free plan's 256 MB, so a Gradio app needs Hobby. Hobby allows 512 MB
of packages; PyTorch alone is larger, so a model that needs it needs Pro or
a GPU host you call from the demo.

**Watch out for:** Gregale has no GPUs and runs in one region. A demo that computes
for minutes on every click belongs on Modal or a Space.

## A demo with a real model and no GPU

[gregale-dev/gradio-digits](https://github.com/gregale-dev/gradio-digits) is
a sketchpad: draw a digit and a small neural network guesses it. The network
was trained with scikit-learn on its bundled 8x8 digits (97.8% on held-out
images), and only its weights ship, an 18 KB file the app runs with numpy:

```python
def predict(x):
    hidden = np.maximum(x @ W1 + B1, 0)   # ReLU
    logits = hidden @ W2 + B2
    p = np.exp(logits - logits.max())
    return p / p.sum()
```

Swap `predict` for your own model: a scikit-learn model loaded with
`joblib`, an ONNX model with `onnxruntime`, or a call to a hosted model API.
Deploy it with:

```bash
git clone https://github.com/gregale-dev/gradio-digits
cd gradio-digits
gregale deploy --name my-gradio-demo
```

## What we measured

We deployed that repository on Gregale on 2026-11-30, at 512 MB:

- **Deploy:** 86 seconds from `gregale deploy` to a verified release.
- **Waking a parked demo:** restored from its snapshot in 75 and 77 ms; the
  page's first byte left Gregale's edge 230 and 259 ms after the request
  arrived.
- **A prediction through `gradio_client`:** a drawn zero came back as `0`.

## Does scaling to zero break a Gradio app?

Render's [article on Gradio hosting](https://render.com/articles/deploy-streamlit-gradio-localhost-to-live)
says serverless platforms break these apps, because they end the connection and stop
work after 10 to 60 seconds. That's true for short-lived functions, such as a
default AWS Lambda or Vercel function. It isn't true for hosts that run your
container and keep it while a visitor is connected, which Cloud Run, Modal, Spaces
and Gregale do.

Three things do go wrong, and each has a fix:

| Problem                                   | Why                                                                  | Fix                                                   |
| ----------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------- |
| Errors with two or more instances         | Gradio keeps a visitor's session in one process                      | One instance, or session affinity                     |
| The conversation is empty after a restart | `gr.State` and uploaded files live in memory and on the local disk   | Save what matters in a database, keyed by user        |
| The first visitor waits a minute          | The container starts Python, Gradio and the model from the beginning | A host that restores memory, or one that never sleeps |

For a Streamlit app, [where to host a Streamlit app so it doesn't sleep](/articles/host-streamlit-app-without-sleeping)
compares the same hosts plus Streamlit Community Cloud.

## Sources

Checked on December 25, 2026:
[Hugging Face Spaces overview](https://huggingface.co/docs/hub/spaces-overview),
[Spaces hardware, billing and sleep time](https://huggingface.co/docs/hub/spaces-gpus),
[ZeroGPU](https://huggingface.co/docs/hub/spaces-zerogpu),
[Hugging Face pricing](https://huggingface.co/pricing),
[Gradio's sharing guide](https://www.gradio.app/guides/sharing-your-app),
[Render free instances](https://render.com/docs/free),
[Render pricing](https://render.com/pricing),
[Google's Gradio on Cloud Run codelab](https://codelabs.developers.google.com/codelabs/cloud-run/cloud-run-hello-gradio),
[Cloud Run session affinity](https://docs.cloud.google.com/run/docs/configuring/session-affinity),
[Modal pricing](https://modal.com/pricing),
[Modal cold starts and scaledown_window](https://modal.com/docs/guide/cold-start),
[Deploying Gradio with Modal](https://www.gradio.app/guides/deploying-gradio-with-modal),
[Gregale plans](/docs/plans) and
[How scaling to zero works](/docs/scale-to-zero).
