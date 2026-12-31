**Build once, test that build in staging, and then move the same build to production. On Gregale
that is one command, and in our test it took one second.** Nothing is built again, so production
can't get a different version of a library than the one you tested. Production keeps its own
passwords and settings.

We tested it in production on December 31, 2026, with a small web shop. A program loaded the page
again and again while we worked:

| What we did                                   | Time | What visitors of production saw                              |
| --------------------------------------------- | ---: | ------------------------------------------------------------ |
| Deployed version 2 to staging                 | 26 s | Version 1, no change                                         |
| Promoted staging to production                |  1 s | Version 2. 60 of 60 requests were answered                   |
| Compared the two builds                       |      | The same image, down to the last byte (same `sha256`)        |
| Looked at the payment key and the log setting |      | Production still had its own. Nothing came over from staging |
| Went back                                     |  1 s | Version 1 again. 30 of 30 requests were answered             |

Environments and promotions are in beta on Hobby, Pro and Scale.

## Set it up

Your app has to be part of a project. One service is enough:

```bash
gregale deploy --project --name shop
gregale environment create shop staging --from production
```

The second command copies the settings of production. Change what must be different in staging,
before the first deploy there:

```bash
gregale environment env set shop staging LOG_LEVEL=debug --plain
gregale environment env set shop staging PAYMENT_KEY=sk_test_...
```

**The payment key matters.** A copy of production also has the keys of production. If you forget
this line, a test order in staging charges a real card.

## Ship a version

```bash
gregale deploy --project --env staging
```

This builds your code and prints the address of staging. Test there. Then look at what would
change, and move it:

```bash
gregale environment diff shop --from staging --to production
gregale environment promote shop --from staging --to production --wait
```

In our test, the first command showed two things: a new release for the app, and that `LOG_LEVEL`
is `debug` in one place and `info` in the other. That second line is only information. A setting
that you add in staging doesn't go along with the build, so add it to production first.

## Go back

```bash
gregale environment history shop production
gregale environment rollback shop PROMOTION_ID --to production --yes
```

The first command prints the id. Each service returns to the version it had before. Your data
doesn't: if the new version changed a table, read
[how to go back after a bad migration](/articles/rollback-code-and-database).

## Why not just merge the branch?

Many teams have a `staging` branch and a `main` branch, and the platform builds each of them. It
works most of the time. The two builds can still differ, with the same code:

- a library without a fixed version got an update in between
- the base image, such as `node:22`, points to a newer one today
- a setting that is used during the build has another value

Then production runs something that nobody has tested. Heroku has solved this for years with
[pipelines](https://devcenter.heroku.com/articles/pipelines), which move a finished build to the
next stage. If your platform builds for each branch, fix the versions of your libraries and name
the base image by its digest.

## What a promotion doesn't do

- **It doesn't run your migration.** If a service has a release command, Gregale refuses the
  promotion and names the service. Run the migration on production yourself, then repeat with
  `--skip-release-command`.
- **It doesn't test your app.** Gregale checks that the right build is live. It sends no request
  to your pages. Open them yourself, or
  [let a script do it](/articles/verify-production-deployment).
- **It doesn't go out in small steps.** All visitors get the new version. To begin with a few,
  use [a canary release](/articles/canary-deploys) without a promotion.
- **`--yes` is your approval.** Production is protected from the start, so a promotion needs a
  person's yes. We were signed in as the owner, and `--yes` counted as that. According to our
  docs, a key for a pipeline can't give it. To ask a second person, see
  [approvals for releases](/articles/deploy-freezes-release-approvals-schedules).

The options `--sync-config`, `--verify` and `--migrate` move settings, check the health of the new
version first, or run a migration. They are in preview, and most accounts can't use them yet. In
our project, `--sync-config` was refused with the reason.

## What it costs

Staging runs the same services a second time, and you pay for the time they run. An app that
nobody opens sleeps, so a staging that you use for one hour a day costs about that hour. A copy of
a database counts toward the databases in your plan, and Hobby includes one. See
[pricing](/pricing).

## Related

- [A preview for each pull request](/articles/preview-environments), before anything reaches
  staging
- [Release several services in one step](/articles/atomic-multi-service-releases)
- Docs: [environments](/docs/project-environments) and [promotion](/docs/environment-promotion)
