**You can deploy from GitHub Actions without giving GitHub a key.** On Gregale the workflow
proves who it is with a short-lived token that GitHub makes for each run. There is nothing
to store, nothing to renew, and nothing that somebody could copy out of your repository.

We set it up on a private repository on December 26, 2026:

| What we pushed                       | What happened                                                                                                       |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| The app and the workflow             | The tests passed, and the app was deployed. GitHub still marked the run as failed. [Two edits](#set-it-up) fix that |
| A price change that made a test fail | The test run went red. The deploy was skipped, and the live price stayed                                            |
| A new price, with the two edits      | The tests passed. The deploy took 39 seconds, and the run was green                                                 |
| An older push that finished late     | Skipped, because a newer one was already there                                                                      |

No key was stored in the repository at any point.

## Why the usual way is risky

Most guides tell you to create an API key and paste it into the repository's secrets. It
works on the first day. After that, the key sits there for years. Everybody who may change a
workflow can print it, and so can an action that you installed from somebody else. It also
works from any computer, not only from GitHub.

GitHub can do better. It gives every run a signed note that says "this is the repository
acme/my-api, on the branch main, at this commit". Gregale checks the signature, looks up
which app belongs to that repository, and gives the run a permission that ends after a few
minutes. A workflow in another repository gets nothing.

## Set it up

Connect GitHub once. This opens the browser, where you choose the repositories that Gregale
may see:

```bash
gregale github connect
```

Then, in your repository, write the workflow. `CI` is the name of your test workflow:

```bash
gregale github setup my-api --repo acme/my-api --wait-for CI
```

It creates `.github/workflows/gregale.yml`. This is the part that matters:

```yaml
on:
  workflow_run:
    workflows: ['CI']
    types: [completed]
    branches: ['main']

jobs:
  deploy:
    runs-on: ubuntu-22.04
    permissions:
      contents: read
      checks: write # shows the result next to the commit
      id-token: write # lets GitHub make the short-lived token
    steps:
      - uses: gregale-dev/deploy-gregale@v1
        with:
          app: my-api
          ref: ${{ github.event.workflow_run.head_sha }}
```

**Change two things in the file before you commit.** We ran into both in our test:

- The `uses:` line. The command currently writes an older version of our action there. It
  deploys your app, but then marks the run as failed. Put `gregale-dev/deploy-gregale@v1`
  there, as above, which is the version from the
  [GitHub Marketplace](https://github.com/marketplace/actions/deploy-to-gregale).
- The two lines with `env:` and `GREGALE_TRACK_CI_GATE`. Delete them. With them, the deploy
  from our private repository was refused.

Commit the file and push. From then on, a push to `main` is deployed after its tests have
passed.

## What gets deployed, and what doesn't

| Event                                    | Deployed?                                                  |
| ---------------------------------------- | ---------------------------------------------------------- |
| Push to `main`, tests pass               | Yes                                                        |
| Push to `main`, a test fails             | No. The live version stays                                 |
| Pull request, also from a fork           | No. It can get a [preview](/articles/preview-environments) |
| Two pushes, and the older one ends later | The older one is skipped                                   |
| A version tag, or a run that you start   | Yes, at once                                               |

The new version doesn't get all visitors immediately. It starts with 1% of requests and goes
up while it stays healthy, as after [every deploy on Gregale](/articles/canary-deploys). Your
tests catch the mistakes you thought of, and the slow start catches some of the others.

## GitLab, CircleCI and others

These sign in with a token that you store. It belongs to one app:

```bash
gregale app deploy-token create --app my-api --label gitlab
```

You see it once. Save it as `GREGALE_TOKEN` in your CI and run
`gregale deploy --name my-api --wait`. It ends after 90 days by default.

We tested on November 28 what such a token can do. It deployed its own app in 43 seconds. It
could not see another app, list your apps or delete its own. After we deleted the token, the
next deploy was refused.

## Compared with other hosts

| Host                 | Deploying from GitHub Actions                                                           |
| -------------------- | --------------------------------------------------------------------------------------- |
| **Gregale**          | No stored key. GitHub's own token, only from the connected repository                   |
| **Google Cloud Run** | No stored key with Workload Identity Federation, which Google recommends over key files |
| **Fly.io**           | A stored token. Valid for 20 years unless you choose a shorter time                     |
| **Railway**          | A stored project token, limited to one environment                                      |
| **Render**           | A secret address. Whoever knows it can start a deploy                                   |
| **Vercel**           | A stored access token, for deploys from your own workflow                               |

Checked against each vendor's public documentation on December 26, 2026:
[Google's action](https://github.com/google-github-actions/auth),
[Fly.io tokens](https://fly.io/docs/security/tokens/),
[Railway API tokens](https://docs.railway.com/integrations/api),
[Render deploy hooks](https://render.com/docs/deploy-hooks),
[Vercel with GitHub Actions](https://vercel.com/kb/guide/how-can-i-use-github-actions-with-vercel).
Railway, Render and Vercel can also deploy each push by themselves, without a workflow, and
so can Gregale.

It costs nothing extra on any plan: Free, Hobby ($10 a month), Pro ($30) or Scale ($99). More
options, such as branches for staging
and required checks, are in [Deploy after CI](/docs/github-deploy-after-ci). To see how a bad
version is stopped after it is live, read
[rolling back after a failed test](/articles/github-actions-rollback-after-failed-smoke-test).
