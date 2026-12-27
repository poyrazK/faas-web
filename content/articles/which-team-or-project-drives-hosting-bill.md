**Group the bill by who owns each app, not by type of service.** "Compute: 71%"
tells nobody what to do. "The search project: 71%" does. On Gregale (we make it)
one command shows this month's cost by app, and `--by` groups it by project, by
the person who created the app, or by the person who released it. No tags are
needed, because every app already belongs to somebody.

```sh
gregale billing costs                                # every app, highest first
gregale billing costs --org acme --by project        # one line per project
gregale billing costs --org acme --by creator        # who created the app
gregale billing costs --org acme --by deployer       # who released the version that ran
gregale app costs search-api                         # one app, split by version
```

Every member can see the numbers by project. The two that name people are for
owners, admins and the billing role.

## Which grouping answers which question

| Question                              | Use             | Watch out for                                                 |
| ------------------------------------- | --------------- | ------------------------------------------------------------- |
| Which product should pay for this?    | `--by project`  | Apps without a project are in one line of their own           |
| Whom do I ask about this app?         | `--by creator`  | The creator may have left                                     |
| Which release made it more expensive? | `app costs`     | Shows each version of one app                                 |
| Who is running experiments?           | `--by deployer` | Releases from GitHub or with an API key aren't under a person |

Start with projects. A list by person is for finding the right one to ask. It is
not a ranking, and people will notice if you use it as one.

## Read the numbers correctly

**The total isn't your invoice.** These reports cover compute and the traffic
your apps send out. Plan fees, seats, tax and credits are on the invoice.

**You may see zero.** Every plan includes some usage. In our own account this
month everything was still inside the included amount, so every line said
`USD 0.00`. That doesn't mean the apps used nothing. Look at the quantity
column, which shows GB-hours. The app with the most GB-hours is the one that
will cost you first.

**GB-hours are memory multiplied by time.** An app with 1 GB that runs for ten
hours uses ten. So does an app with 256 MB that runs for forty hours. There are
two ways to spend less: give it less memory, or let it run for less time.

## Find the reason in four steps

1. **Which project?** `gregale billing costs --by project`.
2. **Which app in it?** `gregale billing costs`, and look at the top three. In
   most accounts a few apps make up most of the bill.
3. **Since when?** `gregale app costs <app>` lists the versions. If the number
   jumped with one of them, read that change.
4. **Why does it run so long?** `gregale debug running <app>` (beta) says what
   keeps it awake, such as an open database connection or a minimum of one
   instance.

For the route inside the app that needs the memory, see
[which endpoint drives the bill](/articles/find-which-app-endpoint-drives-cloud-bill).

## Make it a habit

A number that somebody looks at once a year changes nothing. Ten minutes a month
are enough:

```sh
gregale billing costs --org acme --month 2026-11 --by project
gregale billing forecast
```

The forecast shows where this month will end at the current speed, once there is
a full day of usage. Send both to the people who own the projects, with one
question: "Is this what you expected?" The surprise is more useful than the
amount.

For a spreadsheet, add `--json` before the command: `gregale --json billing
costs`.

## If your projects don't match your teams

Many accounts have one project named `backend` with everything in it. Then
grouping by project is useless, and the fix is to sort the apps into projects,
not to buy a cost tool. Use the same names that your finance team uses. If a
service is shared, such as login, give it a project of its own. Don't split its
cost by guesswork. Everybody will argue about the split, and nobody about the
service.

## What we tested

We ran every command here on production on December 23, 2026, on our own account,
which has about a hundred apps. All of them returned a report. Three things we
noticed:

- Usage was within the included amount, so costs were zero and only the
  quantities were useful.
- The grouping by project showed project IDs and not names in our personal
  account. We had to look the names up.
- The forecast says which charges it leaves out.

We tested with a personal account and not with an organization, so we haven't
seen the report with several people in it.

## How the options compare

| Option                      | Groups by                       | Good to know                                           |
| --------------------------- | ------------------------------- | ------------------------------------------------------ |
| `gregale billing costs`     | App, project, creator, deployer | No tags; only what runs on Gregale                     |
| AWS cost allocation tags    | Any tag you put on a resource   | You activate each tag; it can take 24 hours to show up |
| Google Cloud labels         | Label, plus project and folder  | Very detailed; not every charge can carry a label      |
| Vercel usage                | Project, region                 | `vercel billing usage --group-by project`              |
| A cost tool for many clouds | Whatever you define             | Worth it with several providers and a larger bill      |

Checked on December 23, 2026.

**Choose a separate cost tool when** your money goes to three or more providers.
No provider's own report can show you the others.

## Check it yourself

1. Before you look, write down which project you think costs the most.
2. Run the report by project.
3. If you were wrong, find out why. This is the most useful minute of the month.
4. Pick the top app and check whether it needs its memory and its running time.
5. Look again in 30 days.

## Sources

Gregale facts come from the run above and
[the guide to costs by team](/docs/billing-costs-by-team). Others, checked
December 23, 2026:
[AWS cost allocation tags](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html),
[Google Cloud labels](https://cloud.google.com/resource-manager/docs/creating-managing-labels),
[Vercel usage](https://vercel.com/docs/pricing/manage-and-optimize-usage).

## Related

- [Which app or endpoint drives the bill](/articles/find-which-app-endpoint-drives-cloud-bill)
- [Hosting cost for a small team](/articles/team-hosting-cost-api-worker-postgres)
- [Why we bill plan memory and not measured memory](/articles/why-we-bill-plan-memory-not-measured-memory)
- [Costs by app and by person on Gregale](/features/costs-by-app)
