**Clerk includes organizations: accounts that belong to several companies, an
invitation flow, roles and a company switcher. Supabase Auth identifies the
person, and you build companies, invitations and roles as tables with
row-level security. Choose Clerk when that screen work would delay the
product. Choose Supabase Auth when your data already lives in Supabase and
the rules are simple. In both, decide how fast a removed member must lose
access: in our test, a policy that trusted the token kept a removed member's
access until the token expired.**

| One person in two companies  | Clerk                                          | Supabase Auth                                    |
| ---------------------------- | ---------------------------------------------- | ------------------------------------------------ |
| Company accounts             | Built in, up to 20 members each without add-on | Your `organizations` table                       |
| Switching company            | Prebuilt switcher; each tab keeps its own      | Your interface and state                         |
| Invitation email             | Built in; admins invite                        | Your token table, email and accept page          |
| Roles                        | Admin and Member; custom permissions           | A column and policies                            |
| Copy of members in your data | Webhooks, which can arrive late or fail        | Already in your database                         |
| Token lifetime               | 60 seconds                                     | 1 hour by default, 5 minutes recommended minimum |
| 10,000 users, 500 companies  | $525 a month                                   | $25 a month, database included                   |

## What we tested

On 22 December 2026 we modeled the Supabase side on local PostgreSQL 17.12:
one user in Acme and Globex, five invoices per company, and policies tested
with the user's claims. We then removed the user from Acme while keeping the
old token. We also accepted one invitation twice at the same moment. Clerk's
behavior and both price lists come from their documentation on that day; we
didn't run Clerk.

## Why revocation needs a decision

| Policy on invoices                  | Before removal    | After removal, old token |
| ----------------------------------- | ----------------- | ------------------------ |
| Trusts the company in the token     | Reads 5 Acme rows | Still reads 5 Acme rows  |
| Checks the membership table as well | Reads 5 Acme rows | Reads 0                  |

The user still saw Globex in both cases, as intended.

### On Supabase

Look the membership up in the database for each request:

```sql
create function is_member(o text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.org = o and m.user_id = auth.uid())
$$;

create policy by_membership on invoices for select to authenticated
  using (org = (select auth.jwt() ->> 'org')
         and (select is_member(auth.jwt() ->> 'org')));
```

Removal then takes effect on the next request. Signing a user out isn't
enough, because Supabase access tokens stay valid until they expire.

### On Clerk

The session token carries the active company and role and lives for 60
seconds, so a removed member loses access within about a minute without extra
code. If your backend keeps its own copy of memberships through webhooks,
that copy can lag. Trust the token for access, and use the copy for lists.

## Why invitations take longer than they look

An invitation must survive being opened twice, forwarded, and opened late.
In our test, two simultaneous accepts of one invitation created one
membership, because the update only succeeds while `accepted_by` is empty.
An expired invitation created none. You also need an email, a page for people
without an account, and a decision for when the signed-in address differs
from the invited one. Clerk covers these; on Supabase, plan two to four days.

One Clerk detail matters if people keep two companies open: the session
cookie follows the browser tab in front. Send the company's ID with each
background request, and compare it with the token on the server.

## What it costs

| 10,000 returning users | Clerk Pro     | Clerk Pro with B2B add-on | Supabase Pro |
| ---------------------- | ------------- | ------------------------- | ------------ |
| 80 companies           | $25           | $125                      | $25          |
| 500 companies          | Add-on needed | $525                      | $25          |

Clerk includes 50,000 monthly retained users and 100 monthly retained
companies per app. The $100 add-on removes the 20-member limit, and each
company past 100 costs $1 a month before volume discounts. A company counts
when it has at least two members and one of them came back that month.
Single sign-on adds $75 a month per company connection after the first;
Supabase charges $0.015 per user on SSO after 50.

## Which to pick

- **Clerk** when customers are companies from day one, administrators manage
  their own members, and speed of delivery matters more than the monthly fee.
- **Supabase Auth** when companies are small teams with two roles, the data is
  in Supabase, and you want rules and members in one transaction.
- **Both** is supported: Clerk signs users in, and Supabase accepts its tokens
  as a third-party provider. You pay both, and policies read Clerk's claims.

## Verify it

Create one user in two companies. Open each company in its own tab, load a
list in both, and check that no row crosses. Remove the user from one company
and time how long that tab keeps working. Accept one invitation twice.

## On Gregale

Gregale (we run it) hosts the API behind either choice. Your code verifies
the provider's token and reads memberships from Postgres, with the same
policies as above if you use the [Data API](/docs/data-api-authorization),
which is in beta and checks tokens against the issuer you configure. For
prebuilt member management screens, Clerk is the better answer; Gregale
doesn't replace them.

Related: [Supabase Auth pricing with SSO](/articles/supabase-auth-pricing-sso),
[Supabase Auth with Next.js previews](/articles/supabase-auth-nextjs-previews-separate-backend) and
[custom domains for SaaS customers](/articles/custom-domains-for-saas-customers).

Sources: our tests; [Clerk pricing](https://clerk.com/pricing),
[organizations](https://clerk.com/docs/guides/organizations/overview) and
[session tokens](https://clerk.com/docs/guides/how-clerk-works/overview);
[Supabase sign-out](https://supabase.com/docs/guides/auth/signout) and
[pricing](https://supabase.com/pricing).
