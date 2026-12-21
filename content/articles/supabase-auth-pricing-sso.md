**Supabase Auth includes 100,000 monthly active users on the $25 Pro plan,
then charges $0.00325 each. Users who sign in through SAML single sign-on are
counted separately: 50 are included, then $0.015 each. For 5,000 users the
monthly total goes from $25 with no SSO to $54.25 when 2,000 use it and
$99.25 when everyone does. SSO isn't on the Free plan, and you don't need the
$599 Team plan to offer it to your customers.**

| SSO users out of 5,000 | Supabase Pro, plan included | Amazon Cognito Essentials, login only |
| ---------------------- | --------------------------- | ------------------------------------- |
| 0                      | $25.00                      | $0                                    |
| 50                     | $25.00                      | $0                                    |
| 500                    | $31.75                      | $6.75                                 |
| 2,000                  | $54.25                      | $29.25                                |
| 5,000                  | $99.25                      | $74.25                                |

## What we modeled

A SaaS product with 5,000 monthly active users that stays the same size while
more of its customers turn on single sign-on. Prices were read on 22 December 2026. Supabase's column includes the Pro plan, which also covers a database,
files and functions. Cognito's covers login only, because its first 10,000
direct users are free and SAML users past 50 cost $0.015.

## Why SSO users are counted differently

### A monthly active user is one person per cycle

Supabase counts a user once per billing cycle, when they sign in or refresh a
session. Ten sign-ins by one person are one user. Someone who only appears in
your table and never returns isn't counted.

### SSO means SAML

An SSO user is one whose sign-in goes through a SAML 2.0 identity provider,
such as Okta or Microsoft Entra. "Sign in with Google" is ordinary social
login and falls under the 100,000. This matters in sales calls: a customer
asking for "Google login" may not need SSO at all.

### Third-party login has its own allowance

If users sign in through Clerk or Auth0 and only use Supabase's database,
Supabase counts them as third-party users: 100,000 included on Pro, then
$0.00325.

## Why the identity provider count can matter more

Supabase charges per SSO user and nothing per connected company. Some
services charge per company instead. With 100 staff in each customer company:

| Companies on SSO | Supabase Pro | Clerk Pro |
| ---------------- | ------------ | --------- |
| 1                | $25.75       | $25.00    |
| 3                | $28.75       | $175.00   |
| 10               | $39.25       | $700.00   |
| 40               | $84.25       | $2,575.00 |

Clerk includes one connection, then charges $75 each for the 2nd to 15th and
$60 each from the 16th. One $75 connection equals 5,000 Supabase SSO users.
Clerk's fee buys prebuilt organization screens and a guided setup for the
customer's administrator, so the comparison isn't only price. With Supabase
you build that screen, and add connections with the `supabase sso` commands or
its management API.

## When the next plan changes the result

- **Free to Pro:** the first customer who asks for SAML. That is the real
  price of the feature for a small product: $25, not $0.015.
- **Pro to Team, $599:** SSO for your own staff signing in to the Supabase
  dashboard, SOC 2 reports, 14 days of backups and 28 days of logs. The rates
  for your users stay the same, so Team never lowers this bill.
- **Phone codes:** multi-factor by phone is a separate $75 a month for the
  first project, plus messages.

## Sensitivity: the number you'll get wrong

The uncertain input is how many employees sign in after a customer turns SSO
on. If you planned for 2,000 and 2,400 arrive, the bill moves from $54.25 to
$60.25. User growth matters even less at this size, because the first
100,000 users are included. At 100,000 ordinary users plus 20,000 on SSO, the
total is $324.25.

Three limits to check before promising SSO to a customer:

- Supabase doesn't support SAML single logout. Use session time limits, which
  are on paid plans.
- All connections in a project share one entity ID by default. Microsoft
  Entra customers may need a separate scope each.
- A user who signs in by SAML is a new identity. Decide how their existing
  account's data moves before the switch.

## Verify it

Open the organization's usage page and read "Monthly Active Users" and "SSO
Monthly Active Users" for the last cycle. Multiply only the part above the
allowance. Then list the customers likely to ask for SAML this year, with
their employee counts, and rerun the first table.

## On Gregale

On Gregale (we run it), your API can verify tokens from Supabase Auth, Clerk
or another provider, so the login bill stays with that provider. Apps bill
for running time and pause between requests; the number of users isn't a
billing unit. If login, database and files in one place is what you want,
Supabase Pro at $25 is hard to beat at this size.

Related: [Clerk or Supabase Auth for organizations](/articles/clerk-vs-supabase-auth-organizations),
[Supabase pricing for staging and previews](/articles/supabase-pricing-production-staging-previews) and
[Supabase Auth with Next.js previews](/articles/supabase-auth-nextjs-previews-separate-backend).

Sources: Supabase [pricing](https://supabase.com/pricing), [SSO user
billing](https://supabase.com/docs/guides/platform/manage-your-usage/monthly-active-users-sso)
and [SAML guide](https://supabase.com/docs/guides/auth/enterprise-sso/auth-sso-saml);
[Clerk pricing](https://clerk.com/pricing); [Cognito
pricing](https://aws.amazon.com/cognito/pricing/).
