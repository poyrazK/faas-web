**A minified Node.js app reports errors as `at c (index.js:1:297)`. A source
map turns that back into your file and line, and it also keeps one bug from
showing up as several.** In our test, adding an unrelated feature renamed the
failing function from `o` to `c` in the bundle. Without source maps, the same
bug was filed as a new issue. With them, it stayed one issue across three
releases and pointed at `src/charge.ts`. We used Gregale Issues (we run it),
which is on Hobby, Pro and Scale.

| Release                     | In the bundle | Without maps    | With maps               |
| --------------------------- | ------------- | --------------- | ----------------------- |
| First                       | `o`, 1:136    | Issue A         | Issue B, `charge.ts:6`  |
| Code added above the bug    | `o`, 1:190    | Issue A         | Issue B, `charge.ts:10` |
| New feature in another file | `c`, 1:297    | **New issue C** | Issue B, `charge.ts:10` |

## If you only want readable logs

Node.js can do this by itself. Build with a source map and start with one flag:

```sh
esbuild src/server.ts --bundle --packages=external --minify \
  --platform=node --format=esm --sourcemap --outfile=dist/index.js
node --enable-source-maps dist/index.js
```

Stack traces in your logs then show the original files. If that is all you
need, you can stop here. The rest of this page is about grouping errors, seeing
which release brought them, and knowing when a fixed one comes back.

## Add maps to grouped issues

**1. Write a manifest after the bundle.** The command comes with
`@gregale/sdk-node`:

```json
{
  "scripts": {
    "build": "esbuild src/server.ts --bundle --packages=external --minify --platform=node --format=esm --sourcemap --outfile=dist/index.js && gregale-issue-source-maps dist dist/.gregale-issue-maps.json --replace",
    "start": "node dist/index.js"
  }
}
```

**2. Point the reporter at it:**

```ts
import { createIssueReporter } from '@gregale/sdk-node/preview';

const issues = createIssueReporter({
  baseURL: process.env.GREGALE_API_URL!,
  app: 'my-api',
  groupingStrategy: 'cause-chain-v1',
  sourceMapManifest: {
    file: '/app/dist/.gregale-issue-maps.json',
    directory: '/app/dist',
  },
});
```

**3. Report the error:**

```ts
try {
  return chargeCard(customer, cents);
} catch (error) {
  issues.captureException(error, { route: '/charge' });
  throw error;
}
```

On Gregale the reporter needs no key. The app's own identity says which app and
release it is. Your maps and source code aren't sent anywhere: the reporter
reads them inside your app and sends only the file, function and line.

## Why minified names split one bug into many

An error tracker has to decide whether two errors are the same. It usually
compares the file and function names in the stack trace.

A minifier picks short names again on each build. When you add a function
somewhere else, the letters move. In our third release `o` was a new tax
function, and the function with the bug had become `c`. To the tracker, that
looks like a new bug in a new place.

This hurts in three ways. You see new issues after a release that broke
nothing. A bug you marked as fixed doesn't reopen, because it now has another
name. And two different bugs can end up in one issue if they get the same
letter.

## Things that went wrong for us

**The map was too big.** Our first deploy failed with "file exceeds its byte
bound". We had bundled every dependency, and the map came to 675 KB. The limit
is 512 KB for each map. With `--packages=external`, only our own code was in
it, and the build passed. Installed packages then load from `node_modules` as
usual.

**Function names can be off by one.** The files and lines were right in every
event. The names were less exact: the line inside `chargeCard` was labeled
`<anonymous>`, and the line that called it was labeled `chargeCard`. Go by the
file and line.

**The text of the stack trace stays minified.** `gregale debug issue get`
prints the original text first. The mapped files are in the dashboard under
**Reported frame locations**, and in the output with `--json`.

## What we tested

We ran this in production on December 22, 2026, with a small TypeScript app,
esbuild 0.28 and `@gregale/sdk-node` 0.1.12. The app reported each error twice,
once with source maps and once without, so both columns in the table come from
the same failures. We made three releases and caused the error in each one.

We didn't test maps published to a deployment from outside the app, or errors
from Python or Go. Those don't need source maps.

## How the options compare

| Option                      | Readable logs | One issue per bug          | Good to know                                |
| --------------------------- | ------------- | -------------------------- | ------------------------------------------- |
| `node --enable-source-maps` | Yes           | No grouping                | Built in; nothing to sign up for            |
| Gregale Issues              | No            | Yes, with maps             | Server errors on Gregale; no browser errors |
| Sentry                      | No            | Yes, after you upload maps | Browser and mobile too; a wizard sets it up |
| Don't minify server code    | Yes           | Yes                        | A few more KB on disk, usually harmless     |

Checked on December 22, 2026.

The last row deserves a thought. Minifying saves download time in a browser. On
a server, nobody downloads the bundle. If you don't have a reason to minify,
turn it off and the problem mostly disappears. You still need maps for
TypeScript line numbers.

**Choose Sentry when** you need errors from browsers and phones, or session
replay. You can run it in an app on Gregale.

## Check it yourself

1. Throw an error on a test route and look at the issue.
2. Add a function to another file, build again and compare the short names in
   `dist/index.js`.
3. Deploy, cause the same error, and count the issues. There should be one.
4. Compare the file and line with your source.

## Sources

Gregale facts come from the run above and the
[source maps guide](/docs/issues-source-maps). Others, checked December 22,
2026:
[Node.js --enable-source-maps](https://nodejs.org/api/cli.html),
[Sentry source maps for Node.js](https://docs.sentry.io/platforms/javascript/guides/node/sourcemaps/).

## Related

- [Find the cause of a production 5xx](/articles/debug-production-5xx-crash-snapshots-and-profile-diffs)
- [Get an alert from your error logs](/articles/alert-on-application-error-logs)
- [What a 500 error means](/articles/500-internal-server-error)
