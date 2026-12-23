**Let the old and the new password work at the same time, move every app to the
new one, and only then switch the old one off.** Downtime comes from doing it in
one step. On Gregale (we make it) each app has its own database login, and one
command does all three parts. In our test an app kept querying the database
during the change: 20 of 20 requests were answered, the slowest in 0.9 seconds,
and the whole change took 27 seconds.

```sh
gregale postgres bindings list shop-db
gregale postgres bindings rotate <binding-id> --wait
```

## Why the obvious way breaks things

```sql
ALTER ROLE app PASSWORD 'new-password';
```

This works at once, and that is the trouble. Connections that are already open
stay open, so everything looks fine for some minutes. Then the pool opens a new
connection with the old password, and requests start to fail. The app that you
restarted works, and the worker that you forgot doesn't.

Postgres stores one password for each role. You can't have an old and a new one
on the same login. So a change without downtime needs two logins.

## The two-login method, on any Postgres

1. Create a second login with the same rights:

   ```sql
   CREATE ROLE app_b LOGIN PASSWORD '...' IN ROLE app_rights;
   ```

2. Put the new connection string into every app that uses the database, and
   restart them one after the other.
3. Check that nobody uses the old login any more:

   ```sql
   SELECT usename, application_name, count(*)
   FROM pg_stat_activity GROUP BY 1, 2;
   ```

4. Lock the old login: `ALTER ROLE app_a NOLOGIN`. Wait a day.
5. Drop it.

Give the rights and the ownership of tables to a role that can't log in, here
`app_rights`, and make both logins members of it. Otherwise tables that `app_a`
created belong to `app_a`, and the last step fails.

Next time, switch from `app_b` to `app_a`. AWS Secrets Manager calls this the
alternating users strategy.

Step 3 is the one that people skip, and it is the one that finds the forgotten
worker. Look for a whole day, because a nightly job connects only at night.

## What the platform does for you

If the database and the app live on the same platform, it knows who uses the
password. On Gregale `rotate` does this:

1. It makes a new credential for this one app.
2. It writes the new connection string under the same name, such as
   `DATABASE_URL`.
3. It replaces the app's running instances one by one, so they start with it.
4. It ends the old credential after that is confirmed.

Two rules make this work. Read `DATABASE_URL` from the environment when the app
starts, and never copy it into an image or a file. And give each app its own
login. Then a leak in one app means one rotation, and the others don't notice.

## When a password has leaked

Then speed matters more than comfort. The method above keeps the old password
alive for a while, and that is exactly what you don't want.

- Rotate at once, and check that the old password no longer works.
- End connections that are still open with the old login. Changing a password
  doesn't close them:

  ```sql
  SELECT pg_terminate_backend(pid) FROM pg_stat_activity
  WHERE usename = 'app_a';
  ```

- Look for logins and queries you don't know.
- If the password was in a Git repository, treat it as public, even if you
  removed the commit.

To cut one app off completely, delete its binding:
`gregale postgres bindings delete <binding-id>`.

## What we tested

We ran this on production on December 23, 2026, with one small Node.js app that
ran a query for each request, for 38 seconds:

- All 20 requests got `200`. Five seconds in, we started the rotation.
- The slowest request took 0.88 seconds, and most took about 0.5 seconds from
  Turkey.
- After about 20 seconds a new instance answered, and the old one was gone.
- The command returned after 27 seconds. The credential's number went from 1 to 2.

We sent about one request every two seconds, so a gap much shorter than that
could have been missed. We didn't test long transactions, and we didn't try the
old password after the change.

## How the options compare

| Option                      | Without downtime                       | Good to know                                             |
| --------------------------- | -------------------------------------- | -------------------------------------------------------- |
| Gregale `bindings rotate`   | Yes, with a rolling restart            | For apps on Gregale; one login for each app              |
| Render Postgres credentials | Yes, you move the apps                 | You add a new default login and delete the old one later |
| AWS alternating users       | Yes, if the app reads the secret again | Needs a second secret with an admin login                |
| `ALTER ROLE ... PASSWORD`   | No, there is a gap                     | Fine for a tool that you restart in the same minute      |

Checked on December 23, 2026.

**Choose the two-login method when** apps on several platforms use one database.
**Choose AWS Secrets Manager when** the database is on RDS and you want a
rotation every month without a person.

## Check it yourself

1. List every place that has the database password. Include cron jobs, local
   `.env` files and the reporting tool.
2. Send a request with a query every second.
3. Rotate, and count the errors.
4. Try to connect with the old password.
5. Put the next rotation in the calendar, on a quiet day.

## Sources

Gregale facts come from the run above and
[the rotation guide](/docs/postgres-rotate-credentials). Others, checked
December 23, 2026:
[Render database credentials](https://render.com/docs/postgresql-credentials),
[AWS rotation strategies](https://docs.aws.amazon.com/secretsmanager/latest/userguide/rotation-strategy.html).

## Related

- [Change a secret without a restart](/articles/zero-restart-secret-rotation)
- [Share one secret across several apps](/articles/share-one-secret-across-apps)
- [Give a reporting tool read-only access](/articles/give-reporting-tool-read-only-access-postgres)
