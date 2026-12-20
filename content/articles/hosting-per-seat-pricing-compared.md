**Of the hosting platforms most teams compare, Vercel is the one that
charges per developer seat: Pro includes one deploying seat in its $20 a
month fee, and each additional Owner or Member seat is $20 a month.**
Viewer seats are free. Netlify Pro is $20 a month with unlimited members.
Render Pro is $25 a month plus compute with unlimited seats. Railway charges
per workspace with seats included. Fly.io lets you invite your whole team on
pay-as-you-go, and Supabase lists unlimited members on every plan. On
Gregale, a team organization has its own plan and no per-seat fee: Hobby
($10 a month) seats 10 members, Pro ($30) 50 and Scale ($99) 200. Prices
checked December 9, 2026.

## Seat pricing compared

| Platform | Cheapest plan for a team                     | Per-seat fee                                    | Free seat types                          | Member limit                                 |
| -------- | -------------------------------------------- | ----------------------------------------------- | ---------------------------------------- | -------------------------------------------- |
| Vercel   | Pro, $20 a month (1 deploying seat included) | $20 a month per extra Owner or Member seat      | Viewer (read-only) seats; 1 billing seat | Viewer seats unlimited                       |
| Netlify  | Pro, $20 a month                             | None                                            | –                                        | Unlimited members                            |
| Render   | Pro, $25 a month plus compute                | None                                            | –                                        | Unlimited seats on Pro; Hobby has 1          |
| Railway  | Hobby, $5 a month                            | None ("the fee is per workspace, not per seat") | –                                        | Hobby: 3 members per project; Pro: unlimited |
| Fly.io   | Pay As You Go, $0 a month plus usage         | None                                            | –                                        | Free: 1 user                                 |
| Supabase | Free                                         | None                                            | –                                        | Unlimited on every plan                      |
| Gregale  | Hobby, $10 a month for the organization      | None                                            | –                                        | Hobby 10, Pro 50, Scale 200; Free 0          |

Vercel also has a Hobby plan, but it has one developer seat, so a team
starts on Pro. Render's Hobby workspace has one seat. Roles also differ:
Render Pro has Admin and Developer roles, with Viewer and Billing on Scale
and Enterprise. Supabase adds read-only roles on its $599 Team plan.

## What a five-person team pays for seats

Seat cost only, before usage, compute and bandwidth:

| Platform      | Five developers                                              |
| ------------- | ------------------------------------------------------------ |
| Vercel Pro    | $100 a month: $20 including one seat, plus 4 × $20           |
| Netlify Pro   | $20 a month                                                  |
| Render Pro    | $25 a month plus compute                                     |
| Railway       | Pro, because Hobby allows 3 members per project; no seat fee |
| Fly.io        | $0 plus usage                                                |
| Gregale Hobby | $10 a month for the organization                             |

Viewers change the picture on Vercel: someone who only reads logs and
deployments can have a free Viewer seat. The fee applies to people who
deploy or manage the project.

Seat fees are not the whole bill. Compare the plan's included usage and
what happens when an app sits idle; see
[scale-to-zero pricing compared](/articles/scale-to-zero-pricing-compared)
and [Vercel alternatives](/articles/vercel-alternatives).

## How team access works on Gregale

Every account has a personal organization, which can't take members. For
a team, create an organization, put it on a paid plan and invite people:

```bash
gregale org create --name "Acme" acme
gregale --org acme billing plan hobby
gregale org members invite --org acme --email ada@example.com --role developer
```

A new organization starts on Free, which has no seats for other members.
Inviting someone there fails with `403 org_invitation_cap_exceeded`, and the
error names the upgrade. `gregale org usage --org acme` shows how many
seats are in use.

The organization owns its apps, projects, managed Postgres databases,
buckets, plan, budgets and billing. Put `--org acme` before a command to
act for it:

```bash
gregale --org acme deploy                 # the new app belongs to acme
gregale --org acme add postgres           # so does the database
gregale --org acme billing status
```

Each member has one role:

| Role        | Can                                                                                                                                                                                               |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `owner`     | Everything an admin can, plus change roles, remove members, change the plan, require two-factor authentication, transfer ownership and delete the organization. There is exactly one owner.       |
| `admin`     | Everything a developer can, plus delete apps and projects, change access and security settings, manage databases and storage, invite members other than admins, and manage organization API keys. |
| `developer` | Read apps and logs, change app settings, deploy, manage secrets, approve releases, attach databases and storage, and use queues. This is the default for an invitation.                           |
| `viewer`    | Read apps, logs, projects, databases, storage and queues. Changes nothing.                                                                                                                        |
| `billing`   | Manage billing details and the organization's name, and read usage. Can't see apps.                                                                                                               |

An action your role doesn't allow fails with `403 org_role_forbidden`. For
CI and agents, create organization API keys with
`gregale org key create --org acme` instead of sharing a person's key.

## Limits

- **Free has no team seats.** A team organization needs Hobby or above,
  billed separately from each member's personal account.
- **Seats are capped per plan:** 10 on Hobby, 50 on Pro and 200 on Scale.
  Vercel, Netlify Pro, Render Pro and Supabase list no cap on members.
- **Organizations are in beta.**
- **Every number here can change.** Prices and limits come from each
  vendor's pricing page on December 9, 2026.

## Sources

Gregale facts come from the [account docs](/docs/account#members-roles-and-invitations),
[Invite people to an organization](/docs/account-invite-members) and `gregale org` help in CLI rc.398. This page was written from the docs;
we did not create a test organization for it. Other platforms, checked
December 9, 2026:
[Vercel pricing](https://vercel.com/pricing),
[Vercel Pro plan](https://vercel.com/docs/plans/pro-plan),
[Netlify pricing](https://www.netlify.com/pricing/),
[Render pricing](https://render.com/pricing),
[Railway pricing](https://railway.com/pricing),
[Fly.io pricing](https://fly.io/pricing?view=full),
[Supabase pricing](https://supabase.com/pricing).

For a whole team stack with staging, [team hosting cost for an API, worker and Postgres](/articles/team-hosting-cost-api-worker-postgres) adds compute and databases to the seat prices.
