**No single product replaces every part of Supabase and keeps your Postgres
schema, so choose by the service you want to change. Appwrite is the closest
hosted bundle. Neon keeps Postgres and adds login, files and functions.
Firebase is the strongest for offline mobile apps. If one service is the
problem, keep the database and replace only that. For a 10,000-user startup
app we priced the bundles at $25 to $28 a month, and a stack of separate
services at $82.**

| If you use            | Moving it means                                          | Reasonable replacements                     |
| --------------------- | -------------------------------------------------------- | ------------------------------------------- |
| Database and policies | `pg_dump`, plus rewriting policies that use `auth.uid()` | Neon, RDS, Railway, any managed Postgres    |
| Data API              | New endpoints, or another PostgREST host                 | Your own API, Neon Data API, PostgREST      |
| Auth                  | Users and password hashes move; sessions don't           | Clerk, Better Auth, Neon Auth, Cognito      |
| Storage               | Copy files, then update every saved link                 | S3, Cloudflare R2, any S3-compatible bucket |
| Realtime              | New client code and channel permissions                  | Ably, Pusher, your own WebSocket server     |
| Edge Functions        | Port from Deno; reset secrets and schedules              | Cloudflare Workers, Lambda, containers      |

## What we compared

We listed what each Supabase service would need during a move, using vendor
documentation and prices read on 22 December 2026. We didn't migrate a live
project for this article.

The priced workload has 10,000 monthly users, an 8 GB database, 50 GB of
files, 200 GB of downloads, 500 people connected at peak and 5 million live
messages. Each user reads 600 rows a month.

## What a complete stack costs

| Stack                                                      | Per month | Per 1,000 users |
| ---------------------------------------------------------- | --------- | --------------- |
| Supabase Pro                                               | $25.00    | $2.50           |
| Appwrite Pro                                               | $27.58    | $2.76           |
| Neon Launch, S3, Clerk Hobby, Pusher Startup, $10 API host | $82.29    | $8.23           |
| The same without a realtime service                        | $33.29    | $3.33           |

Neon's line is 1 GB of memory all month plus 8 GB of storage, $22.14. S3
storage is $1.15, with downloads through CloudFront's free 1 TB. Clerk has no
charge under 50,000 retained users. Pusher's Startup plan is $49 for 500
connections and a million messages a day.

So price is rarely a reason to leave at this size. The usual reasons are a
missing feature, a data-location rule, a framework that already covers half
of it, or the pause on free projects.

## Why each part moves differently

### Sessions don't survive

Supabase stores bcrypt password hashes in your own database, so you can
export them, and Clerk, Better Auth and Appwrite accept them. People keep
their passwords. They still sign in again, because the new service signs its
own tokens. Google or GitHub users reconnect through the provider. Better
Auth's guide leaves two-factor settings and row-level security for you to
move by hand.

### Links are stored in your rows

Public Storage links contain the project's hostname. If your tables hold
complete URLs, moving files means rewriting rows. Store the file's path and
build the URL in code, before you migrate.

### Realtime delivery has different promises

Supabase doesn't keep row changes for clients that were offline. Broadcast
messages can be stored for up to 72 hours and replayed on private channels,
if the sender asks for it. If you use that, look for history or resume in a
replacement. If your code refetches after a reconnect, any of them works.

### Functions are the easiest part

Edge Functions use web-standard requests, so most handlers port in an hour
each. `Deno.*` calls, `npm:` imports and scheduled runs need attention.

## Partial migration: keep the database

This is the option teams overlook. The database is the hardest part to move
and rarely the reason for leaving.

1. Name the one service that causes the problem.
2. Run its replacement next to Supabase for new users or new files.
3. Point the code at it behind one interface, then backfill.
4. Leave the rest alone.

Clerk works this way officially: Supabase accepts its tokens as a
third-party provider. A separate API works too, over the normal connection
string.

## Which to pick

- **Appwrite:** a similar bundle with a different database API. Expect to
  redesign queries, since joins and SQL functions don't carry over.
- **Firebase:** mobile first, offline first, document data.
- **Neon:** Postgres with branches that include data, for teams with a
  backend.
- **Nhost:** Postgres with GraphQL, from $25 a month.
- **PocketBase:** one small server with SQLite. Its own documentation advises
  against production-critical use before version 1.0.
- **Self-hosted Supabase:** the same product, operated by you.
- **Stay** when three or more of its services do their job.

## Verify it

Before committing, move ten real users to the candidate in a test
environment. Sign in with an existing password, open an old file link, change
a row on one device and watch another, and run your most complex policy.
Write down what needed code.

## On Gregale

Gregale (we run it) replaces part of the list. The [Data
API](/docs/data-api-compatibility), in beta, runs `supabase-js` database and
storage calls against managed Postgres, and `gregale data-api move supabase`
copies tables, rows and policies, then lists what needs a manual step.
Functions become Gregale functions or containers. It doesn't replace image
transformations or broadcast channels, and you keep a separate login
provider. It fits when you want your own backend code and database in one
place, on Pro at $30 a month. If you use most of Supabase, staying is simpler.

We ran `supabase-js` against it in production and tried to read and forge
another user's rows: [the setup and the
results](/articles/postgres-rest-api-row-level-security).

Related: [Gregale vs Supabase](/vs/supabase), [Neon alternatives](/articles/neon-alternatives),
[when a team needs Supabase beyond Postgres](/articles/supabase-vs-postgres) and
[Pusher and Ably alternatives](/articles/pusher-ably-alternatives-websockets-scale-to-zero).

Sources: pricing pages of [Supabase](https://supabase.com/pricing),
[Appwrite](https://appwrite.io/pricing), [Neon](https://neon.com/pricing),
[Clerk](https://clerk.com/pricing) and
[Pusher](https://pusher.com/channels/pricing/); [Better Auth's Supabase
guide](https://www.better-auth.com/docs/guides/supabase-migration-guide);
[Supabase auth migration](https://supabase.com/docs/guides/troubleshooting/migrating-auth-users-between-projects).
