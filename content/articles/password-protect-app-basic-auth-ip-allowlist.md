**You can put a password in front of any app with one command, and you don't touch its code.**
On Gregale the check happens before a request reaches your app. Whoever doesn't know the
password sees nothing of it, and a sleeping app stays asleep.

We locked an app in production on December 26, 2026, and tried to get in:

| What we tried                                | What came back                                    |
| -------------------------------------------- | ------------------------------------------------- |
| No password, a few seconds after the command | `401`                                             |
| The right name and password                  | `200`                                             |
| Ten wrong passwords in a row                 | `401` each time, then `429` for our whole network |
| The right password during that block         | `429` too, until the minute was over              |
| Only another network allowed                 | `403`                                             |
| Only our own address allowed                 | `200`                                             |
| 16 refused requests in 90 seconds            | The app fell asleep on time                       |

## Lock an app

```bash
# A name and a password (Pro, Scale)
gregale app update my-api --public-auth basic --basic-user team --basic-pass "$PASS"

# Only the addresses of your office or VPN (Pro, Scale)
gregale app update my-api --public-auth ip_allowlist --ip-allowlist 203.0.113.0/24 --ip-allowlist 198.51.100.7/32

# Only callers with an API key of your account (Hobby, Pro, Scale)
gregale app update my-api --public-auth bearer

# Open it to everyone again
gregale app update my-api --public-auth open
```

You don't deploy anything for this. Each command replaces the lock that was there before, so an
app has one kind of lock at a time.

A visitor with a browser gets the usual window that asks for a name and a password. A script
sends them along:

```bash
curl -u "team:$PASS" https://my-api.gregale.app/
```

## Which lock to choose

| You want to                                        | Use             | Plans             |
| -------------------------------------------------- | --------------- | ----------------- |
| Show a test site to a client                       | `basic`         | Pro, Scale        |
| Keep an admin tool inside the office               | `ip_allowlist`  | Pro, Scale        |
| Let only your own scripts and services call an API | `bearer`        | Hobby, Pro, Scale |
| Accept calls from one partner with fixed addresses | `ip_allowlist`  | Pro, Scale        |
| Let nobody in but Gregale's own scheduled jobs     | `internal_only` | All               |

**A shared password is not a login.** Everybody uses the same one, and you can't see who did
what. For accounts of your users, use a [sign-in in your app](/docs/auth). If only one path
should be closed, or one country, use [edge rules](/docs/edge-rules). They work on parts of an
app, and these locks work on all of it.

## How each lock works

- **Password.** It must be 12 to 256 bytes long, and Gregale stores it encrypted. After 10 wrong passwords in a minute from one network (an IPv4 /24 or IPv6 /64), that network gets `429` until the minute is over. In an office, one person with an old password can block the others for that minute.
- **Addresses.** Write a range such as `203.0.113.0/24`, or `/32` for a single address. Use the address that the internet sees, not one like `192.168.1.5`. A `/0` range is refused. Pro apps can list 16 ranges and Scale apps 64.
- **API key.** Callers send `Authorization: Bearer KEY` with a key of your account that may read
  apps. We checked that a call without a key gets a `401`. We did not repeat the test with a key
  this time.
- **Not in your plan?** The command fails with a clear code, such as
  `plan_public_auth_basic_not_allowed`, and nothing changes.

## Two things to think of

**Webhooks and health checks from outside are locked out too.** If Stripe or an uptime service
calls your app, it now gets a `401`. Put those pages into a small app of their own, or lock
only the private paths with edge rules.

**An address list needs care.** Your home connection may get a new address tomorrow. Before you
close the window, check that you can still get in. You can always open the app again from the
command line, because the lock is only in front of the app and not in front of your account.

## How other platforms do it

| Platform    | A password without code                                                             | Only some addresses                     |
| ----------- | ----------------------------------------------------------------------------------- | --------------------------------------- |
| **Gregale** | One command, on Pro and Scale                                                       | One command, on Pro and Scale           |
| **Vercel**  | Password Protection, $20 a month for each protected project on Pro                  | Trusted IPs, on Enterprise              |
| **Render**  | We found none in the documentation                                                  | For web services on Scale or Enterprise |
| **Railway** | No. A Railway employee says that your app has to do it                              | We found none in the documentation      |
| **Fly.io**  | "There isn't a built-in way," says an answer in the forum. You run a proxy yourself | We found none in the documentation      |
| **Heroku**  | An add-on buildpack, or code in your app                                            | Trusted IP ranges, for Private Spaces   |

Checked on December 26, 2026:
[Vercel](https://vercel.com/docs/deployment-protection/usage-and-pricing),
[Render](https://render.com/docs/inbound-ip-rules),
[Railway](https://station.railway.com/questions/http-basic-authentication-87aa0ba7),
[Fly.io](https://community.fly.io/t/protecting-review-apps-with-basic-auth/26830),
[Heroku buildpack](https://elements.heroku.com/buildpacks/makairaio/htpasswd-buildpack),
[Heroku address ranges](https://devcenter.heroku.com/articles/private-spaces-trusted-ip-ranges).

## What it costs

The locks have no price of their own. API keys start with Hobby ($10 a month). Passwords and
address lists come with Pro ($30 a month) and Scale ($99 a month). Refused requests never reach
the app, so they don't cost running time either. See [pricing](/pricing).

## Test your own lock

1. Set the password and open the app in a private window. It must ask you.
2. Call it with `curl` and no password. You should see `401`.
3. Try each page that a partner or a webhook uses.
4. Write down who has the password, and change it when somebody leaves.

## Related

- [Every rule for locks](/docs/auth#app-access-control)
- [Limit how often one visitor can call](/articles/rate-limit-api-per-ip-without-code)
- [Send security headers without code](/articles/add-security-headers-hsts-csp-without-code)
- [Keep a scheduled job private](/articles/private-cron-endpoint)
