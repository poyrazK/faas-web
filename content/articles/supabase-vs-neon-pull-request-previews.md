**Choose Supabase when a preview needs the whole backend: its branch is a
separate project with its own database, Auth, Storage, Realtime and Edge
Functions, built from your migrations and a seed file, and deleted when the
pull request closes. Choose Neon when a preview needs realistic rows and
existing test accounts: its branch copies data and Auth users from the
parent in one step. For ten pull requests a month, each open five days, our
model came to $41.13 on Supabase Pro and $24.79 on Neon Launch.**

| Stage of a pull request   | Supabase branch                                   | Neon branch                                                  |
| ------------------------- | ------------------------------------------------- | ------------------------------------------------------------ |
| Opened                    | New project from the Git branch's config          | Copy-on-write copy of the parent branch                      |
| Rows in the database      | None by default; `seed.sql` fills it              | The parent's data                                            |
| Test accounts             | None; create them in the seed step                | The parent's users, organizations and Auth settings          |
| Auth address and sessions | Own Auth URL and keys                             | Own Auth URL; testers sign in again                          |
| Server code               | Edge Functions deploy with the branch             | Your own backend, deployed per preview by your host          |
| Merged or closed          | Branch deleted automatically                      | Deleted by your CI, the Vercel integration, or an expiration |
| Billing while idle        | $0.01344 an hour for a Micro branch until deleted | Compute stops after 5 idle minutes                           |

## What we compared

We followed one pull request through both products' documentation, from
opening to cleanup, then priced ten of them. Documentation and prices were
read on 22 December 2026. We didn't create projects on either service, so
the table describes documented behavior, not a timed run.

## Why seed data decides it

### Supabase starts empty on purpose

A Supabase preview branch runs your migrations in order, then `seed.sql`. No
production row reaches it unless you turn on the option to include data. That
keeps customer data out of previews and proves that your migrations work from
zero. The cost is upkeep: a seed that nobody maintains produces a preview
where every page is empty.

One migration detail to know first: branch migrations run inside a
transaction, so `create index concurrently` fails there.

### Neon starts full

A Neon branch shares the parent's storage and records only changes, so a
large database is available at once. Neon Auth data lives in the same
database, so users, organizations and settings come along too. If the parent
is production, the preview now holds real customers' names and email
addresses. Branch from a staging database with synthetic accounts unless your
policy allows that.

## Why Auth needs its own check

Both products give each branch its own Auth address. Three settings break
previews most often:

- **Redirect addresses.** The preview's web address must be allowed in the
  branch's Auth settings. Neon sets trusted domains per branch. Supabase
  takes them from `config.toml` or a wildcard in the allow list.
- **Provider secrets.** Supabase fills OAuth secrets with placeholders on a
  new branch, so Google sign-in fails until you set branch secrets. Password
  sign-in with a seeded account works without them.
- **Sessions.** A session from staging isn't valid on a branch in either
  product. Sign in again and plan for that in automated tests.

## Why cleanup changes the bill

The matched workload: production on 1 GB of memory all month, 8 GB of data,
and ten pull requests, each open 120 hours and actively used for 10 of them.

| Monthly line             | Supabase Pro  | Neon Launch |
| ------------------------ | ------------- | ----------- |
| Plan fee                 | $25.00        | $0          |
| Production compute, 1 GB | $0 (credit)   | $19.34      |
| Storage, 8 GB            | $0 (included) | $2.80       |
| Ten previews             | $16.13        | $2.65       |
| **Total**                | **$41.13**    | **$24.79**  |

Supabase bills every hour a branch exists: 10 × 120 h × $0.01344. The Pro
plan's $10 compute credit and its spend cap don't apply to branches. Neon
bills compute only while the branch is awake: 10 × 10 h × 0.25 CU × $0.106.

The result flips if something keeps Neon branches awake. With a health check
polling all 120 hours, the previews cost $31.80 and the total is $53.94. We
left out storage for changed rows on Neon branches, egress and Vercel.

A forgotten branch is the other risk. One Supabase Micro branch left open for
30 days adds $9.68. On Neon, set an expiration of up to 30 days when you
create the branch, because there is no default. With the Vercel integration,
branches go when Vercel deletes the deployment, and its default retention is
six months.

## Which to pick

- **Supabase** if the app uses Supabase Auth, Storage or Realtime through
  its client library, or if previews must never contain copied data.
- **Neon** if the app has its own backend, the database is large, or bugs
  depend on realistic rows.
- **Either** if you already have good seed data and few open pull requests;
  $16 a month shouldn't decide the platform.

## Verify it

Open a test pull request that adds a column and a page that reads it. Check
that a seeded user can sign in, that the page shows data, and that the
branch is gone an hour after you close the pull request. Then open the
provider's branch list and look for older leftovers.

## On Gregale

Gregale (we run it) sits closer to Neon here: a [managed Postgres
branch](/docs/postgres-branch-per-pr) copies the parent's data, and
`gregale postgres branch orders pr-42 --ttl 2h` deletes it on its own. Pro at
$30 a month allows five branches at once, outside the three-database limit.
Two limits matter for this decision. Built-in pull request previews can't own
a managed Postgres binding, so you run a separate review app per pull request
from CI. And a branch covers the database only; files need their own test
bucket.

Related: [Supabase pricing for staging and previews](/articles/supabase-pricing-production-staging-previews),
[Neon alternatives](/articles/neon-alternatives) and
[a FastAPI preview with a Supabase branch](/articles/host-python-fastapi-with-supabase#give-each-pull-request-its-own-supabase-branch).

Sources: [Supabase branching](https://supabase.com/docs/guides/deployment/branching)
and [branching usage](https://supabase.com/docs/guides/platform/manage-your-usage/branching);
[Neon plans](https://neon.com/docs/introduction/plans) and
[branch expiration](https://neon.com/docs/guides/branch-expiration).
