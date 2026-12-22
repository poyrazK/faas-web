**Limit failed sign-ins, and leave successful ones alone.** A normal rate
limit counts every request, so it also slows down a busy office or a user on
two devices. A better rule spends its budget only when your app answers `401`.
On Gregale (we run it) that is one command and no code in your app. In our
test, 20 correct sign-ins in a row all worked, while someone guessing passwords
was stopped with `429` after four wrong answers.

| What we sent                           | Result                       |
| -------------------------------------- | ---------------------------- |
| 20 correct sign-ins, one after another | 20 × `200`                   |
| Wrong passwords for one user           | 4 × `401`, then `429`        |
| Another user signing in at that moment | `200`                        |
| The guessed user's correct password    | `429`, then `200` after 11 s |

## Add the rule

```sh
gregale edge rule create --app my-api --kind throttle \
  --match-host @app --match-path /login --match-method POST \
  --throttle-requests-per-second 0.1 --throttle-burst 5 \
  --throttle-key-by composite \
  --throttle-key-field ip --throttle-key-field header:x-username \
  --throttle-count-status 401
```

`--throttle-count-status 401` is the part that matters. Every sign-in goes
through while there is budget left, but only a `401` uses some of it.

The budget here is 5 wrong answers at once, then one more every 10 seconds.
Each pair of IP address and username has its own. The refusal comes from the
edge, before your app is called, so guessing doesn't wake an app that is asleep
or add running time.

Edge rules are in beta on every plan, Free included.

## Send the username where the rule can see it

The rule can read an IP address or a header, but not the body of the request.
So the sign-in form has to repeat the username in a header:

```js
await fetch('/login', {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-username': username },
  body: JSON.stringify({ username, password }),
});
```

**Check that the two match.** The header comes from the client. An attacker
could send a new header each time and keep guessing the same account. Refuse
that request before you look at the password:

```js
if (req.headers['x-username'] !== body.username) {
  return res.status(401).json({ error: 'invalid_login' });
}
```

If you can't change the form, use `--throttle-key-by ip` and drop the two
`--throttle-key-field` options. People behind one office or mobile network then
share a budget, so make it larger.

## What this does and doesn't stop

| Attack                                        | Does the rule stop it?             |
| --------------------------------------------- | ---------------------------------- |
| One machine guesses many passwords for a user | Yes                                |
| One machine tries one password on many users  | No, each username has a new budget |
| Thousands of machines guess one account       | No, each address has its own       |
| Someone signs in with a stolen password       | No, that sign-in is correct        |

For the second row, add another rule with `--throttle-key-by ip`, a larger
burst and the same `--throttle-count-status 401`.

For the third, count failures per account inside your app. OWASP recommends
tying the counter to the account and not the address, because an attacker can
use many addresses. Its cost is that anyone who knows a username can lock that
person out, so prefer a growing delay to a hard lock.

For the last row you need multi-factor sign-in or a check against leaked
passwords. No rate limit helps.

## Tell the user what happened

A limited request gets `429` with the code `rate_limited`. Show something
useful: "Too many wrong passwords. Try again in a few seconds." Don't say
whether the account exists.

The right password is refused too while the budget is empty. In our test it
worked after 11 seconds, when one more try had been earned. Make sure your
password reset page isn't under the same rule, or a locked-out user has nowhere
to go.

## What we tested

We ran this in production on December 22, 2026, against a small Node.js 24 app
with the rule above.

- **Correct sign-ins:** 20 of 20 answered `200`. A plain limit of 5 would have
  refused most of them.
- **Wrong guesses:** four `401` answers, then `429` in about 0.47 seconds,
  most of it network distance. We had set the burst to 5 and expected five.
  Treat the number as close, not exact. Gateways share the count, and a fast
  burst can also go slightly over.
- **The app's own counter:** 26 sign-ins reached it in the whole test. The
  refused ones never did.

We didn't test a distributed attack or the rule under heavy load.

## How the options compare

| Option                   | Counts only failures    | Good to know                                      |
| ------------------------ | ----------------------- | ------------------------------------------------- |
| Gregale edge rule        | Yes, by response status | Beta, every plan; the app must run on Gregale     |
| Cloudflare rate limiting | On Business and above   | Free has 1 rule that counts requests over 10 s    |
| Your identity provider   | Usually, built in       | Read its limits; often fixed or per project       |
| Counter in your own code | Yes, any rule you like  | Needs shared storage; every guess still runs code |

Checked on December 22, 2026.

**Choose another option when:**

- **Someone else checks the password.** If a hosted identity provider handles
  sign-in, use its limits. The request never passes through your app.
- **Your site is already behind Cloudflare on a Business plan.** Its rule can
  count by response code, and a second layer adds little.
- **You need account locks with an admin screen.** That belongs in your user
  database.

## Check it yourself

1. Create the rule with `--mode log` first. It records what it would refuse
   and refuses nothing.
2. Sign in correctly 20 times. Every one should work.
3. Send ten wrong passwords for a test user. The last ones should be `429`.
4. Sign in as another user from the same machine. It should work.
5. Run `gregale edge rule events --app my-api` and look for real users.
6. Create the rule again without `--mode log`.

## Sources

Gregale facts come from the run above and the
[login limit guide](/docs/login-rate-limits). Others, checked December 22,
2026:
[OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html),
[Cloudflare rate limiting rules](https://developers.cloudflare.com/waf/rate-limiting-rules/).

## Related

- [Rate-limit an API per IP without code](/articles/rate-limit-api-per-ip-without-code)
- [Test edge rules before you turn them on](/articles/edge-rules-rate-limiting-trace-testing)
- [What a 429 answer means](/articles/429-too-many-requests)
- [Build a waitlist page that survives launch day](/articles/build-launch-day-waitlist)
