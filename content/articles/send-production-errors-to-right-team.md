**Let the file where the error happened decide who gets it.** You probably have
that list already: it is the `CODEOWNERS` file that GitHub uses for reviews.
Error tools can read the same file. With Gregale Issues (we make it) we imported
a `CODEOWNERS` file with two lines. An error from the payments folder went to
the payments team, and the others went to the default owner. No person sorted
anything.

```text
# CODEOWNERS
*                 @alice
/src/payments/    @org/payments
```

```sh
gregale debug issue codeowners apply --app shop --file CODEOWNERS \
  --bindings-file owners.json --source-root /app --replace
```

## Why one shared channel stops working

With five developers, all errors go to one chat channel and everybody looks.
With fifteen, everybody thinks that somebody else looks. The channel gets muted,
and a broken checkout sits between forty harmless warnings.

An error needs exactly one owner. That owner can hand it on, but there is always
a name on it.

## Set it up

1. Create a team with its members. `teams save` prints an ID.

   ```sh
   gregale debug issue teams save --app shop --key payments \
     --name Payments --members <account-id>,<account-id>
   ```

2. Say which account or team belongs to each name in `CODEOWNERS`:

   ```json
   {
     "@alice": "<account-id>",
     "@org/payments": { "team_id": "<team-id>" }
   }
   ```

3. Look at the result before you use it. This step works offline:

   ```sh
   gregale debug issue codeowners preview --file CODEOWNERS \
     --bindings-file owners.json --source-root /app
   ```

`--source-root` is the folder in which your code runs in production. A stack
trace says `/app/src/payments/total.js`, and the file in Git is
`src/payments/total.js`. This setting connects the two.

GitHub uses the last line that matches, so the general rule stands first. Other
rule lists use the first match. The import turns the order around for you.

## The error must arrive with its file name

A rule on folders needs a stack trace. A plain "HTTP 500 on /checkout" has none,
so nobody gets it. Report the error itself, with a few lines of code:

```js
import { createIssueReporter } from '@gregale/sdk-node/preview';

const issues = createIssueReporter({
  baseURL: process.env.GREGALE_API_URL,
  app: 'shop',
});

app.use((err, req, res, next) => {
  issues.captureException(err);
  res.status(500).json({ error: 'Something went wrong' });
});
```

If your code is bundled into one file, every error comes from `dist/server.js`.
Upload source maps with each release. Then the rules see the original names.

For errors without a file, make a rule for the address: everything under
`/checkout` goes to the payments team.

## What the owner does with it

An owner without a routine is only a name in a list. Agree on three things:

1. **When to look.** New issues once a day. An issue on the checkout page sends
   a message at once.
2. **What the answers are.** Fix it now, plan it, or close it with a reason.
   "Leave it open and see" is how a list grows to 400 entries.
3. **What happens after the fix.** Close the issue with the release that fixed
   it. If the same error comes back, it opens again, and the same team gets it.

If a team gets too many issues, look at the rules first. Often one broad folder,
such as `src/lib`, sends them the errors of everybody else.

## Rules that stay useful

- **Few and broad.** Five folders are better than fifty files. Files move.
- **Teams, not people.** People go on holiday. A team has someone else.
- **Always a default.** The line with `*` catches what no other rule does.
- **The one who sees it isn't always the one who caused it.** An error in the
  payments folder can start in the shop's shopping cart. Make it easy to hand an
  issue to another team, and don't count issues per team.

## What we tested

We ran this on production on December 23, 2026, with a Node.js app and the file
from above:

- `preview` showed the two rules and the line that each one came from.
- A `TypeError` in `/app/src/payments/total.js` was assigned to the payments
  team when it first appeared.
- A `RangeError` in another file went to the default owner.
- A group of "HTTP 500" entries without a stack trace stayed without an owner.

The rules apply to new issues only. Issues that were already open kept the owner
they had. We didn't test source maps in this run, and the team had one member.

## How the options compare

| Option                  | Uses CODEOWNERS            | Good to know                                           |
| ----------------------- | -------------------------- | ------------------------------------------------------ |
| Gregale Issues          | Yes, imported by a command | On Hobby, Pro and Scale; run the import after a change |
| Sentry ownership rules  | Yes, on Business and up    | Also rules by path, address and tag; many languages    |
| A shared channel        | No                         | Fine for up to about five people                       |
| One channel per service | No                         | Works if each service has exactly one team             |

Checked on December 23, 2026.

**Choose Sentry when** you also need errors from browsers and phones, or your
apps run in many places. **Keep the shared channel when** the whole team fits
around one table.

## Check it yourself

1. Read your `CODEOWNERS` file. Do the teams in it still exist?
2. Run the preview and compare it with what you expect.
3. Cause an error in two folders and see who gets them.
4. Look for errors without an owner after one week.
5. Put the import into CI, so that it runs when the file changes.

## Sources

Gregale facts come from the run above and
[the ownership guide](/docs/issues-ownership). Others, checked December 23, 2026:
[GitHub on code owners](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners),
[Sentry ownership rules](https://docs.sentry.io/product/issues/ownership-rules/).

## Related

- [Track errors without an SDK](/articles/error-tracking-without-sdk-grouped-issues)
- [Find the logs for one failed request](/articles/find-logs-for-one-failed-request)
- [Get an alert when your app logs too many errors](/articles/alert-on-application-error-logs)
