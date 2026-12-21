**Both can stop two customers from booking the same slot, but by different
means. In Convex, a mutation that reads the slot and then writes it is safe
as written, because conflicting mutations are rerun automatically. In
Supabase the same read-then-write code double-books unless you add a unique
or exclusion constraint. In our Postgres race, check-then-insert
double-booked all 200 slots; with a constraint, none. Pick Convex for live
screens written in TypeScript, and Supabase when you want SQL and rules
stored in the database.**

| 200 races, two customers each             | Booked | Refused    | Double-booked slots |
| ----------------------------------------- | ------ | ---------- | ------------------- |
| Check, then insert (default isolation)    | 400    | 0          | 200                 |
| `serializable`, no retry in the code      | 200    | 200 errors | 0                   |
| `serializable` with a retry               | 200    | 200        | 0                   |
| Unique constraint on court and start time | 200    | 200        | 0                   |
| Exclusion constraint, overlapping times   | 200    | 200        | 0                   |

## What we tested

On 22 December 2026 we ran the race on local PostgreSQL 17.12, the engine
under every Supabase project, from Node with `pg` 8.23. Two connections asked
for the same court and hour at the same moment, 200 times per method. The
check-then-insert version paused 5 ms between the two statements to stand in
for application code. As a control, bookings for two different courts at the
same hour both succeeded.

We didn't run Convex. Its behavior below comes from its documentation, and
prices come from both vendors' pages on the same day.

## Why the same code behaves differently

### Convex reruns the losing mutation

Convex runs each mutation as a transaction with serializable isolation. It
records what the mutation read, and if another commit changed that data
first, it runs the function again. The second customer's rerun sees the slot
as taken and returns that answer. This works because mutations are
deterministic: they can't call outside services, so a payment call belongs in
an action after the booking.

### Supabase needs the rule in the schema

Postgres defaults to read committed, where both customers can see an empty
slot. Put the rule in the table instead:

```sql
create extension if not exists btree_gist;

create table bookings (
  id bigserial primary key,
  court int not null,
  during tstzrange not null,
  customer uuid not null,
  exclude using gist (court with =, during with &&)
);
```

The second insert fails with error `23P01`, which your page turns into
"that slot was just taken". This holds for every writer: the browser through
the Data API, an Edge Function, or an import script. That is the case where
Supabase is stronger, because the rule doesn't depend on which function ran.

## Why reconnecting matters

A booking screen also has to recover after a phone sleeps. We reproduced the
problem with Postgres notifications: a listener received "booked 09:00",
disconnected, missed "booked 10:00", and after reconnecting received only
"booked 11:00". Nothing told it that an event was gone.

- **Supabase Realtime** sends row changes as they happen and doesn't keep
  them for later. Supabase documents that background tabs can drop the
  connection silently. After every reconnect, fetch the slots again, then
  resume. Its Broadcast messages can be replayed for up to 72 hours on
  private channels, but the table is still the truth for a booking.
- **Convex** subscribes to a query's result, not to events. After a
  reconnect the client receives the current result, so there is no gap to
  repair in your code.

If most of your screens are live, that difference saves more work than the
booking rule does.

## What an active room costs

We define a room as one venue's booking screen: 20 people watching, 80
bookings a day, 22 days a month, and each person opening the screen ten times
a day. That is 1,760 bookings and 35,200 updates sent to screens.

| Active rooms | Convex Starter | Convex Professional, 2 developers | Supabase Pro |
| ------------ | -------------- | --------------------------------- | ------------ |
| 10           | $0             | $50.00                            | $25.00       |
| 100          | $6.90          | $50.00                            | $45.00       |
| 1,000        | $88.79         | $82.72                            | $302.50      |

Convex counts subscription updates as function calls, 41,360 per room here
with opens included, at $2.20 per million on Starter after the first million.
Supabase counts one Realtime message per listening client, at $2.50 per
million after 5 million, and $10 per 1,000 peak connections after 500; at
1,000 rooms the 20,000 connections are most of the bill and also exceed the
Pro plan's default limit of 10,000. The table covers calls, messages,
connections and plan fees; database storage, traffic and larger Supabase
compute are extra.

## Which to pick

- **Convex** if the team writes TypeScript, screens are live by default, and
  a proprietary query layer is acceptable. The backend is open source and can
  be self-hosted.
- **Supabase** if you need SQL reports, existing Postgres tools, or several
  services writing to one database.
- **Either** for a simple booking form. Add the constraint and move on.

## Verify it

Send two booking requests at once for a free slot, 50 times, from a script.
Count rows per slot in the database, not success messages. Then put a phone
to sleep for five minutes, book a slot elsewhere, wake it, and compare the
screen with the table.

## On Gregale

Gregale (we run it) uses Postgres too, so the constraint above is the answer
there as well: [managed Postgres](/articles/managed-postgres-pricing-compared)
starts on Hobby at $10 a month. The [Data API's live
reads](/docs/data-api-live-reads) are in beta and send the current rows first,
then changes. Gregale has no equivalent of Convex's automatic mutation
reruns, so if that model fits your team, use Convex.

Related: [Postgres deadlocks and lock waits](/articles/postgres-deadlock-detected),
[WebSocket, SSE or polling for chat](/articles/websocket-vs-sse-vs-polling-chat) and
[an API idempotency key](/articles/api-idempotency-key).

Sources: our race on PostgreSQL 17.12; [Convex conflict
handling](https://docs.convex.dev/database/advanced/occ) and
[limits](https://docs.convex.dev/production/state/limits);
[Supabase Realtime pricing](https://supabase.com/docs/guides/realtime/pricing).
