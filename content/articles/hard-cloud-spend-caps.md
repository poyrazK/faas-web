**Few clouds stop by themselves when the bill gets too high. Gregale does: every paid plan
has a hard monthly spend cap from the first day.** When the extra usage in a month reaches
the cap, your apps stop, visitors get `HTTP 402`, and nothing more is billed. Nothing is
deleted. Railway can stop too, if you set a limit yourself. AWS and Vercel send alerts until
you set up something that stops, and Fly.io says plainly that it doesn't cap the bill.

| Platform    | What happens when spending runs away                                                                                                | On from the start?      |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| **Gregale** | Apps and databases stop at the cap, and so does the bill                                                                            | Yes, on every paid plan |
| **Railway** | At a hard limit, all workloads go offline. The lowest limit is $10                                                                  | No, you set it          |
| **Vercel**  | Alerts by email. Projects pause only if you turn that on (Pro and Enterprise). Usage is checked every few minutes                   | Alerts only             |
| **AWS**     | AWS Budgets sends alerts. If you set it up, it can also apply a policy that blocks actions, or stop EC2 and RDS machines you name   | No                      |
| **Fly.io**  | Alerts only. The billing page says it doesn't cap your bill                                                                         | There is none           |
| **Render**  | We found a limit for build minutes, and none for the whole bill. Without a card, services stop when the included traffic is used up | We found none           |

Checked against each vendor's public documentation on December 26, 2026:
[Railway](https://docs.railway.com/reference/usage-limits),
[Vercel](https://vercel.com/docs/spend-management),
[AWS](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-controls.html),
[Fly.io](https://docs.fly.io/about/billing), [Render](https://render.com/docs/outbound-bandwidth).

## How it works on Gregale

A plan includes an amount of compute. Past that, you pay for what you use, up to the cap:

| Plan  | Included GB-RAM-hours | Default cap | Highest cap |
| ----- | --------------------: | ----------: | ----------: |
| Hobby |                   200 |         $10 |         $75 |
| Pro   |                 1,000 |         $50 |        $200 |
| Scale |                 3,000 |        $150 |      $1,000 |

So a month on Pro with the default cap costs at most $80 before tax: $30 for the plan and
$50 for extra usage. The Free plan never bills. It stops when its allowance is used up.

You can read and change the cap from the terminal:

```bash
gregale billing spend-cap          # show the cap
gregale billing spend-cap 2500     # allow $25.00 of extra usage a month
gregale billing spend-cap 0        # stop everything now
```

The last one is an emergency brake. It stops everything on the account within moments,
and you start again by setting a normal cap.

## What stops, and what waits

| Part                                     | At the cap                                                    |
| ---------------------------------------- | ------------------------------------------------------------- |
| Running apps                             | They stop at the next check, including the copies you keep on |
| New visitors                             | They get `HTTP 402` with a short text that says why           |
| Scheduled tasks, webhooks, delayed tasks | They wait, and run when the cap is raised or the month ends   |
| Managed Postgres                         | It stops and keeps all data                                   |
| Files in object storage                  | They stay available                                           |
| You                                      | You get an email with the cap and the amount                  |

When you raise the cap, the next request wakes your app. You don't deploy again, and you
are not billed for the visitors who were turned away.

We didn't run into the cap for this guide, because that would stop every app on the
account. This part comes from our [cost controls](/docs/cost-controls) and
[billing](/docs/billing) documentation. We did test the smaller version.

## We let a small limit stop one app

On December 31, 2026 we gave one pull request preview a budget of a thousandth of a cent. A
preview reaches that in seconds:

| What we looked at                 | What happened                                                         |
| --------------------------------- | --------------------------------------------------------------------- |
| The preview                       | Stopped about a minute after we saved the budget                      |
| Visitors of the preview           | One `HTTP 500`, then `HTTP 402` with "Preview compute budget reached" |
| The production version of the app | Went on answering                                                     |
| Our email                         | A message that the limit was reached                                  |
| We deleted the budget             | The preview answered again after 7 seconds, without a new deploy      |

This is the file. `gross_usage` counts from the first second of running, also inside what your plan
includes:

```json
{
  "name": "Stop this preview",
  "scope": { "kind": "app", "id": "PREVIEW_APP_ID" },
  "currency": "USD",
  "meters": ["compute"],
  "basis": "gross_usage",
  "limit_millicents": 1000000,
  "notify_millicents": [],
  "mode": "monitored",
  "action": "stop_previews",
  "drain_seconds": 0,
  "resume_rule": "manual",
  "enabled": true
}
```

`1000000` is $10. The first command below changes nothing and names what would stop:

```bash
gregale billing budget-preview --file preview-budget.json
gregale billing budgets create --file preview-budget.json --key preview-budget
```

A budget like this only ever stops previews. Usage is counted with a short delay, so a preview can go
a little over its limit. The spend cap is different: usage past it isn't billed at all.

## A stolen key can't raise it

Changing the cap needs an admin login and a second factor, such as a code from your phone.
The key in your build pipeline can deploy, but it can't raise the cap. The same is true for
an AI coding agent, which is worth knowing if you let one deploy for you.
[Cap what an AI agent adds to your bill](/articles/ai-agent-hosting-budget) goes further.

## Get a warning before the wall

A cap is for the worst day. On a normal day you want to hear about it earlier:

1. **Create a budget with an alert** at half of the cap. It always goes to your account
   email, and it can go to Slack or PagerDuty too.
2. **Look at the forecast.** `gregale billing forecast` shows where the month will end. It
   needs one full day of usage first.
3. **Stop only the previews.** A budget can switch off your pull request previews at an
   amount you choose, while production stays online, as in our test above.
   [How to set separate limits](/solutions/hard-cloud-cost-control) shows it.
4. **Turn away bad traffic for nothing.** A request that is refused by an
   [edge rule](/docs/edge-rules) never reaches your app, so it uses no compute. See
   [blocking requests before they wake your app](/features/edge-security).

Outbound traffic has its own stop. Each plan includes an amount (100 GiB on Hobby, 500 on
Pro, 2,000 on Scale), and apps pause there unless you agree to pay for more.

## The price of being sure

A hard cap means your site goes offline when it is reached. That is the point, but choose
the number with care. If an hour offline costs you more than a surprise bill, set the cap
high and put the alert low. If you are testing an idea alone, a low cap lets you sleep.

You can start from the
[rate limit and firewall example](https://github.com/gregale-dev/edge-waf-rate-limit-starter)
or another one of [our templates](/templates). If you resell AI features, see
[AI gateways with a limit for each customer](/articles/vercel-ai-gateway-alternatives-customer-spend-limits).
What each plan costs is on the [pricing page](/pricing), and
[spend caps and budgets](/features/strict-budgets) shows how both look in the product.
