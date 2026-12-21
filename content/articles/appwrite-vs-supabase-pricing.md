**Appwrite Pro and Supabase Pro both start at $25 a month, and for the same
app they stay close until downloads grow. In our model both cost $25 at 1,000
users. At 10,000 users Supabase is $31.00 and Appwrite $27.58. At 50,000
users Supabase is $93.19 if most downloads come from its cache, or $235.69 if
none do, against $120.58 for Appwrite. Supabase bills by data size and
Appwrite also bills by row read, so your query style can change the winner.**

| Monthly users | Rows read   | Downloads | Supabase Pro, 90% cached | Supabase Pro, uncached | Appwrite Pro |
| ------------- | ----------- | --------- | ------------------------ | ---------------------- | ------------ |
| 1,000         | 0.6 million | 50 GB     | $25.00                   | $25.00                 | $25.00       |
| 10,000        | 6 million   | 500 GB    | $31.00                   | $47.50                 | $27.58       |
| 50,000        | 30 million  | 2,500 GB  | $93.19                   | $235.69                | $120.58      |

## What we modeled

Each user, every month, reads 600 rows, writes 30, stores 5 MB of files and
downloads 50 MB. Both sides get the same numbers. Supabase runs on Micro
compute, and on Small at 50,000 users. Prices were read on 22 December 2026.
Email, phone codes, function time and taxes are left out. This is a price
model; we didn't load-test either service.

## Why the totals separate

### Downloads decide most of it

| At 50,000 users     | Supabase Pro                        | Appwrite Pro   |
| ------------------- | ----------------------------------- | -------------- |
| Downloads included  | 250 GB, plus 250 GB served by cache | 2,000 GB       |
| Then                | $0.09 per GB, or $0.03 from cache   | $15 per 100 GB |
| Charge in our model | $60.00                              | $75.00         |

Appwrite's allowance is four times larger, so it wins for an app with 500 GB
to 2 TB of downloads. Past that, its $0.15 per GB is higher than either
Supabase rate. A mostly cached app already costs less on Supabase in our
50,000-user row; an uncached one doesn't until about 4.6 TB.

### Rows read are a unit only Appwrite bills

Appwrite counts each row a query returns. A list of 50 rows is 50 reads, and
an empty result is one. 30 million reads cost $16.98 after the included 1.75
million. If each user reads 3,000 rows a month, that line becomes $88.98. On
Supabase the same queries have no fee per row, but heavy ones may need larger
compute: Medium is $60 a month.

### Users matter less than expected

Supabase Pro includes 100,000 monthly users, then $0.00325 each. Appwrite Pro
includes 200,000, then $3 per 1,000. Neither limit is reached here.

### Projects and extras

- A second Supabase project adds its compute, about $10 a month. A second
  Appwrite project adds $15.
- Customer single sign-on is $0.015 per user on Supabase after 50. On
  Appwrite it is a $150 monthly add-on per project.
- Point-in-time recovery is $100 a month on Supabase. Both include daily
  backups for seven days.

## An unbundled stack, for context

At 10,000 users, separate services come to about $33 a month: Neon at $22.14
for 1 GB of memory and 8 GB of data, S3 at $1.15, Clerk at no charge below
50,000 retained users, and about $10 for an API host. That isn't lower than
either bundle once you add the hours to connect them. It becomes sensible
when you already have an API.

## Can you leave with your users?

Check this before price, because it decides how expensive a mistake is.

| Question                          | Supabase                      | Appwrite                                   |
| --------------------------------- | ----------------------------- | ------------------------------------------ |
| Can you export password hashes?   | Yes, from `auth.users` by SQL | Yes, the Users API returns hash and method |
| Can you import existing hashes?   | Yes, by SQL                   | Yes, bcrypt, Argon2 and others             |
| Do Google or GitHub users move?   | They sign in again            | Not moved by its Supabase import           |
| Does the database move elsewhere? | `pg_dump` to any Postgres     | Export through the API, then remodel       |

Appwrite's importer copies tables, users and files from Supabase. It doesn't
carry over Postgres functions, advanced indexes or scheduled jobs.

## Which to pick

- **Supabase** if you want SQL, joins and Postgres extensions, or if a list
  screen returns many rows.
- **Appwrite** if downloads are between 500 GB and 2 TB a month, if several
  runtimes for functions matter, or if you prefer its console and SDKs.
- **Either**, below 5,000 users. Both cost $25, so choose the database model.

Both free plans pause inactive projects after a week, so price a production
app on Pro.

## Verify it

Take one week from your current app: rows returned by the ten busiest
queries, and gigabytes downloaded. Multiply by 4.3, divide by active users,
and replace 600 rows and 50 MB in the model. Check the cache hit rate in
Supabase's usage page, because it moved our largest total by $142.50.

## On Gregale

Gregale (we run it) prices running time and storage instead of rows or
users. Pro is $30 a month with 1,000 GB-RAM-hours, 500 GiB of traffic from
apps, 50 GiB of object storage and managed Postgres with 5 GiB. It is an app
platform with a database, not a full bundle: you choose the login provider
and write the API. At 50,000 users with a database busy all day, the 75
included compute hours wouldn't cover it, so price that part before
comparing.

Related: [which Supabase downloads drive the bill](/articles/supabase-egress-which-downloads-drive-bill),
[Supabase alternatives by service](/articles/supabase-alternatives) and
[Supabase Auth pricing with SSO](/articles/supabase-auth-pricing-sso).

Sources: [Supabase pricing](https://supabase.com/pricing) and [egress
billing](https://supabase.com/docs/guides/platform/manage-your-usage/egress);
[Appwrite pricing](https://appwrite.io/pricing) and [Supabase
import](https://appwrite.io/docs/advanced/migrations/supabase).
