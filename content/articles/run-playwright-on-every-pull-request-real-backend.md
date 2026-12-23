**Deploy each pull request to its own address, wait for GitHub's "deployment is
ready" event, and point Playwright at that address.** The browser then uses the
real page with the real API of that pull request, and not a mock that still
returns last month's fields. In our test we renamed one field in the API. The
API check stayed green with a `200`. The browser test failed, because the page
could no longer add up the cart.

| Check on the same commit    | Result                                   |
| --------------------------- | ---------------------------------------- |
| `GET /api/cart` answers 200 | Passed                                   |
| Playwright opens the page   | Failed: "the cart shows the right total" |

## The workflow

This works with any host that creates a preview for each pull request and reports
it to GitHub as a deployment:

```yaml
name: Browser test on the preview
on: deployment_status
jobs:
  playwright:
    if: >-
      github.event.deployment_status.state == 'success' &&
      startsWith(github.event.deployment.environment, 'preview/')
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version: 24 }
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npx playwright test
        env:
          PLAYWRIGHT_TEST_BASE_URL: ${{ github.event.deployment_status.environment_url }}
```

Tell Playwright to use that address in `playwright.config.ts`:

```ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  retries: 1,
  use: { baseURL: process.env.PLAYWRIGHT_TEST_BASE_URL },
});
```

Two details to check for your host:

- **The name of the environment.** On Gregale (we make it) it's `preview/` and
  the app's name. Other hosts use `Preview`. Look at the Deployments page of
  your repository.
- **`environment_url` or `target_url`.** Playwright's own example uses
  `target_url`. On Gregale that is the page with the logs, and the address of
  the app is in `environment_url`.

## The test

One good test beats twenty that nobody trusts. Test what the customer pays for:

```ts
import { expect, test } from '@playwright/test';

test('the cart shows the right total', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('listitem')).toHaveCount(2);
  await expect(page.getByTestId('total')).toHaveText('$32.50');
});
```

This is the change that it caught. It looks harmless in a review:

```diff
- { name: 'Mug', cents: 1200, qty: 2 }
+ { name: 'Mug', cents: 1200, quantity: 2 }
```

The page still read `qty`. So it multiplied by nothing, and the total was
`$NaN`. A test with a mocked API would have passed as well, because the mock
still had `qty`.

## If your previews are private

A preview often shows work that isn't public yet, so many teams put it behind a
login. Then Playwright gets a `401`. Don't open the preview for the test. Give
the test a way in.

On Gregale one command writes a workflow that does it. The job gets a
short-lived browser session for exactly this deployment, so there is no password
to store in GitHub:

```sh
gregale github setup my-app --preview --browser-checks tests/preview.spec.ts
```

The result shows up in the pull request, in the GitHub summary, and here:

```sh
gregale preview get pr-9-my-app
```

```text
Browser check: failed
  First failure: the cart shows the right total
```

**This command is for protected apps only, and it's easy to miss.** Our test app
was public at first. The job was green five times, and it hadn't opened a
browser once. The log said only "This event no longer selects a ready PR
preview". After we turned on the login for the app, the same test ran and found
the bug. For a public app, use the workflow above. In either case, open the log
of your first green run and check that a test really ran.

Vercel solves the same problem with a secret that the test sends in a header.

## Data for the test

A real backend needs data, and this is where most of the work is:

- **Give previews their own database.** A test that places orders must never do
  it in production.
- **Create what the test needs in the test.** A shared "test user" breaks as
  soon as two pull requests run at the same time.
- **Use test keys** for payments and email. On Gregale, previews don't get your
  production settings. You set separate ones.

See [how to set up preview environments](/articles/preview-environments).

## Keep it fast and trusted

A browser test that fails for no reason gets ignored within a week, and then it
protects nothing.

- Run one browser on pull requests, and all of them at night.
- Never wait for a fixed time. Wait for a text or a button.
- Keep `retries: 1`, and look at tests that only pass on the second try.
- Keep the slow, rare cases in unit tests. They run in seconds.

## What we tested

We ran this on December 23, 2026, with a small Node.js 24 shop, a private GitHub
repository and Playwright 1.66:

- The preview of a pull request was ready about two minutes after the push.
- An error in the API failed the API check. The renamed field passed that check,
  and only the browser test noticed it.
- The browser job itself took 1 minute 37 seconds on the protected preview,
  including the browser's installation.
- After we put the old field name back, the same browser check passed.
- The workflow at the top of this page ran against a public preview. It failed on
  the same line, with `unexpected value "$NaN"`.
- GitHub was slow to start our jobs that day. One waited nine minutes in the
  queue.

We didn't test a preview with a database or a pull request from a fork.

## How the options compare

| Option                    | What the browser talks to             | Good to know                                                       |
| ------------------------- | ------------------------------------- | ------------------------------------------------------------------ |
| Preview on Gregale        | The page and API of this pull request | Containers and functions; private previews need no stored password |
| Preview on Vercel         | The frontend of this pull request     | Best for Next.js; a separate backend needs its own preview         |
| Preview on Render         | A copy of all services                | New databases start empty; you add a seed command                  |
| `webServer` in Playwright | An app started inside the CI job      | No host needed; doesn't test your real deployment                  |
| One shared staging server | Whatever was deployed last            | Simple; two pull requests get in each other's way                  |

Checked on December 23, 2026.

**Choose `webServer` when** your app starts with one command and has no other
services. It's faster, and free of network trouble. **Choose Vercel when** the
backend is part of a Next.js project.

## Check it yourself

1. Add the workflow and one test for your most important page.
2. Open a pull request with a small change to a text.
3. Read the log. Is the name of your test in it?
4. Rename a field in the API and push again. The test must fail.
5. Put it back, and see it turn green.

## Sources

Gregale facts come from the run above and
[the browser check guide](/docs/pr-preview-browser-checks). Others, checked
December 23, 2026:
[Playwright on CI](https://playwright.dev/docs/ci),
[GitHub: the deployment_status event](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#deployment_status),
[Vercel: access for automated tests](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation),
[Render preview environments](https://render.com/docs/preview-environments).

## Related

- [Preview environments for full-stack apps](/articles/preview-environments)
- [Connect a Vercel preview to the backend of the same pull request](/articles/connect-vercel-preview-to-backend-pr)
- [Test a real deployed copy with its own database](/articles/test-real-deployed-copy-with-own-database)
