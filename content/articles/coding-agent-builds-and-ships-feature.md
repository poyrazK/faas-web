**A coding agent can take a feature from a request to production by itself, if the last
steps are safe: it puts the new version next to the old one, tests that exact version, and
only then moves the visitors.** We did this on Gregale (we run it) with Claude Code. The
agent wrote the feature, tested it in production while customers still used the old
version, and switched. Then we took it all back in about one second.

| Time     | What happened                                     | What customers saw |
| -------- | ------------------------------------------------- | ------------------ |
| 18:35:09 | The agent asked for a plan of the deploy          | Old version        |
| 18:35:12 | It started the deploy; the build took 14 seconds  | Old version        |
| 18:46:52 | It called the new version directly and checked it | Old version        |
| 18:47:09 | It switched the traffic                           | New version        |
| 18:48:14 | We undid the deploy from the command line         | Old version        |

The gap in the middle was a slow upload on our side that day. The other steps took
seconds.

## The feature

A client with a small booking API asked for this: "Only two bookings a day. And show how
many places are free." The agent changed one file, about ten lines:

```js
const { rows } = await db.query(
  `insert into bookings (client_id, name, day)
   select $1, $2, $3
   where (select count(*) from bookings where client_id = $1 and day = $3::date) < $4
   returning id, name, day::text`,
  [client, name, day, PER_DAY]
);
if (!rows[0]) return json(res, 409, { error: `${day} is fully booked` });
```

It also added `GET /free?day=…`. The agent put the limit into the query itself. That is
better than reading the number first, but not perfect: two people who book at the very
same moment can still both get the last place. You see that when you read the code. You
don't see it when you test with one request at a time.

## Connect the agent

```bash
gregale mcp connect
```

Your browser opens. There you choose which apps the agent may touch and what it may do.
You never give it your password or an API key. The agent works with its own identity, so
later you can see what it did and what you did.

For a first try, allow it one app that isn't important.

## What the agent does, step by step

1. **It asks for a plan.** The plan names the account, the app, the files and what will
   happen to the traffic. Nothing has changed yet, and the plan runs out after a while.
2. **It starts the deploy with that plan.** The new version is built and started, and gets
   0% of the visitors.
3. **It checks this exact version.** The request goes to the new version by its ID and not
   to your public address. Our agent asked for `/free` and got
   `{"day":"2027-01-11","free":1}`. The public address still answered as before.
4. **It switches the traffic.** This is a separate step on purpose. A finished build is not
   a reason to switch.
5. **It checks again in public.** Grace got the last place for that day. Linus got
   `409`, "2027-01-11 is fully booked".

Tell your agent about step 3 in its instructions file, for example in `CLAUDE.md`:

```text
Deploy new versions without traffic. Call the changed routes on that exact
version and compare the answers with the request. Only then promote it.
Show me the answers.
```

## Take it back

```bash
gregale mcp connection list
gregale mcp connection undo CONNECTION_ID --since 20m --plan
gregale mcp connection undo CONNECTION_ID --entry ENTRY_ID --yes
```

The second command only shows what the agent changed and what would happen. The third one
undid the deploy in about a second.

**The bookings stayed.** Undo brings back the old version and the old settings. It doesn't
remove the rows that people have written in the meantime. That is what you want here, but
think about it when a feature changes the data itself. Then make a database backup or a
branch first.

Our undo had a second entry in the list, and that one failed with "a canary of the agent's
deployment is in progress". The first entry had already done the work. The agent's own
undo tool also returned an error in our test, so we used the command line. We are fixing
that.

## Where a person still decides

The connection in our test asked for approval only when something costs money. You can ask
for more:

- **Switching the traffic of an important app.** The agent does all the work, and you
  press one button at the end.
- **Deleting anything.**
- **Changes to the database schema.**
- **Secrets.** The agent can ask you to enter one. It never sees the value.

Start strict. After a few good weeks, allow more. The other way around is unpleasant.

## What we tested, and what we didn't

We ran this in production on December 22, 2026, with Claude Code, one app, one feature and
a shared Postgres database. We told the agent about the exact steps above, so this shows
that the way works. It doesn't show that every agent finds it alone.

We didn't test a feature with a schema change, two agents on one app, or a team where one
person writes the request and another one approves.

## When to choose something else

- **Your team reviews every change in GitHub.** Let the agent open a pull request, look at
  the preview, and deploy when it is merged. It is slower, and more people see it. For
  a product with many customers, this is the better default.
- **The app isn't yours alone.** A direct deploy skips your colleagues.
- **You are only trying an idea.** A preview address is enough. Don't touch production.

## Check it yourself

1. Give an agent one test app and ask for a small change.
2. While it says "deployed", open the public address. It should still be the old version.
3. Read the change before you allow the switch, and look for two requests at once.
4. Undo it, and measure how long that takes.

## Sources

Everything here comes from the run above, [agents](/docs/agents) and
[approval settings](/docs/agent-approval-settings), checked on December 22, 2026.

## Related

- [Undo what an AI agent changed](/articles/undo-ai-agent-changes)
- [Approve what agents do in production](/articles/ai-agent-production-approval)
- [Host backends for many clients](/articles/host-client-backends-for-agency)
- [Write deploy rules in AGENTS.md](/articles/write-deploy-rules-in-agents-md)
- [Find out who changed production: a person, a key or an agent](/articles/immutable-paas-audit-log-ai-coding-agents)
