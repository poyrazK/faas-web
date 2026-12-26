**On Gregale your app has the most important security headers from the first minute, and one
command adds the rest.** You don't change your code, and you don't release anything. It also
works for an app that somebody else wrote.

A `Content-Security-Policy` is the header that matters most. It tells the browser which scripts
may run on your page. We tried that on December 26, 2026. Our shop page had one script of its
own, and a second one that we had put into the page like an attacker would:

|                       | Without the rule           | With the rule                    |
| --------------------- | -------------------------- | -------------------------------- |
| The shop's own script | Ran                        | Ran                              |
| The injected script   | **Ran**                    | Stopped by the browser           |
| `X-Frame-Options`     | `SAMEORIGIN`, from the app | `DENY`, from the rule            |
| Until it worked       |                            | About a second, without a deploy |

## What you get without doing anything

| Header                      | On your app's own address             | On your own domain                |
| --------------------------- | ------------------------------------- | --------------------------------- |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` | `max-age=31536000`                |
| `X-Content-Type-Options`    | `nosniff`                             | `nosniff`                         |
| `Referrer-Policy`           | `strict-origin-when-cross-origin`     | `strict-origin-when-cross-origin` |
| `X-Frame-Options`           | none                                  | none                              |
| `Permissions-Policy`        | none                                  | none                              |

The first one tells browsers to use only HTTPS for a year. If your app sends one of these
headers itself, Gregale leaves your value alone.

## Add the rest

```bash
gregale edge rule create --app my-app --kind headers --match-host @app --match-path '/**' \
  --headers-response-set "Content-Security-Policy:default-src 'self'; frame-ancestors 'none'" \
  --headers-response-set 'X-Frame-Options:DENY' \
  --headers-response-set 'Permissions-Policy:camera=(), microphone=(), geolocation=()'
```

In plain words: only scripts, styles and images from my own site, nobody may put my page into a
frame, and no page may ask for the camera, the microphone or the location.

- **`'/**'` is important.** Without `--match-path`, a rule matches only the root path `/`.
- **`@app`** covers every address of the app, and domains you add later.
- **`set`** replaces what your app sends. `--headers-response-add` appends a value, and
  `--headers-response-remove` takes a header away.

Look at the result:

```bash
curl -sI https://my-app.example.com/ | grep -i -E 'strict-transport|content-security|x-frame|permissions'
```

## Don't break your own page

A strict policy also stops scripts that you want: a payment form, a chat window, your
statistics. Ask the browser to only report at first:

```bash
gregale edge rule create --app my-app --kind headers --match-host @app --match-path '/**' \
  --headers-response-set "Content-Security-Policy-Report-Only:default-src 'self'"
```

Open your most important pages and look at the browser's console. Every line there is something
that would be stopped. Add the good ones to the policy, for example
`script-src 'self' https://js.stripe.com`. When the console stays empty, use the real name of the
header.

Our injected script looked like this in the console:

```text
Executing inline script violates the following Content Security Policy
directive 'default-src 'self''. Either the 'unsafe-inline' keyword, a hash
('sha256-…'), or a nonce ('nonce-…') is required to enable inline execution.
```

Many frameworks put small scripts into the page themselves. Then `'self'` alone is too strict.
Those need a nonce or a hash, and your app has to set it, because it changes with the page.

## HTTPS for all your subdomains

On your own domain, the first header leaves the subdomains out, because Gregale does not serve
your other subdomains. If all of them use HTTPS, add them:

```bash
gregale edge rule create --app my-app --kind headers --match-host @app --match-path '/**' \
  --headers-response-set 'Strict-Transport-Security:max-age=63072000; includeSubDomains; preload'
```

Be sure before you add `preload`. Browsers remember this for two years, and you can't take it back
quickly.

## How other platforms compare

| Platform    | Security headers for a web app, without changing its code               |
| ----------- | ----------------------------------------------------------------------- |
| **Gregale** | Three of them from the start. Any other with one rule, without a deploy |
| **Vercel**  | A `headers` list in `vercel.json`, by path                              |
| **Render**  | A setting for static sites. A web service sends its own headers         |
| **Railway** | No setting. A moderator in its forum says to send them from your code   |
| **Fly.io**  | Fixed headers in `fly.toml`                                             |

Checked on December 26, 2026:
[Vercel](https://vercel.com/docs/project-configuration/vercel-json),
[Render](https://render.com/docs/static-site-headers),
[Railway's forum](https://station.railway.com/questions/how-to-add-custom-http-headers-to-deploy-e284959e),
[Fly.io's forum](https://community.fly.io/t/new-feature-basic-http-response-header-modification/3594).

## What it costs

Nothing extra. Security headers and edge rules are in beta on every plan. A header rule counts
toward the rules an app may have: 5 on Free, 25 on Hobby ($10 a month), 100 on Pro ($30) and 500
on Scale ($99).

## Related

- [Stop attacks before they reach your app](/articles/add-owasp-waf-to-api-without-code)
- [Limit how many requests one address may send](/articles/rate-limit-api-per-ip-without-code)
- [Fix CORS errors without changing the backend](/articles/fix-cors-errors-without-changing-backend-code)
- [Docs: security headers](/docs/security#security-headers-on-your-app),
  [header rules](/docs/edge-rules#headers) and [pricing](/pricing)
