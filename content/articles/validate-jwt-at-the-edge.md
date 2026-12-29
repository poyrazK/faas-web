**Gregale can check the sign-in token of a request before your app sees it.** A request without a
good token gets `401` in front of the app. If the app is asleep, it stays asleep, and a refused
request costs nothing. You don't change your code.

Such a token is called a JWT. A sign-in service gives it to a user, and the user's app sends it
with each request.

We tried it on December 26, 2026, with a sales report that only signed-in people may read, and with
throwaway signing keys of our own:

| The request comes with                  | Answer            |
| --------------------------------------- | ----------------- |
| A good token                            | `200`, the report |
| No token                                | `401`             |
| A token that has run out                | `401`             |
| A good token for a different app        | `401`             |
| A token signed by somebody else         | `401`             |
| A token that was changed after signing  | `401`             |
| A token that says "I need no signature" | `401`             |
| The home page, without a token          | `200`, still open |

Then we let the app sleep and sent 30 requests without a token. All 30 got `401`, and the app
didn't wake up.

## Set it up

```bash
gregale edge rule create --app my-api --kind jwt \
  --match-host @app --match-path /report \
  --jwt-issuer https://login.example.com/ \
  --jwt-jwks-url https://login.example.com/.well-known/jwks.json \
  --jwt-algorithm RS256 --jwt-audience my-api
```

You find the four values in the settings of your sign-in service:

| Setting           | In plain words                                                                    |
| ----------------- | --------------------------------------------------------------------------------- |
| `--jwt-issuer`    | Who makes the tokens. It must match exactly, also the `/` at the end              |
| `--jwt-jwks-url`  | Where the public keys are, for checking a signature                               |
| `--jwt-algorithm` | How tokens are signed, for example `RS256` or `ES256`                             |
| `--jwt-audience`  | For whom a token is made. Without it, a token for another app of yours would work |

Not sure what is in your tokens? Paste one into our [JWT decoder](/tools/jwt-decoder). It runs in
your browser, sends nothing away, and writes the command for you.

To protect everything below a path, use `--match-path '/api/**'`.

## Who is asking?

Your app gets the checked name of the caller in a header, so it doesn't have to open the token
again:

```js
app.get('/report', (req, res) => {
  const user = req.get('x-faas-edge-jwt-subject'); // user_42
  res.json(reportFor(user));
});
```

Can somebody just send this header and pretend to be another person? We tried. Gregale threw our
fake away and put the real name in.

## What your app still has to do

- **Decide who may see what.** The rule says "this is user 42". Only your app knows if user 42 may
  read this report.
- **Guard other ways in.** The rule is for requests from the internet. It doesn't check calls
  between your own services.
- **Use the right kind of token.** Take the access token that is made for your API, not the ID
  token that is made for the website.

A token stays good until it runs out, even if you block the user a minute earlier. Keep the time
short, for example 15 minutes.

## If a good token is refused

- **`401`**: compare the issuer and the audience letter by letter with what the
  [decoder](/tools/jwt-decoder) shows.
- **`503`**: Gregale can't read the keys. Open the address of the keys in a browser. It has to
  work without signing in.

## Try it on a sample

[Download the example](/examples/api-edge-scenarios.zip) and open its `edge-jwt` folder. It makes
its own test keys and a small app, adds the rule, and sends a good and three bad requests.

## How other platforms compare

| Platform               | Checking a token before the app                                                          |
| ---------------------- | ---------------------------------------------------------------------------------------- |
| **Gregale**            | One rule for a path, from the Hobby plan                                                 |
| **AWS API Gateway**    | A JWT authorizer for a route of an HTTP API. Your code gets the content of the token     |
| **Google API Gateway** | Checks tokens that you describe in an OpenAPI file, as a service in front of your app    |
| **Google Cloud Run**   | For users of a website, its guide says to add code to your service that checks the token |
| **Cloudflare**         | JWT validation is part of API Shield, a paid extra on an Enterprise plan                 |
| **Azure App Service**  | Built-in sign-in can refuse everybody who isn't signed in, with `401` for APIs           |
| **Netlify**            | Opens paths by the role in a token                                                       |

Checked on December 26, 2026:
[AWS JWT authorizers](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-jwt-authorizer.html),
[Google API Gateway](https://docs.cloud.google.com/api-gateway/docs/authenticating-users-jwt),
[Cloud Run end users](https://docs.cloud.google.com/run/docs/authenticating/end-users),
[Cloudflare JWT validation](https://developers.cloudflare.com/api-shield/security/jwt-validation/),
[Azure App Service authentication](https://learn.microsoft.com/en-us/azure/app-service/overview-authentication-authorization),
[Netlify role-based access](https://docs.netlify.com/manage/security/secure-access-to-sites/role-based-access-control/).

## What it costs

Nothing extra. Token rules are in beta on Hobby ($10 a month), Pro ($30) and Scale ($99). There is
no price per check. See [pricing](/pricing).

## Related

- [Put a password in front of an app](/articles/password-protect-app-basic-auth-ip-allowlist)
- [Limit failed logins](/articles/limit-failed-login-attempts)
- [Stop bots before they cost money](/articles/stop-bot-traffic-cloud-bill-shock)
- [Docs: require a valid JWT](/docs/edge-jwt)
