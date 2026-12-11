**A deployment alias gives one exact deployment a stable URL of its own,
which keeps serving that deployment after newer ones go live.** On Gregale,
`gregale release alias set` names a deployment, such as `candidate` or
`last-good`, and returns a hostname for it. Use it to test a release
candidate on a real URL, to give a reviewer a link that will not change
under them, or to keep yesterday's version reachable for a side-by-side
check. Moving the alias to another deployment is one command. Aliases are in
beta on every plan, Free included. This page shows the commands, a
production run, and how Cloud Run tags and Vercel deployment URLs compare.

## Name a deployment

```sh
gregale release list --app my-api
gregale release alias set --app my-api --name candidate --release v44
gregale release alias list --app my-api
gregale release alias delete --app my-api --name candidate
```

`set` prints the alias's URL, `https://tag-<name>-<app id>.gregale.app`.
Running `set` again with the same name moves the alias to another
deployment; `delete` removes the alias, not the deployment.

- An alias can point only at a live or in-progress deployment. To alias an
  older one, roll back to it or redeploy it first.
- While an alias exists, its deployment's build is kept, so the URL keeps
  working after the deployment is superseded.
- `--release` takes a version such as `v44` or a deployment id from
  `gregale release list`.

## Verified on Gregale, December 8, 2026

The test app was a Node.js function with four deployments, v1 to v4, where
v4 changed what the root route returns.

- **Superseded deployments are refused.** Pointing an alias at v2, which v3
  had replaced, failed with:

```text
deployment v2 is superseded; an alias can point only at a live or
in-progress deployment (roll back to it or redeploy it first)
```

- **Alias created.** Pointing `candidate` at v3, the live deployment,
  printed `Alias candidate now points to v3` and its URL.
  `release alias list` showed the name, revision, deployment and URL.
- **After a new release.** Once v4 was deployed and promoted, the app's
  main URL returned v4's response (`{"build":"v4-new-pricing"}`), and the
  alias URL still returned v3's.

## What to use it for

- **Test before promoting.** Point `candidate` at an in-progress deployment
  and run your checks against its URL while production traffic stays on the
  live one.
- **Compare old and new.** Point `previous` at the live deployment before
  you ship, then compare responses from both URLs after the release.
- **Share a fixed link.** A reviewer, a client or a webhook provider gets a
  URL that stays on one build until you move it.

For splitting real traffic between two deployments, use a
[canary deploy](/articles/canary-deploys) instead. An alias only adds a URL;
it does not move any of the main URL's traffic.

## How other hosts give a deployment its own URL

Checked on each host's own pages on December 8, 2026:

| Host      | Stable URL for one deployment                                                                                                                                       |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gregale   | Named aliases you set and move with `gregale release alias`; 5 to 50 per app by plan                                                                                |
| Cloud Run | Revision tags: `gcloud run deploy --no-traffic --tag TAG_NAME` gives the revision its own URL to test before migrating traffic to it                                |
| Vercel    | Every deployment gets a unique generated URL, kept as long as the deployment retention policy allows; a Git branch URL follows the latest deployment of that branch |

Vercel's generated URLs are public by default; deployment protection can
make them private. Cloud Run tags and Gregale aliases are names you choose,
so the URL can stay the same while you move it to another deployment.

## Limits

| Plan  | Aliases per app |
| ----- | --------------: |
| Free  |               5 |
| Hobby |              10 |
| Pro   |              25 |
| Scale |              50 |

- Setting a new alias above the limit fails with 403
  `plan_limit_deployment_aliases`, which reports the limit and the current
  count. Moving an existing alias always works, so delete one to make room.
- An alias cannot point at a superseded, failed or deleted deployment.
- Each alias keeps its deployment's build until the alias is deleted or
  moved.

## Sources

Gregale facts come from the production run above, `gregale release alias`
help in CLI rc.398 and the
[deploy from GitHub docs](/docs/deploy-from-github#deployment-aliases).
Other hosts, checked December 8, 2026:
[Cloud Run rollouts, rollbacks and traffic migration](https://cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration),
[Vercel generated URLs](https://vercel.com/docs/deployments/generated-urls).
