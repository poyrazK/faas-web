**With `gregale dev` you edit code on your laptop and it runs on a Linux server in the cloud.
There is no Docker Desktop to install.** You save a file, and a few seconds later the change is
live at an HTTPS address. When you stop working, the environment goes away by itself.

This feature reaches accounts one by one, so it may not be on for yours yet. `gregale dev`
tells you if it isn't. `gregale dev --local` works without it.

We used it on December 31, 2026, with a small Express app on a Mac:

| What we did                          | What happened                                                      |
| ------------------------------------ | ------------------------------------------------------------------ |
| Ran `gregale dev` for the first time | The app answered after 27 seconds, from Linux on `x64`             |
| Saved a change, five times           | Live after 3.3 to 5.5 seconds                                      |
| Saved a typing mistake               | The page answered `502`. The log showed the error                  |
| Fixed it                             | Back after 2.6 seconds, for a moment with the very first version   |
| Read a variable that we hadn't set   | It stopped before the build and named the variable: `DATABASE_URL` |
| Ran `gregale dev --stop`             | Everything was gone after a second                                 |

## Start

```sh
cd my-api
gregale dev
```

Gregale looks at your project and finds the command for development, such as `npm run dev`. It
prints two addresses: one on the internet, which is private, and `http://localhost:8788`, where you
are signed in already. Use the second one in your browser. Then edit as usual, in your own editor.

```text
Development mode: hot reload (detected); command: npm run dev
Developer environment: https://dev-my-api-….gregale.app
Open in a browser: http://localhost:8788 (signed in as you)
watching for changes
```

Only the first start builds an image. After that, Gregale sends the changed files. One small edit
was 307 bytes in our test.

## Why not just run it on the laptop?

Often you should. A plain `npm run dev` is the fastest way there is, and it works on a train. A
remote environment helps in four cases:

- **Your Mac has another processor than the server.** Apple laptops use ARM, and most servers use
  x64. A library with compiled parts can work on one and fail on the other. Docker Desktop can
  imitate x64, but it is slow at it.
- **Somebody has to reach your app.** A payment provider that calls a webhook, or a login that sends
  people back to your site, needs a real HTTPS address.
- **The laptop is small or locked.** Docker Desktop needs memory and admin rights, and larger
  companies need [a paid plan](https://www.docker.com/pricing/) for it.
- **"It works on my machine" keeps happening.** Here, development uses the same kind of machine as
  production.

## With a database

On Hobby and higher, one more word gives you a Postgres that belongs to this environment:

```sh
gregale dev --postgres
```

Your app finds it in `DATABASE_URL`. Stopping the environment deletes it, and Gregale asks before
it does. We didn't test this part for the guide. Everybody on a team can start with the same
settings if you [save them in the project](/docs/dev).

## How long it lives

The time starts again with every change that you save:

| Plan      | Environments at a time | Lives after the last change |
| --------- | ---------------------: | --------------------------: |
| **Free**  |                      1 |              up to 24 hours |
| **Hobby** |                      2 |              up to 72 hours |
| **Pro**   |                      5 |             up to 168 hours |
| **Scale** |                     10 |             up to 336 hours |

24 hours is the normal setting on every plan. These environments don't count as apps of your plan.
You do pay for the time they run, like for an app, and they sleep when nobody uses them.
`gregale dev list` shows what you have, and `gregale dev info` shows when it ends.

## When it is slow or fails

`gregale dev history` lists each save with its time. In our test, half of them took 3.1 seconds or
less. If one takes much longer, you probably changed a dependency, and Gregale builds a new image.

Hot reload works by itself for Node.js and Python. For another language, name the command with
`--watch-command`. To see the app exactly as it would run in production, use
`gregale dev --watch=false`.

## Other ways without Docker Desktop

- **[Colima](https://github.com/abiosoft/colima), [Podman](https://podman.io) or
  [OrbStack](https://orbstack.dev)** run containers on your laptop. Choose one of them if you need
  containers and want to work offline.
- **[GitHub Codespaces](https://github.com/features/codespaces)** moves the editor to the cloud as
  well. That is good for a team that wants the same tools for everybody.
- **[A preview for each pull request](/articles/preview-environments)** is enough if you only want
  to show finished work.
- **`gregale dev --local`** starts your app on your own machine with Gregale's settings.

## Related

- [Deploy a Docker image without Docker on your laptop](/articles/deploy-docker-container-scale-to-zero-no-rewrite)
- [Docs: `gregale dev`](/docs/dev)
- [Plans and prices](/pricing)
