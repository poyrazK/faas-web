**Your app can use Stripe, Resend or OpenAI without ever holding the key.** On Gregale you
give the key to your account, not to the app. The app sends its request to a local address.
Gregale adds the key on the way out, after checking that this app may make this call.

We tested it in production on December 26, 2026. An app called a provider that we had built
for the test, with a key it was not allowed to see:

| What we did                                               | What happened                                                    |
| --------------------------------------------------------- | ---------------------------------------------------------------- |
| Searched the app's settings and its process for the key   | Not there. The app sees a placeholder                            |
| Made an allowed call                                      | It worked. After the first one, 13 to 18 ms there and back       |
| Tried to delete something                                 | Refused: only `GET` and `POST` were allowed                      |
| Tried an admin path, then the same path through `/v1/../` | Both refused                                                     |
| Tried from another app in the same account                | Refused: that app was not connected to the provider              |
| Sent 20 calls at once with a limit of 5                   | 5 answered, 15 refused with `429`                                |
| Switched the provider off for 8 seconds                   | The app got the provider's error at once, and later worked again |

## The problem with a key in the app

A key in an environment variable works. It is also readable for everything that runs in the
app: each library you installed, a debug page that prints the settings, and a coding agent
that opens a shell.

A stolen key works from anywhere, for everything the provider allows, until somebody
notices. You find out from the bill.

If the app never has the key, there is nothing to steal. An attacker inside the app can
still make the calls that you allowed, at the speed you allowed, and only from there.

## Set it up

You describe the provider once. This example is an email service, and the only thing your
apps may do is send:

```bash
curl -X POST https://api.gregale.dev/v1/outbound/integrations \
  -H "Authorization: Bearer $GREGALE_TOKEN" -H "Content-Type: application/json" \
  -d '{
    "name": "email",
    "origin": "https://api.resend.com",
    "allowed_methods": ["POST"],
    "allowed_path_prefixes": ["/emails"]
  }'
```

Then add the key and connect an app:

```bash
curl -X PUT https://api.gregale.dev/v1/outbound/integrations/$ID/credential \
  -H "Authorization: Bearer $GREGALE_TOKEN" -H "Content-Type: application/json" \
  -d '{"authorization": "Bearer re_..."}'

curl -X PUT https://api.gregale.dev/v1/apps/my-app/outbound-bindings/$ID \
  -H "Authorization: Bearer $GREGALE_TOKEN"
```

Gregale stores the key sealed. No request returns it, also not to you. When you need a new
one, send the second command again.

In the app, the address changes and the key disappears:

```js
const res = await fetch(`${process.env.GREGALE_OUTBOUND_URL}/i/${EMAIL_ID}/emails`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ from, to, subject, html }),
});
```

There is no password for this address either. Gregale knows which app is calling, because
each app runs in its own virtual machine.

**For AI providers there is a shortcut**, which is what we used in the test. It sets the
provider up, takes the key from your shell and connects the app. The OpenAI library then
works without a change:

```bash
gregale add ai --app my-app --provider openai --name openai --key-env OPENAI_API_KEY
```

## Limit what can go wrong

Each provider gets its own limits:

- **Calls per second**, and how many at the same time.
- **Calls per day**, for the provider and for each app.
- **Methods and paths.** One app can get less than the others, never more.
- **A pause after repeated errors**, so that your app doesn't wait for a provider that is down.

You can't set a limit above your plan. These are the largest:

| Plan  | Requests per day | Per second | At the same time | Longest call |
| ----- | ---------------: | ---------: | ---------------: | -----------: |
| Hobby |        1,000,000 |         20 |               50 |         60 s |
| Pro   |       10,000,000 |        100 |              250 |        120 s |
| Scale |      100,000,000 |        500 |            1,000 |        300 s |

We tested the calls per second, the methods and the paths. We did not test the daily limit
or the pause after errors.

## When it doesn't fit

> **Beta:** Outbound integrations are in beta on the Hobby, Pro and Scale plans. Behavior and
> limits can change before general availability.

- **The provider must take its key in the `Authorization` header.** Some want a signature
  calculated from each request, or a client certificate. For those, keep the key in
  [sealed secrets](/docs/secrets).
- **Your library must let you change the address.** Most do. A few have it built in.
- **Pull request previews and staging are refused.** Only production may call a provider, so a
  test can't send real email by accident.

## How others do it

| Platform                  | Calling an outside API without a key in the app                                                 |
| ------------------------- | ----------------------------------------------------------------------------------------------- |
| **Gregale**               | Any HTTPS API with an `Authorization` header. The key never reaches the app                     |
| **Vercel Connect**        | Keeps keys and sign-ins for you. For an API key, your code asks at runtime and receives the key |
| **Vercel AI Gateway**     | For AI providers. The app signs in to the gateway instead                                       |
| **Cloudflare AI Gateway** | For AI providers. The gateway adds the stored key                                               |
| **Cloudflare Workers**    | Secrets are stored encrypted, and your code reads them while it runs                            |

Checked against each vendor's public documentation on December 26, 2026:
[Vercel Connect](https://vercel.com/docs/connect),
[Vercel AI Gateway](https://vercel.com/docs/ai-gateway/authentication-and-byok/byok),
[Cloudflare AI Gateway](https://developers.cloudflare.com/ai-gateway/configuration/bring-your-own-keys/),
[Cloudflare Workers](https://developers.cloudflare.com/workers/configuration/secrets/).

The [outbound integration documentation](/docs/outbound-integrations) has every setting, and
the [feature page](/features/zero-secret-outbound) shows how it fits with sealed secrets. If
a coding agent sets up your app, see
[how it can do that without seeing the secrets](/articles/let-coding-agent-set-up-app-without-seeing-secrets).
To give an agent its own limits as well, read
[how to choose a host for coding agents](/articles/best-cloud-for-ai-coding-agents).
