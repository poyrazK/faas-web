**Send a stable ID for each user with every request, and choose the version from
that ID instead of at random.** Then a user who got the new version keeps
getting it for the whole rollout. On Gregale (we make it) you put the ID in the
`Gregale-Version-Key` header, or let Gregale set a cookie for browsers. In our
test with traffic split 80/20, 12 of 20 users without an ID saw both versions
within five requests. With an ID, none did. Gradual releases are in beta on every
plan.

| Traffic split 80/20, 20 users, 5 requests each | Users who saw both versions |
| ---------------------------------------------- | --------------------------- |
| No user ID                                     | 12 of 20                    |
| With `Gregale-Version-Key`                     | 0 of 20                     |

## Why it goes wrong without an ID

A canary sends a small share of **requests** to the new version, not a small
share of **users**. If 20% of requests go to the new version and a page makes
ten requests, most visitors will get a mix. That leads to problems that are hard
to reproduce:

- The page comes from the new version and its script from the old one, so a file
  is missing.
- A form is shown by one version and checked by the other.
- A new button appears, disappears after a reload, and comes back.
- Your error numbers mix two versions for the same person, so you can't tell
  which one annoyed them.

## Apps and APIs: send a header

Use an ID that doesn't change, such as the customer or user ID:

```sh
curl -H 'Gregale-Version-Key: customer-42' https://my-api.gregale.app/account
```

There is nothing to turn on. Gregale works out the version from the app, the
versions in the rollout and the key, so every server picks the same one without
asking a database.

Use the **customer** ID if a whole team should see the same version, or the
**user** ID if people can differ. Don't use an email address. Any stable text up
to 256 bytes works, and your app gets the header too.

If your app calls other Gregale services, pass the header on. Those services
then use it for their own rollouts.

## Websites: use a cookie

A browser loads images and scripts without your code, so it can't add a header.
Let Gregale set a cookie on the first visit:

```sh
gregale app my-api --version-affinity-managed-cookie
```

The cookie is set before the first version is chosen, so the first page and its
files already match. In our test, 15 new visitors made five requests each during
a 50/50 split. None of them saw both versions.

| About the cookie | Value                                           |
| ---------------- | ----------------------------------------------- |
| Name             | `__Host-gregale_version`                        |
| Lasts            | 7 days                                          |
| Flags            | `Secure`, `HttpOnly`, `SameSite=Lax`            |
| Sent to your app | No, Gregale removes it before your code sees it |

If you already set a cookie with a stable visitor ID, use that one:

```sh
gregale app my-api --version-affinity-cookie visitor_id
```

You can use one of the two cookie settings, not both. If your cookie policy
lists every cookie, add this one.

## What happens when the canary grows

Users who are on the new version stay there. New ones join them. We checked this
with 200 made-up customer IDs:

| Step                      | On the new version | Moved back to the old one |
| ------------------------- | ------------------ | ------------------------- |
| 20% of traffic            | 35 of 200          | -                         |
| 20% again, a second round | The same 35        | 0                         |
| 50% of traffic            | 93 of 200          | 0                         |

35 of 200 is 17.5% and not exactly 20%. That's normal: the split is by ID, and
with a few hundred IDs the share is close but not exact. With one very large
customer it can be far off, because that customer goes to one side as a whole.

After a rollback everyone gets the old version again, with or without an ID.

## What the ID doesn't do

- **It doesn't let anyone choose a version.** The traffic split decides how many
  IDs go to each side.
- **It isn't a security check.** Anyone can send any value. Don't use it to
  decide what a user may see.
- **It doesn't pin a user to one running instance.** Keep sessions in a database
  or a signed cookie, as always. An instance can go to sleep between requests.

## What we tested

We ran this on production on December 23, 2026, with a small Node.js 24 app and
two live versions. We set the split by hand at 20% and 50%, and used made-up
IDs. The numbers above are the full results. We didn't test it with another
service behind the first one.

## How the options compare

| Option                      | How it keeps a user on one version             | Good to know                                        |
| --------------------------- | ---------------------------------------------- | --------------------------------------------------- |
| Gregale version key         | Header or cookie, worked out from the ID       | Works for any container or function                 |
| Vercel Rolling Releases     | A cookie, set from details like the IP address | Pro and Enterprise plans                            |
| Vercel Skew Protection      | Ties a page to the backend it came with        | Solves the "page and script don't match" case only  |
| Load balancer sticky cookie | Ties a browser to one group of servers         | You set up the groups and the split yourself        |
| Feature flag service        | Your code asks for each user                   | Finest control; you write and later remove the code |

Checked on December 23, 2026.

**Choose a feature flag when** you want to pick the users yourself, for example
your own team first and then five customers you've talked to. A canary picks them
for you.

## Check it yourself

1. Deploy a version with a visible difference and give it 20% of the traffic.
2. Call your app ten times without a header. You'll probably see both versions.
3. Call it ten times with `Gregale-Version-Key: test-1`. You'll see one.
4. Try `test-2`, `test-3` and so on until one lands on the new version.
5. Raise the split to 50% and call that one again. It should not move.

## Sources

Gregale facts come from the run above and
[the version key guide](/docs/rollouts-sticky-revisions). Others, checked
December 23, 2026:
[Vercel Rolling Releases](https://vercel.com/docs/rolling-releases),
[Vercel Skew Protection](https://vercel.com/docs/skew-protection).

## Related

- [Gradual releases on Gregale: nobody, some, everybody](/features/gradual-releases)
- [Test a new version before any user gets it](/articles/test-new-version-in-production-before-users)
- [Canary deployments with automatic rollback](/articles/canary-deploys)
- [Canary, blue-green or rolling deployment](/articles/canary-deploys#canary-blue-green-or-rolling)
