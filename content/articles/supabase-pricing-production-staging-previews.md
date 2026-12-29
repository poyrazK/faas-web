**A Supabase organization on the Pro plan pays the $25 plan fee once, then
compute for every project and every branch by the hour. With traffic held
fixed, the line item that moves the bill is how long preview branches stay
open, not production. In our dated model, production on Small compute,
staging on Micro and ten 3-day preview branches came to $51.03 a month. With
ten previews open all month, the same organization paid $139.46, and the
previews alone were $98.11.**

| Line item, Pro plan                    | 10 previews, 3 days each | 10 previews open all month |
| -------------------------------------- | ------------------------ | -------------------------- |
| Pro plan fee                           | $25.00                   | $25.00                     |
| Production compute, Small, 730 h       | $15.04                   | $15.04                     |
| Staging compute, Micro, 730 h          | $9.81                    | $9.81                      |
| Preview branch compute, Micro          | $9.68 (720 h)            | $98.11 (7,300 h)           |
| Production disk, 20 GB (8 GB included) | $1.50                    | $1.50                      |
| Egress, inside the 250 GB quota        | $0                       | $0                         |
| Compute credits                        | −$10.00                  | −$10.00                    |
| **Total**                              | **$51.03**               | **$139.46**                |

## The workload

One production app with steady traffic, held fixed in every scenario:

- **Production:** one project on Small compute, a 20 GB disk, egress under
  the organization's quota.
- **Staging:** a persistent branch on Micro compute, running all month.
  Supabase recommends persistent branches for staging; a separate Micro
  project costs the same compute.
- **Previews:** one preview branch per pull request, on the default Micro
  size, 10 a month. Supabase deletes a preview branch when its pull request
  is merged or closed, so its lifetime is the pull request's.

Rates checked 20 December 2026 on [Supabase
pricing](https://supabase.com/pricing) and its usage pages for
[compute](https://supabase.com/docs/guides/platform/manage-your-usage/compute),
[branching](https://supabase.com/docs/guides/platform/manage-your-usage/branching)
and [disk size](https://supabase.com/docs/guides/platform/manage-your-usage/disk-size):
Pro from $25 a month with $10 of compute credits; Micro $0.01344 an hour
(about $10 a month); Small $0.0206 an hour (about $15); compute billed per
project and per branch, in whole hours; 8 GB of disk included per project,
then $0.125 per GB-month; 250 GB of egress per organization. We left out
Auth past 100,000 monthly users, storage files, image transformations, log
drains and taxes.

## Why previews move the bill

### Every branch is its own instance

A Supabase branch runs its own database, with its own compute hours, shown
on the invoice as branching compute hours. There is no fixed fee per branch;
a Micro branch costs $0.01344 for every hour it exists. Ten pull requests
that each stay open 3 days add 720 hours, $9.68. Ten long-lived pull
requests add 7,300 hours, $98.11, more than production and staging
together.

### The plan fee is fixed; projects are not

The $25 fee covers the organization, and the $10 credit covers one Micro
instance. Every further project or persistent branch adds its compute: each
Micro one is $9.81 a month. Splitting the same traffic across three projects,
one per service, adds $19.62 without changing a request.

### Production is the smallest variable

Moving production from Small to Medium, $0.0822 an hour, adds $44.97 a
month. That is a real decision, but it follows load; preview hours follow
how your team works.

## Sensitivity: the Team plan

Team starts at $599 a month for SSO, backup control and compliance reports,
with the same per-hour compute. For the light scenario that means about
$625 instead of $51; the plan fee, not usage, is the difference.

## Verify it

On the organization's usage page, read Compute Hours and Branching Compute
Hours for last month, and list branches older than their pull requests. If
the branching hours exceed your production hours, close or merge stale pull
requests first.

## On Gregale

On Gregale (we run it), a [managed Postgres
database](/articles/managed-postgres-pricing-compared) is part of the app
plan: Pro at $30 a month includes 3 databases, 5 GiB of pooled storage and
75 compute hours, and a database suspends after 2 minutes idle. Branches
with a time to live of 7 days or less, such as `gregale postgres branch
orders pr-42 --ttl 2h`, don't count toward the database limit; Pro allows 5
at once, and they expire on their own. Supabase bundles Auth,
Realtime and Storage APIs with each project, so compare the services you
would actually use.

Related: [Supabase egress: which downloads drive it](/articles/supabase-egress-which-downloads-drive-bill),
[test a migration on a branch with a TTL](/articles/test-migration-postgres-branch-ttl) and
[FastAPI previews with Supabase branches](/articles/host-python-fastapi-with-supabase#give-each-pull-request-its-own-supabase-branch).
Comparing platforms: [Supabase vs Neon for previews](/articles/supabase-vs-neon-pull-request-previews),
[Supabase vs AWS](/articles/supabase-vs-aws-small-saas) and
[self-hosted Supabase vs Cloud](/articles/self-hosted-supabase-vs-cloud).

Sources: Supabase's pricing and usage documentation linked above, checked 20
December 2026; the model described above.
