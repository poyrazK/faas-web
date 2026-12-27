**If your agency runs small backends for many clients, write the code once and give each
client their own copy of it, with a different setting. Copies that sleep when nobody uses
them cost nothing, so twenty quiet clients can fit in one plan.** We ran seven copies of
one booking API on Gregale (we run it). Most new clients were online in under a minute, and
one script updated five clients in under five minutes.

| Setup                           | One client breaks it | One client wants a change | Cost when all are quiet |
| ------------------------------- | -------------------- | ------------------------- | ----------------------- |
| One server for everybody        | All are down         | Everybody gets it         | One server              |
| One server for each client      | Only that client     | Easy                      | Twenty servers          |
| **One sleeping app per client** | Only that client     | Easy                      | One plan                |
| One app with a client column    | All are down         | Everybody gets it         | One app                 |

## One code base, one setting

The whole difference between two clients is one variable:

```js
const client = process.env.CLIENT_ID;

const { rows } = await db.query(
  'select id, name, day::text from bookings where client_id = $1 order by day limit 100',
  [client]
);
```

The client's name never comes from the request. It is a setting of the app, so a visitor
can't change an address or a header to read someone else's bookings.

Logos, opening hours and prices can be settings too, or rows in a table. When a client
wants something that no setting can do, you can still deploy a different branch for that
one client.

## Add a client

```bash
gregale deploy --name client-08 --yes --wait
gregale env set --app client-08 CLIENT_ID=08
gregale app scale client-08 --ram 256 --idle 30
gregale app client-08 --no-require-authn
gregale app restart client-08 --fresh --wait
```

The app finds its shared database through `gregale.yaml`, so there is no password to copy
around:

```yaml
databases:
  - database: clients-db
    env: DATABASE_URL
```

Then give it the client's own address and wait for the certificate:

```bash
gregale domain create --app client-08 --domain booking.example.com
gregale domain verify booking.example.com
```

Put the five commands in a script and keep a file with all client names. You need that
file in the next step.

## Update everybody, but not at once

```bash
#!/bin/sh
# New version for every client in clients.txt. Stops at the first failure.
while read -r client; do
  gregale deploy --name "$client" --yes --wait --rollout immediate < /dev/null ||
    { echo "$client failed, stopping"; exit 1; }
  echo "$client is up to date"
done < clients.txt
```

Put a friendly client, or your own demo, on the first line. If the new version is broken,
it breaks there, and the other nineteen don't notice. `< /dev/null` stops the deploy
command from eating the rest of the list.

To take one client back, use `gregale rollback client-08`. The others stay on the new
version.

## What we tested

We ran this in production on December 22, 2026: seven copies of a 22-line Node.js API with
256 MB each, and one Postgres database.

- **The first client took 149 seconds.** Four of the next six reused parts of that build and
  took 39 to 50 seconds. The other two waited for a slow upload and needed about 130.
- **Own data:** we saved bookings through three addresses, and each client saw only its
  own.
- **Update:** five clients, one after another, took 280 seconds. The quickest took 23
  seconds and the slowest 102.
- **Sleep:** a minute later six of the seven were asleep. The first visitor to a sleeping
  client waited 0.6 to 1.1 seconds for the answer. We measured that over a normal home
  connection, far from the server.
- **Memory:** 70 MB used, so 128 MB would be enough too.

We wanted to run twenty, but our account was full of other apps. We also didn't test a
busy client next to nineteen quiet ones.

## What it costs

The Pro plan is $30 a month for 25 apps. It includes 1,000 GB-hours of running time,
shared by all of them. With 256 MB per client, that is about 3,880 hours a month. For
twenty clients, it is about 194 hours each, or six hours of use every day. With 128 MB, it
is twelve.

A small booking or contact backend is awake for minutes a day, not hours. If one client
gets busy, look at `gregale billing usage` and move the extra cost into their invoice.

With five clients or fewer, the Hobby plan ($10) can be enough.

## What to agree with the client

- **Whose account?** One account for all clients is simple for you. A client who may leave
  is easier to hand over when they have their own account from the start.
- **Whose data?** One database with a client column is the least work. If a contract asks
  for separate databases, you get one on Hobby, three on Pro and ten on Scale.
- **What happens at the end?** Export their rows first, then delete the app. On Gregale
  you can bring a deleted app back for seven days.
- **Who gets the call at night?** Set an alert for each app and send it to one channel.

## When to choose something else

- **You sell one product to hundreds of clients.** Then it is a SaaS. Build one app with a
  client column, and test that column well.
- **The clients only need a website.** Static hosting is simpler and often free.
- **Each client is busy all day.** Sleeping saves nothing then. A fixed server for each
  one is easy to calculate.
- **A client's rules demand their own server.** Give them one.

## Check it yourself

1. Put two clients online and save something in both. Each must see only its own data.
2. Deploy a broken version to the first name in your list. The script must stop there.
3. Wait until all are asleep, open one, and measure the first answer.
4. After a month, compare the hours of each client with what you charge.

## Sources

Everything here comes from the runs above, [plans](/docs/plans),
[custom domains](/docs/custom-domains) and [managed Postgres](/docs/postgres), checked on
December 22, 2026.

## Related

- [Gregale for agencies](/solutions/agencies)
- [A domain for each SaaS customer](/articles/custom-domains-for-saas-customers)
- [One Postgres schema per tenant](/articles/postgres-schema-per-tenant)
- [What a container costs when it is mostly idle](/articles/docker-container-hosting-cost-duty-cycle)
