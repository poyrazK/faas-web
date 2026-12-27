**Firestore security rules map to Postgres row-level security policies, but
three Postgres defaults can quietly undo them. In our test, policies written
from a Firestore app's rules matched the rules exactly for all 200 users, but
only for a role that doesn't own the tables: the owning superuser saw all
1,552 rows. An update with no UPDATE policy changed 0 rows without an error,
and a user ID set for a whole connection leaked one user's notes into the
next request on that connection. Set the user per transaction, and give
every action its own policy.**

```sql
-- Firestore: match /users/{uid}/notes/{note} { allow read, write: if request.auth.uid == uid; }
ALTER TABLE notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_notes ON notes
  USING (owner_uid = current_setting('app.uid', true))
  WITH CHECK (owner_uid = current_setting('app.uid', true));

-- Firestore: allow read: if request.auth.uid in get(/databases/$(database)/documents/projects/$(p)).data.members;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY member_tasks ON tasks
  USING (EXISTS (SELECT 1 FROM project_members m
                 WHERE m.project_id = tasks.project_id
                   AND m.uid = current_setting('app.uid', true)));
```

Each request then sets the user inside its own transaction:

```python
with conn.transaction():
    conn.execute("select set_config('app.uid', %s, true)", (uid,))  # true = this transaction only
    notes = conn.execute("select id, body from notes").fetchall()
```

## What we saw

PostgreSQL 17.12 on one machine, 20 December 2026. We generated a
Firestore-style export of 1,552 documents: 200 users with notes under each
user, and 150 projects with tasks and a `members` array. Notes became a
table keyed by owner, and the `members` arrays became a `project_members`
table. The Firestore rules, run in Python, gave the expected set of
documents for each user.

| Check                                                      | Result                                                               |
| ---------------------------------------------------------- | -------------------------------------------------------------------- |
| Rows each user sees, as the superuser that owns the tables | All 1,552 for every user, 307,138 more in total than the rules allow |
| Rows each user sees, as an app role                        | Matched the rules for 200 of 200 users                               |
| Insert a note owned by another user                        | `new row violates row-level security policy for table "notes"`       |
| Owner renames own project; no UPDATE policy                | 0 rows updated, no error                                             |
| Next request on the same connection, user not set again    | 3 notes visible, all the previous user's                             |
| New connection, user never set                             | 0 notes visible                                                      |
| User set with `set_config(..., true)` in a transaction     | 3 notes inside, 0 after commit                                       |

## Why policies that match the rules still leak

### Owners and superusers skip row-level security

Postgres applies policies to the roles that query a table, but superusers
and roles with `BYPASSRLS` always skip them, and a table's owner skips them
unless the table has `FORCE ROW LEVEL SECURITY`. Our policies were right;
connecting as the role that created the tables made them irrelevant. Run
migrations as one role and serve requests as another.

### A missing policy denies without an error

With row-level security on, Postgres uses a default-deny policy for any
action no policy covers. Our projects table had only a `FOR SELECT` policy,
so the owner's update matched no rows and returned success. Firestore's
`allow update` needs its own `FOR UPDATE` policy, with `USING` for which rows
can change and `WITH CHECK` for what they may become.

### Connection state outlives the request

`set_config('app.uid', uid, false)` lasts until the connection closes. Pools
reuse connections, so a request that forgot to set the user saw the
previous user's notes. With `true` as the last argument, the setting ends
with the transaction, and a request that forgets it sees nothing.

### Postgres filters where Firestore refuses

Firestore's documentation says rules are not filters: a query that could
return a forbidden document fails as a whole. Postgres instead drops the
rows a policy hides and returns the rest. Code that relied on a denied query
to fail will get a shorter list instead.

## Firestore rules in Postgres terms

Checked 20 December 2026, against the [Firestore rules
conditions](https://firebase.google.com/docs/firestore/security/rules-conditions),
[rules and queries](https://firebase.google.com/docs/firestore/security/rules-query)
and [PostgreSQL row security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)
documentation:

| Firestore                        | Postgres                                                                                                                                 |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `request.auth.uid`               | `current_setting('app.uid', true)`, or `auth.uid()` on [Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security) |
| `match /collection/{id}`         | A table with row-level security enabled                                                                                                  |
| `allow read`                     | `FOR SELECT USING (...)`                                                                                                                 |
| `allow create`                   | `FOR INSERT WITH CHECK (...)`                                                                                                            |
| `allow update`                   | `FOR UPDATE USING (...) WITH CHECK (...)`; without it, updates match 0 rows                                                              |
| `get()` of another document      | An `EXISTS` subquery on a membership table                                                                                               |
| A query that breaks a rule fails | Hidden rows are left out of the result                                                                                                   |

## Verify it

Run your rules and your policies against the same data, for every user,
and compare the documents each can see. Then check who can skip policies:

```sql
SELECT rolname, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user;
SELECT relname, relrowsecurity, relforcerowsecurity, pg_get_userbyid(relowner)
FROM pg_class WHERE relname IN ('notes', 'tasks', 'projects');
```

## On Gregale

On Gregale (we run it), a managed [Postgres
database](/articles/managed-postgres-pricing-compared) gives an app's serving
code a `read_write` login, with row-level security enforced. Schema changes
use a separate `migration` login that only the release task receives, so the
role your requests run as isn't the one that created the tables. That login
goes through a transaction-mode pooler, where a plain `SET` doesn't carry
between transactions; set the user with `set_config(..., true)` inside each
transaction, as above.

If you want the browser to keep reading the database directly, as with
Firestore, a [REST API on Postgres with row-level
security](/articles/postgres-rest-api-row-level-security) does that without a
backend. It's in beta.

Related: [Gregale vs Firebase](/vs/firebase), [Postgres replica lag and read-after-write](/articles/postgres-replica-lag-read-after-write),
[MongoDB to Postgres: JSONB or tables](/articles/mongodb-to-postgres-jsonb-or-tables) and
[host Python FastAPI with Supabase](/articles/host-python-fastapi-with-supabase).

Sources: measurements with PostgreSQL 17.12 and psycopg 3.3 on one machine,
20 December 2026, with generated data and the rules evaluated in Python; the
documentation linked above.
