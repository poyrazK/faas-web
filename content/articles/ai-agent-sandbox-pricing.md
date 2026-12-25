**At one vCPU and 1 GB of memory, an AI agent sandbox costs about 3 to 17 cents an
hour. For an agent that mostly waits for its model, the cheapest here is Fly.io
Sprites, at about 2.6 cents. Gregale is about 5 cents with the CPU included, E2B and
Daytona 6.7, and Modal 9.5. The hourly price is only half of the bill: monthly
minimums, free credits and what you pay while the agent is idle often matter more.**

| Sandbox                             | Agent busy the whole hour | Agent busy 10% of the hour | What the clock charges for                   |
| ----------------------------------- | ------------------------- | -------------------------- | -------------------------------------------- |
| **Fly.io Sprites**                  | $0.0604                   | $0.0257                    | CPU and memory used                          |
| **Gregale** (beta)                  | $0.0504                   | $0.0504                    | Memory; CPU is included                      |
| **Vercel Sandbox** (2 GB)           | $0.1704                   | $0.0552                    | CPU used, plus memory reserved               |
| **Cloudflare Sandbox** (standard-2) | $0.1290                   | $0.0642                    | CPU used, plus memory and disk reserved      |
| **E2B**                             | $0.0666                   | $0.0666                    | CPU and memory reserved                      |
| **Daytona**                         | $0.0666                   | $0.0666                    | CPU and memory reserved                      |
| **Modal**                           | $0.0950                   | $0.0950                    | CPU and memory, reserved or used, the larger |

_Gregale publishes this page. The rates come from each vendor's own pricing page or
docs, checked on December 25, 2026, in US dollars without tax. The hourly costs are our
arithmetic from those rates, not invoices._

Two sizes don't match exactly. Vercel gives 2 GB to every vCPU. The smallest Cloudflare
size with a full vCPU has 6 GiB of memory and 12 GB of disk. We priced what you'd have
to buy.

## A small project: 250 hours a month

One agent, about eight hours a day, with the CPU busy 10% of the time.

| Sandbox            | Month      | Why                                                              |
| ------------------ | ---------- | ---------------------------------------------------------------- |
| Modal              | **$0**     | $23.75 of use, inside the $30 of credit you get every month      |
| Fly.io Sprites     | **$6.43**  | Use only, no monthly fee                                         |
| Gregale Hobby      | **$12.60** | $10, which includes 200 GB-hours, then 52 more at $0.05          |
| E2B Hobby          | **$16.65** | Use only. A one-time $100 credit covers the first months         |
| Daytona            | **$16.65** | Use only. A $200 credit covers the first months                  |
| Vercel Pro         | **$20**    | $13.80 of use, inside the $20 of credit that comes with the plan |
| Cloudflare Workers | **$20.33** | $5 for the plan, then use above what it includes                 |

If you already pay for one of these plans for something else, count only the extra. That
is often the real answer: a team on Vercel Pro may pay nothing more, and an app on
Gregale shares its GB-hours with the sandboxes.

## A product with users: 2,000 hours a month

The same size and the same 10%.

| Sandbox            | Month       | Watch out for                                                 |
| ------------------ | ----------- | ------------------------------------------------------------- |
| Fly.io Sprites     | **$51.45**  | 100 Sprites on the plan with no monthly fee                   |
| Gregale Pro        | **$80.78**  | At most 5 sessions at once. Scale is $99 and allows 20        |
| Vercel Pro         | **$110.40** | Nothing at this size                                          |
| Cloudflare Workers | **$132.72** | You pay for 6 GiB of memory, needed or not                    |
| E2B Hobby          | **$133.20** | More than 10 at once, or over an hour each, adds $150 for Pro |
| Daytona            | **$133.20** | A stopped sandbox still bills its disk                        |
| Modal              | **$159.94** | Starter allows 250 containers at once                         |

If the agent keeps the CPU busy, the order changes. Vercel goes from $110 to about $341,
because it bills the CPU by use. E2B, Daytona, Modal and Gregale cost the same as before.

## Four things that change the bill

**1. Idle time.** This is the big one. A sandbox that stays up while a person is at lunch
is billed by everyone except those that pause it:

- Sprites pauses within seconds, and Gregale freezes a session after 30 seconds without a
  call. Both stop the compute charge.
- Cloudflare waits 10 minutes by default and Daytona 15.
- E2B ends the sandbox after 5 minutes by default, or pauses it if you ask. Modal and
  Vercel run until the timeout, which is 5 minutes unless you raise it.

So the same agent can be billed for 10 hours on one service and 40 on another. Our tables
count billed hours and leave this out, because it depends on your agent.

**2. The monthly minimum.** E2B's rate is low, but sessions over one hour or more than 10
at once need Pro at $150 a month. Modal Team is $250 with $100 of credit.

**3. What is stored.** Paused sandboxes keep a disk. Daytona bills it after the first 5
GiB. Gregale includes 10 GiB on Hobby and doesn't bill more during the beta; the planned
price is $0.03 per GiB a month.

**4. What happens at the limit.** An agent in a loop spends money at night. Check that you
can set a cap that stops the work and doesn't only send an email. On Gregale, sandboxes
count toward the [spend cap](/articles/hard-cloud-spend-caps) and stop when it's reached.

## Work out your own cost

1. Count sessions in a month, and the minutes each one is up.
2. Measure how much of that time the CPU works. For coding agents it's often low, because
   the model is thinking.
3. Price the reserved memory for all the minutes. Price the CPU for all of them, or only
   for the busy ones, as the vendor bills it.
4. Add the monthly plan you need for the session length and the number at once.
5. Take off the free credit, and mark whether it comes back every month.

On Gregale the formula is short: (memory in MB + 8) ÷ 1024 × hours × $0.05, after the
GB-hours in your plan. The least it bills for is 256 MB. After a real session,
`gregale sandbox session usage <id>` shows what it used and cost.

## The rates we used

| Sandbox    | CPU per hour                                          | Memory per GB-hour | Plan                                                     |
| ---------- | ----------------------------------------------------- | ------------------ | -------------------------------------------------------- |
| E2B        | $0.0504 per vCPU                                      | $0.0162            | Hobby $0, Pro $150                                       |
| Daytona    | $0.0504 per vCPU                                      | $0.0162            | No fee                                                   |
| Modal      | $0.1419 per physical core, which it counts as 2 vCPUs | $0.0240            | Starter $0 with $30 credit                               |
| Vercel     | $0.128 per vCPU, when active                          | $0.0212            | Hobby $0 with 5 CPU-hours, Pro $20 with $20 credit       |
| Cloudflare | $0.072 per vCPU, when active                          | $0.0090            | Workers Paid $5                                          |
| Sprites    | $0.0385 per CPU, when used                            | $0.0219            | No fee                                                   |
| Gregale    | Included                                              | $0.0500            | Free 20 GB-hours, Hobby $10 with 200, Pro $30 with 1,000 |

Price isn't the only difference. For isolation, limits and who each one suits, read
[Best sandbox for AI agents](/articles/best-sandbox-for-ai-agents).

## Sources

[E2B billing](https://docs.e2b.dev/billing),
[Daytona billing](https://www.daytona.io/docs/en/billing/),
[Modal pricing](https://modal.com/pricing),
[Vercel Sandbox pricing](https://vercel.com/docs/sandbox/pricing),
[Cloudflare Containers pricing](https://developers.cloudflare.com/containers/pricing/),
[Fly.io Sprites](https://fly.io/sprites/) and
[Gregale plans](/docs/plans).
