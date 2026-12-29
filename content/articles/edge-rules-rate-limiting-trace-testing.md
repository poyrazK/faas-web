**You can stop bad requests before they reach your app: too many from one person, broken
JSON, or anyone outside your office on the admin pages.** On Gregale you add a rule with one
command, and there is no Nginx or Cloudflare to set up. You can also test what a rule will do
to one exact request before it touches real visitors, and take a change back in a second.

We put three rules in front of a small shop on December 26, 2026:

| What we sent                                       | Answer                      | Did the app see it? |
| -------------------------------------------------- | --------------------------- | ------------------- |
| 12 searches at once, with room for 5               | 5 results and 7 times `429` | Only the 5          |
| An order without an email, or with a made-up field | `422`, with what is wrong   | No                  |
| An order sent as plain text                        | `415`                       | No                  |
| `/admin/users` from outside the office             | `403`                       | No                  |
| A correct order                                    | `201`                       | Yes                 |

A refused request uses no compute, and it doesn't wake an app that is asleep.

## The three rules

```bash
# At most 1 search a second for each visitor, with short bursts of 5
gregale edge rule create --app my-shop --kind throttle \
  --match-host @app --match-path '/search/**' \
  --throttle-requests-per-second 1 --throttle-burst 5 --throttle-key-by ip

# Orders must match this shape
gregale edge rule create --app my-shop --kind validate \
  --match-host @app --match-path /orders --match-method POST \
  --validate-schema @order.schema.json --validate-content-type application/json

# Admin pages only from the office
gregale edge rule create --app my-shop --kind ip \
  --match-host @app --match-path '/admin/**' --ip-allow 203.0.113.0/24
```

`@app` means every address of this app, including the addresses of its pull request
previews. The shape of an order is a normal JSON Schema file:

```json
{
  "type": "object",
  "required": ["email", "quantity"],
  "additionalProperties": false,
  "properties": {
    "email": { "type": "string", "pattern": "^[^@ ]+@[^@ ]+$" },
    "quantity": { "type": "integer", "minimum": 1, "maximum": 20 }
  }
}
```

We use `pattern` for the email on purpose. We first wrote `"format": "email"`, and an order
from `mia` went through. JSON Schema treats `format` as a hint, so don't rely on it.

A refused order tells the sender what to fix, with the code `request_validation_failed` and
a list of fields. A visitor who searches too fast gets a `Retry-After` header.

## Test a rule before it can hurt anyone

The most common accident with rules is locking out your own users. Write down one request
in a file and ask Gregale what would happen to it:

```json
{
  "version": 1,
  "app": "my-shop",
  "request": {
    "url": "https://my-shop.gregale.app/admin/users",
    "method": "GET",
    "client_ip": "198.51.100.7",
    "country": "DE"
  }
}
```

```bash
gregale edge rule trace --config trace.json
# outcome=blocked, response: status=403
```

Nothing is sent to your app. We changed the address to one from the office, and the same
file said the request would pass. You can pretend to be any address or country, which is
hard to do with a browser. Keep a few of these files in your repository. If the result
depends on something live, such as how many searches a visitor has left, the trace says so
and doesn't guess. [Trace files](/docs/edge-rule-trace) lists the fields.

For a rule you are not sure about, add `--mode log`. It only counts what it would have
stopped. Look at the list with `gregale edge rule review`, and switch it on when the list is
right.

## Take a change back

We made the mistake on purpose: a rule on every page that allowed only one address. The
whole shop answered `403`. Then:

```bash
gregale edge rule history --app my-shop
gregale edge rule rollback --app my-shop --to 4 --yes
```

The command took one second, and the next request got the page again. Every change is saved
as a version, so there is always one to go back to.

## What each plan includes

| Rules for each app | Free | Hobby | Pro | Scale |
| ------------------ | ---: | ----: | --: | ----: |
| Total edge rules   |    5 |    25 | 100 |   500 |
| `geo` rules        |    1 |     5 |  25 |   100 |
| `throttle` rules   |    1 |     5 |  25 |   100 |
| `cache` rules      |    0 |     1 |   5 |    20 |

Speed limits and JSON checks work on every plan. Rules by IP address, checks of login tokens
(JWT) and the [cache](/articles/declarative-edge-response-cache) start at Hobby. The
firewall that looks for known attacks starts at Pro. See [pricing](/pricing).

## What rules don't do

- **They don't know your users.** Whether Mia may read order 1001 is still your code's job.
- **They only guard the front door.** Calls between your own apps and scheduled tasks don't
  pass through them.
- **An office address is weak protection alone.** Keep a login on the admin pages too.

## On other platforms

| Platform       | Slow down one visitor                                      | Allow or block addresses                          |
| -------------- | ---------------------------------------------------------- | ------------------------------------------------- |
| **Gregale**    | Yes, on every plan                                         | From Hobby ($10 a month)                          |
| **Vercel**     | Yes, on every plan. 1 rule per project on Hobby, 40 on Pro | Yes, in the same firewall                         |
| **Railway**    | Edge rules have no such action                             | Yes. They can block, allow, challenge or redirect |
| **Render**     | We found no setting for one route                          | On the Scale and Enterprise plans                 |
| **Cloudflare** | Yes, if your domain runs through it. 1 rule on Free        | Yes                                               |

Checked against each vendor's public documentation on December 26, 2026:
[Vercel](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting),
[Railway](https://docs.railway.com/networking/edge-rules),
[Render](https://render.com/docs/inbound-ip-rules),
[Cloudflare](https://developers.cloudflare.com/waf/rate-limiting-rules/).

## Next steps

- [Stop password guessing without slowing real users](/articles/limit-failed-login-attempts)
  counts only failed logins.
- [Block countries or IP ranges](/articles/block-countries-ip-ranges-edge) shows shared
  lists and rules that end by themselves.
- [Check JSON before it reaches your app](/articles/validate-api-requests-with-json-schema-at-the-edge)
  starts in watch mode and gets stricter in steps.
- The [example project](https://github.com/gregale-dev/edge-waf-rate-limit-starter) has
  rules and trace files you can copy.

All options are in [edge rules](/docs/edge-rules) and [security](/docs/security).
[Security at the edge](/features/edge-security) shows the feature with more test results.
