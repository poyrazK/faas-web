**A 500 Internal Server Error means the website's own code or setup broke
while it was handling your request.** It isn't caused by your device or your
connection. If you're visiting the site, wait a minute and reload; if it stays,
only the site's owner can fix it. If it's your site, the 500 tells you nothing
about the cause, but the server's log does: find the failed request there, read
the error next to it, and fix the code or the setting it names.

## If you're visiting the site

1. **Wait a minute, then reload.** Many 500s last only as long as one bad
   moment or one bad release.
2. **Don't send a payment or an order again** until you've checked whether the
   first one went through. The server may have done part of the work before it
   failed.
3. **Try another page of the same site.** If the rest works, only that page is
   broken, and the site isn't down.
4. **Open the page in a private window.** If it works there, a cookie or your
   signed-in account triggers the error. Clear the site's cookies or sign out
   and in again.
5. **Tell the owner** the page, the time and what you clicked. If the page
   shows a request ID, include it. That's what they need to find the error.

Reinstalling the browser, changing your DNS or restarting the router won't
help: your request arrived, and the server answered it.

## If it's your site: where to look first

| When it started                        | Look at                                                                         | First move                                                |
| -------------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Right after a deploy                   | [What the release changed](#4-a-bad-deploy)                                     | Roll back, then debug                                     |
| Right after changing a setting         | [Missing or wrong configuration](#2-missing-or-wrong-configuration)             | Put the old value back                                    |
| Right after a plugin or theme update   | [WordPress and PHP](#wordpress-and-php)                                         | Turn the plugin off                                       |
| On one page, or for one user           | [An unhandled exception](#1-an-unhandled-exception)                             | Find that request's stack trace                           |
| On every page, with no change from you | [The database or another service](#3-the-database-or-another-dependency-failed) | Check that the database answers and the disk isn't full   |
| Now and then, under load               | The same, plus memory limits                                                    | Look for connection-pool and memory errors at those times |

## Find the cause

1. **Get the request ID and the time.** Many platforms put an ID on every
   response. It ties the failed request to its log lines.
2. **Read the log at that moment.** Look for the stack trace. The first line
   that names a file of yours is usually where to look.
3. **Check what changed** just before the first 500: a deploy, a setting, a
   dependency, a database migration.
4. **Reproduce it** with the same input, on your machine or a staging copy,
   with debug output on. Never turn debug pages on in production: they show
   stack traces and settings to anyone.

| Your app runs on     | Where the error is                                                                      |
| -------------------- | --------------------------------------------------------------------------------------- |
| Node.js, Python, Go… | The program's own output (stdout and stderr), which most hosts collect as the app's log |
| nginx                | `/var/log/nginx/error.log`                                                              |
| Apache               | `/var/log/apache2/error.log`, or `/var/log/httpd/error_log` on Red Hat systems          |
| PHP-FPM              | The PHP error log; `error_log` in `php.ini` says where it is                            |
| WordPress            | `wp-content/debug.log`, once `WP_DEBUG_LOG` is on                                       |
| Docker               | `docker logs CONTAINER`                                                                 |

For the same steps on one real request, with its ID, logs and a check that the
fix worked, see [find why a request failed in
production](/articles/debug-production-5xx-crash-snapshots-and-profile-diffs).

## Not every crash becomes a 500

We threw the same error in a request handler in nine setups on 24 December
2026, with production settings, and looked at what came back:

| Setup                                      | What the client got                    | In the log                          |
| ------------------------------------------ | -------------------------------------- | ----------------------------------- |
| Express 5.3, normal or `async` handler     | 500                                    | Stack trace                         |
| Express 4.22, normal handler               | 500                                    | Stack trace                         |
| **Express 4.22, `async` handler**          | **Nothing. The whole process stopped** | Stack trace, then the process ended |
| **Node.js 26 `http` server, no framework** | **Nothing. The whole process stopped** | Stack trace, then the process ended |
| Flask 3.1                                  | 500                                    | Stack trace                         |
| FastAPI 0.168                              | 500                                    | Stack trace                         |
| **Django 6.1, `DEBUG = False`**            | 500                                    | **Only `"GET / HTTP/1.1" 500`**     |
| PHP 8.6, call to a missing function        | 500 with an empty page                 | `PHP Fatal error: Uncaught Error`   |
| PHP 8.6, past `memory_limit`               | 500 with an empty page                 | `Allowed memory size … exhausted`   |

Three of these surprise people:

- **Express 4 doesn't catch errors in `async` handlers.** One bad request takes
  the process down for everybody. Visitors see
  [ERR_EMPTY_RESPONSE](/articles/err-empty-response), or a
  [502](/articles/502-bad-gateway) if a proxy sits in front. Move to Express 5,
  which passes the error on by itself, or wrap each `async` handler and call
  `next(err)`.
- **Django prints no stack trace in production by default.** It tries to email
  the people in `ADMINS` instead. Add a console handler to `LOGGING`:

  ```python
  LOGGING = {
      "version": 1,
      "disable_existing_loggers": False,
      "handlers": {"console": {"class": "logging.StreamHandler"}},
      "root": {"handlers": ["console"], "level": "WARNING"},
  }
  ```

- **PHP sends an empty page.** With `display_errors` off, a blank white page
  and a 500 are the same event. The text is in the error log.

## Common causes and fixes

### 1. An unhandled exception

A null value, a missing key, a type error, a failed parse. The framework's
last handler turns it into a 500 and hides the details from the client. Fix the
line in the stack trace, then add a test with the input that broke it.

> **On Gregale:** on Hobby and higher plans, each 5xx your app returns is
> grouped with others like it into one issue, with the release that caused it
> and no SDK to install. In a production test on 22 December 2026, an issue we had closed reopened 13
> seconds after the same bug shipped again. See
> [error tracking without an SDK](/articles/error-tracking-without-sdk-grouped-issues).

### 2. Missing or wrong configuration

An environment variable that exists on your machine but not in production, a
secret with the wrong value, a file path that doesn't exist in the container.
These start with a deploy and hit every request that touches the setting. Check
required settings when the app starts and stop with a clear message, so a bad
release fails before it gets visitors.

### 3. The database or another dependency failed

The connection pool is empty, the password changed, a migration didn't run so
a column is missing, the disk is full, or another company's API timed out and
the code didn't expect it. If the failure is temporary and you can't serve the
request, a [503](/articles/503-service-unavailable) with a `Retry-After` header
tells clients more than a 500 does.

### 4. A bad deploy

A dependency that wasn't installed, an asset that wasn't built, code that
expects a migration the database doesn't have yet. If the 500s started with a
deploy, roll back first and debug second.

> **On Gregale:** a production release of an app that already serves traffic
> goes out as a canary by default, starting with 1% of requests. If the new
> release answers with more 5xx errors than the one it replaces, Gregale moves
> the traffic back on its own. In a production test on 17 December 2026, a
> release that answered 500 on `/` was rolled back about 35 seconds after it
> went live. See [canary deploys with automatic rollback](/articles/canary-deploys).

### WordPress and PHP

WordPress's own guide gives this order. Test the site after each step:

1. **Rename `.htaccess`** to `.htaccess_old` over FTP or your host's file
   manager. If the site comes back, open Settings, then Permalinks, and save, to
   write a fresh one.
2. **Turn off all plugins.** If you can't reach the admin pages, rename the
   folder `wp-content/plugins`. Then turn them on again one at a time.
3. **Switch to a default theme**, to rule out yours.
4. **Raise PHP's memory limit** if the log says
   `Allowed memory size … exhausted`.
5. **Turn on the log** if you still don't know, in `wp-config.php`:

   ```php
   define( 'WP_DEBUG', true );
   define( 'WP_DEBUG_LOG', true );
   define( 'WP_DEBUG_DISPLAY', false );
   ```

   Load the broken page once, read `wp-content/debug.log`, then set `WP_DEBUG`
   back to `false`.

### Apache, file permissions and scripts

On Apache, a mistake in `.htaccess` gives a 500 for every request in that
folder; `Invalid command` in the error log names the line. A CGI script that
isn't executable, or that prints something before its headers, does the same.

## 500 vs 502 vs 503 vs 504

| Status                                                           | Who failed                           | Typical cause                                                  |
| ---------------------------------------------------------------- | ------------------------------------ | -------------------------------------------------------------- |
| **500 Internal Server Error**                                    | Your app, while handling the request | An unhandled exception, bad configuration, a failed dependency |
| **[502 Bad Gateway](/articles/502-bad-gateway)**                 | The proxy got no valid response      | The app isn't listening, crashed, or closed the connection     |
| **[503 Service Unavailable](/articles/503-service-unavailable)** | The server can't take requests now   | Overload, maintenance, no healthy backend                      |
| **[504 Gateway Timeout](/articles/504-gateway-timeout)**         | The proxy gave up waiting            | The app took longer than the proxy's time limit                |

A 500 almost always comes from the app itself. Proxies and load balancers use
the other three for their own failures.

## Ways the same error is worded

Sites and browsers write it differently: "500 Internal Server Error", "HTTP
Error 500", "HTTP ERROR 500. This page isn't working", "Server Error (500)"
(Django), "500 - Internal server error" (Windows IIS), "Internal Server Error.
The server encountered an internal error or misconfiguration" (Apache), or just
a blank page (PHP). They all mean the same thing.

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

Catch the errors you expect and map them to these statuses. Let only the
unexpected ones become 500.

## Should clients retry a 500?

Only if the request is safe to repeat. A `GET`, or a `POST` with an
idempotency key, can be retried with growing waits between tries. A `POST` that
charges a card or creates a record may have run partly before it failed, so
retrying it blindly can do the work twice.

## Does a 500 hurt your Google ranking?

A short one doesn't take pages out of Google. Its documentation says that 5xx
errors make its crawlers slow down while pages already in the index are kept,
and that pages which keep returning a 5xx are removed. So fix it within hours,
and use 503 rather than 500 for planned maintenance.

## 500s on Gregale

Gregale (we make it) never changes your app's status codes, and a 500 your app
sends reaches the client with its body intact, including through Cloudflare. To
find the newest 500 in the last hour:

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

If a user reports a 500, a request ID helps you
[find the logs for that one request](/articles/find-logs-for-one-failed-request).
For every other code, see the [HTTP status codes list](/articles/http-status-codes).

Sources: [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html#name-500-internal-server-error),
WordPress's [common errors](https://wordpress.org/documentation/article/common-wordpress-errors/)
and [debugging](https://developer.wordpress.org/advanced-administration/debug/debug-wordpress/) pages,
[Express error handling](https://expressjs.com/en/guide/error-handling.html),
[Google's crawler documentation](https://developers.google.com/search/docs/crawling-indexing/http-network-errors),
[Gregale's rollout documentation](/docs/rollouts) and
[log documentation](/docs/cli-logs), checked on 24 December 2026. Our tests ran
on a Mac with one request per setup; Django used its development server.
