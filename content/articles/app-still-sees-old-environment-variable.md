**A process gets its environment variables once, when it starts, and never looks
again.** So a value you change in a dashboard doesn't reach the copy of your app
that is already running. Restart the app, or release it again. On Gregale (we
make it) we changed a value and asked the running app: it still had the old one.
After a fresh restart it had the new one, and the restart took four to seven
seconds.

```sh
gregale env set --app shop GREETING=hello
gregale app restart shop --fresh --wait
```

## Find out which of the five reasons it is

Before you change anything, let the app tell you what it sees. Print the name
and the last two characters, never a whole secret:

```js
console.log('GREETING', process.env.GREETING);
console.log('API_KEY ends with', process.env.API_KEY?.slice(-2));
```

| What you see                        | The reason                                 |
| ----------------------------------- | ------------------------------------------ |
| The old value                       | The process started before the change      |
| The new value, but old behaviour    | Your code copied the value at build time   |
| `undefined`                         | Another environment, app or spelling       |
| The value with quotes around it     | The quotes became part of the value        |
| New on one request, old on the next | Two copies of the app, and only one is new |

## The value was built into the page

This one costs people whole afternoons. Vite replaces `import.meta.env.VITE_...`
and Next.js replaces `NEXT_PUBLIC_...` with the value during the build. The text
is then a fixed part of the JavaScript file, and no restart changes it. Build
and release again.

Search the built files for the old value to be sure:

```sh
grep -r "old-value" dist .next/static | head
```

## A `.env` file won

Most libraries that read `.env` don't overwrite a variable that already exists.
So on your laptop an `export` from this morning beats the file. In a container
it can be the other way round: a `.env` file was copied into the image, and
nobody noticed. Add `.env` to `.dockerignore`.

## Docker and Kubernetes

`docker compose restart` starts the same container again, with the old values.
Use `docker compose up -d` after a change in the Compose file or the `.env`
file. It creates a new container for each service that changed.

In Kubernetes, a pod that gets its variables from a ConfigMap or a Secret keeps
the old ones until it is replaced. Start new pods one after the other with:

```sh
kubectl rollout restart deployment/shop
```

A ConfigMap that is mounted as a file is updated in the running pod after a
while. Your app still has to read the file again.

## Apps that sleep are special

A platform that puts quiet apps to sleep can keep their memory and continue from
there. That makes waking fast, and it also means that the process isn't new.
What it read at its first start may still be there.

So on such a platform "I waited, it must have restarted" isn't a proof. On
Gregale use `--fresh`. It throws the kept memory away and starts the program
from the beginning. A restart without `--fresh` may keep the memory.

## How to change a value without breaking requests

1. Add the new value next to the old one if both are needed for a while, for
   example two API keys.
2. Set it.
3. Restart with `--wait`, so that a script stops if the start fails.
4. Ask the app for the last two characters.
5. Remove the old value.

A wrong value can stop the app from starting. How to go back is in [undo a bad environment variable change](/articles/undo-bad-environment-variable-change).

## What we tested

We ran this on production on December 23, 2026, with a Node.js app that prints a
variable, while we sent one request after another:

- After `env set` alone, the running app kept the old value.
- After `restart --fresh --wait` it had the new value. This took four to seven
  seconds.
- In the first run 28 requests got `200` and one got `503`. In the second run
  all 29 got `200`, and the slowest took 1.6 seconds.
- A restart without `--fresh` had the new value too, in three of three tries.
  The documentation doesn't promise that, so we recommend `--fresh`.

We tested an app with one running copy. The `503` shows that a restart of a
single copy can touch a request, so do it in a quiet minute.

## What other platforms do

| Platform | After you change a variable                               |
| -------- | --------------------------------------------------------- |
| Gregale  | Nothing until the app starts again; use `restart --fresh` |
| Heroku   | Restarts the app by itself and creates a new release      |
| Render   | You choose: rebuild, deploy the same build, or save only  |
| Railway  | Collects the change; you review it and deploy             |
| Vercel   | Existing deployments keep the old value; redeploy         |

Checked on December 23, 2026.

Heroku's way is the simplest to understand. The others let you change three
values and restart once.

## Check it yourself

1. Add a private route that shows the names of the variables and the last two
   characters.
2. Change a harmless value and call the route.
3. Restart and call it again.
4. Search your built files for the value.
5. Write into your README which values need a new build.

## Sources

Gregale facts come from the run above and
[the restart guide](/docs/app-restart). Others, checked December 23, 2026:
[Heroku config vars](https://devcenter.heroku.com/articles/config-vars),
[Render environment variables](https://render.com/docs/configure-environment-variables),
[Railway variables](https://docs.railway.com/variables),
[Vercel environment variables](https://vercel.com/docs/environment-variables),
[Docker Compose restart](https://docs.docker.com/reference/cli/docker/compose/restart/),
[Kubernetes ConfigMaps](https://kubernetes.io/docs/concepts/configuration/configmap/).

## Related

- [Undo a bad environment variable change](/articles/undo-bad-environment-variable-change)
- [Fail CI when a production secret is missing](/articles/fail-ci-when-production-secret-is-missing)
- [What belongs in a .env file](/articles/env-file)
