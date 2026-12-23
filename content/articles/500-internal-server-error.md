**A 500 Internal Server Error means your app hit a condition it didn't handle
and couldn't finish the request.** Usually an exception was thrown and nothing
caught it, so the framework sent a generic 500 instead of a response. The
status says nothing about the cause: the cause is in your app's logs, next to a
stack trace. To fix it, find the failed request in the logs, read the error,
and fix the code path or the configuration it hit.

The HTTP standard, RFC 9110, defines 500 as the server having "encountered an
unexpected condition that prevented it from fulfilling the request".

## 500 vs 502 vs 503 vs 504

| Status                                                           | Who failed                           | Typical cause                                                  |
| ---------------------------------------------------------------- | ------------------------------------ | -------------------------------------------------------------- |
| **500 Internal Server Error**                                    | Your app, while handling the request | An unhandled exception, bad configuration, a failed dependency |
| **[502 Bad Gateway](/articles/502-bad-gateway)**                 | The proxy got no valid response      | The app isn't listening, crashed, or closed the connection     |
| **[503 Service Unavailable](/articles/503-service-unavailable)** | The server can't take requests now   | Overload, maintenance, no healthy backend                      |
| **[504 Gateway Timeout](/articles/504-gateway-timeout)**         | The proxy gave up waiting            | The app took longer than the proxy's time limit                |

A 500 almost always comes from the app itself. Proxies and load balancers use
502, 503 and 504 for their own failures, so if you see a 500, start in the
app.

## Common causes

### 1. An unhandled exception

A null value, a missing key, a type error, a failed parse. The framework's
last-resort handler turns it into a 500. In production, Express, Django,
Flask and Rails all hide the stack trace from the client and log it instead,
which is why the browser shows only "Internal Server Error".

> **On Gregale:** on Hobby and higher plans, each 5xx your app returns is
> grouped with others like it into one issue, with the release that caused it
> and no SDK to install. In a production test on 22 December 2026, an issue we had closed reopened 13
> seconds after the same bug shipped again. See
> [error tracking without an SDK](/articles/error-tracking-without-sdk-grouped-issues).

### 2. Missing or wrong configuration

An environment variable that exists on your machine but not in production, a
secret with the wrong value, a file path that doesn't exist in the container.
These 500s start with a deploy and hit every request that touches the setting.

### 3. The database or another dependency failed

The connection pool is exhausted, the credentials changed, a migration didn't
run so a column is missing, or a third-party API timed out and the code didn't
handle it. If the failure is temporary and you can't serve the request, 503
with a `Retry-After` header tells clients more than 500 does.

### 4. A bad deploy

A dependency that wasn't installed, an asset that wasn't built, code that
expects a migration the database doesn't have yet. If 500s started at the
moment of a deploy, roll back first and debug second.

> **On Gregale:** a production release of an app that already serves traffic
> goes out as a canary by default, starting with 1% of requests. If the new
> release answers with more 5xx errors than the one it replaces, Gregale moves
> the traffic back on its own. In a production test on 17 December 2026, a
> release that answered 500 on `/` was rolled back about 35 seconds after it
> went live. See [canary deploys with automatic rollback](/articles/canary-deploys).

### 5. Server configuration (Apache and PHP)

On Apache, a syntax error in `.htaccess` returns 500 for every request in that
directory. A PHP fatal error, such as running past `memory_limit`, also
returns 500 when `display_errors` is off. Both leave the reason in the web
server's error log.

## Find the cause

1. **Get the request ID.** Many platforms add one to every response; it ties
   the failed request to its log lines.
2. **Read the app's log at that moment.** Look for the stack trace or error
   message logged with that request. The first line of your own code in the
   trace is usually where to look.
3. **Check what changed.** A deploy, a configuration change, a dependency
   update or a database migration just before the first 500 is the likeliest
   cause.
4. **Reproduce it** with the same input, locally or against a staging copy,
   with debug output turned on. Never turn debug pages on in production: they
   show stack traces and settings to anyone.

For the same steps on one real request, with its ID, logs and a check that the
fix worked, see [find why a request failed in
production](/articles/debug-production-5xx-crash-snapshots-and-profile-diffs).

## Don't send 500 for the client's mistakes

A 500 tells the client the problem is on your side and nothing they change
will help. If the request itself is wrong, say so:

| The request                       | Send                                                            |
| --------------------------------- | --------------------------------------------------------------- |
| Malformed JSON or a missing field | 400 Bad Request, or 422 for valid JSON that fails validation    |
| No or expired credentials         | 401 Unauthorized                                                |
| Credentials without permission    | [403 Forbidden](/articles/401-vs-403)                           |
| A resource that doesn't exist     | 404 Not Found                                                   |
| A body that's too large           | [413 Content Too Large](/articles/413-request-entity-too-large) |
| Too many requests                 | [429 Too Many Requests](/articles/429-too-many-requests)        |

Catch the errors you expect and map them to these statuses; let only the
unexpected ones become 500.

## Should clients retry a 500?

Only if the request is safe to repeat. A `GET`, or a `POST` with an
idempotency key, can be retried with exponential backoff. A `POST` that
charges a card or creates a record may have run partly before it failed, so
retrying it blindly can do the work twice.

## 500s on Gregale

Gregale never changes your app's status codes, and a 500 your app sends
reaches the client with its body intact, including through Cloudflare. To find
the newest 500 in the last hour:

```sh
gregale logs my-api --latest-request-error --since 1h
```

It shows the request ID, route and time. [Find which deployment caused a
500](/articles/find-which-deployment-caused-a-500) goes from there to the
deployment and instance that served the request and its runtime logs. If the
500s started with a release, `gregale rollback my-api` returns to the
previous one without a rebuild. A production release of an app that already
serves traffic rolls back on its own by
[default](/docs/rollouts#safe-by-default): its canary stops when it returns
more 5xx errors than the release it replaces, and it rolls back when, in its
first 5 minutes of traffic, at least 5 of its responses are 5xx and those are
at least half its requests.

For every status code and when to send it, see the
[HTTP status codes reference](/articles/http-status-codes).

Sources: [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html#name-500-internal-server-error),
[Gregale's rollout documentation](/docs/rollouts) and
[log documentation](/docs/cli-logs), checked on 8 December 2026.

If a user reports a 500, a request ID helps you [find the logs for that one request](/articles/find-logs-for-one-failed-request).
