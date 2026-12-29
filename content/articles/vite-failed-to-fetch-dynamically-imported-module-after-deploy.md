**“Failed to fetch dynamically imported module” means the browser asked for one of your
JavaScript files and didn't get a usable one.** After a deploy, the usual reason is a tab that
was open before it. That tab asks for a file from the old build, and the new build has
deleted it. Keep the old files on the server for a while, send `Cache-Control: no-cache` with
your HTML, and reload the page once when a file is missing.

**If you only visit the site:** save what you typed and reload the page. That loads the new
version, and the error goes away.

[Download the runnable Vite example](/examples/vite-old-tab-deployment.zip)

| Who gets the error                            | Cause                                                                          |
| --------------------------------------------- | ------------------------------------------------------------------------------ |
| Only tabs that were open before the deploy    | [The old file is gone](#1-keep-the-old-files)                                  |
| New tabs too, on every visit                  | [The path is wrong, or the server sends HTML](#5-new-tabs-fail-too)            |
| A few people, at any time                     | [Network, browser extension or company proxy](#6-only-a-few-people-get-it)     |
| You, on `localhost`, in Storybook or in tests | [The file doesn't compile, or Vite's cache is old](#7-it-happens-on-localhost) |

## What each browser says

It is one error with different words, so search your error tracker for all of them:

- **Chrome and Edge:** `TypeError: Failed to fetch dynamically imported module: https://…/Settings-a1b2.js`
- **Firefox:** `TypeError: error loading dynamically imported module: https://…/Settings-a1b2.js`
- **Safari:** `TypeError: Importing a module script failed.`
- **Vite, when a CSS file is missing:** `Error: Unable to preload CSS for /assets/Settings-c3d4.css`

**Use Firefox to find the missing file.** If `Settings.js` loads but a file that it imports is
missing, Chrome names `Settings.js`, which is fine. Firefox names the file that is really
missing. We saw this in Chrome 159 and Firefox 155.

## Check the failed request first

Open the Network panel, click the page that fails, and look at the red request:

- **404:** the file isn't there. Compare its name with the files of the current build.
- **200, but the type is `text/html`:** the server sent `index.html` in place of the missing
  file. The browser refuses HTML as JavaScript.
- **No status, or “blocked”:** a network problem, an extension, a Content-Security-Policy, or
  a missing CORS header if the files are on another domain.
- **200 and the type is JavaScript:** open the same page in Firefox and look for a second
  file.

In our test, Chrome showed the same message for all of these: a 404, an HTML answer, a dropped
connection, a CSP block and a missing CORS header. You can't tell them apart from the message.
A real mistake in the file is different. It shows a `SyntaxError` or your own error.

## 1. Keep the old files

Vite puts a hash in each file name, so files of two builds can live side by side. Copy the new
files next to the old ones, and upload `index.html` last. Leave out any option that deletes
files, such as `--delete`:

```sh
rsync -a dist/assets/ server:/var/www/app/assets/
rsync -a dist/index.html server:/var/www/app/index.html
```

```sh
aws s3 sync dist/assets s3://my-bucket/assets \
  --cache-control "public, max-age=31536000, immutable"
aws s3 cp dist/index.html s3://my-bucket/index.html --cache-control "no-cache"
```

Delete files that are older than the longest time you expect a tab to stay open. A few days is
a good start. Some hosts do this for you: Vercel's Skew Protection serves each tab from the
deployment that it started with.

Old files keep the old page working. They don't keep your API compatible with it, so an API
change needs its own plan.

## 2. Send the right cache headers

- **HTML:** `Cache-Control: no-cache`. The browser asks for the current version on each visit.
- **Files with a hash:** `Cache-Control: public, max-age=31536000, immutable`.
- **A missing file:** a real 404, never `index.html`.

On nginx:

```nginx
location /assets/ {
  try_files $uri =404;
  add_header Cache-Control "public, max-age=31536000, immutable";
}
location / {
  try_files $uri /index.html;
  add_header Cache-Control "no-cache";
}
```

`no-cache` on the HTML helps the next page load. It doesn't change a tab that is already open,
so you still need step 1 or step 3.

## 3. Reload once with `vite:preloadError`

Vite sends the event `vite:preloadError` on `window` when a lazy import fails, also when only
its CSS is missing. This handler reloads the page at most once a minute:

```js
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem('vite-preload-reload') ?? 0);
  if (Date.now() - last < 60_000) return; // reloaded recently: let the error show
  sessionStorage.setItem('vite-preload-reload', String(Date.now()));
  event.preventDefault();
  window.location.reload();
});
```

Put it in your entry file, before the first lazy route.

- **Without the time check** the page reloads forever when a file is missing from the new
  build too.
- **Call `preventDefault()` only if you reload.** It hides the error, and the import then
  returns `undefined`. The next line fails with a more confusing message.
- **A reload loses what the user typed.** That is why old files come first, and this is the
  safety net.

**Does a second try help?** After a deploy, no: the old file is still gone. After a short
network problem, yes. Older browsers remembered the failure and never asked again, and many
guides still say so. In Chrome 159 and Firefox 155, the second `import()` of the same address
sent a new request and worked.

## 4. React, Vue, Nuxt, SvelteKit and Angular

- **React:** `React.lazy` remembers a failed import until the page reloads. A “try again”
  button that only renders the component again doesn't work: in our test React 19 called the
  import once and never again. Put an error boundary around lazy pages, with a button that
  reloads the page.
- **React Router in framework mode:** it reloads the page by itself when a route file fails.
- **Vue Router:** the navigation is cancelled and the user stays on the old page. In
  `router.onError`, go to the address that they wanted.
- **Nuxt:** built in. It reloads the page when a file fails during navigation.
- **SvelteKit:** built in. When a page fails to load and a new version is out, it does a full
  page load.
- **Angular:** the production build doesn't use Vite, so `vite:preloadError` never comes. Use
  `withNavigationErrorHandler` in the router.

A small error boundary for React:

```jsx
class ChunkErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <p>
        This page could not load. <button onClick={() => location.reload()}>Reload</button>
      </p>
    );
  }
}
```

And for Vue Router:

```js
router.onError((error, to) => {
  if (/dynamically imported module|Importing a module script failed/.test(error.message)) {
    window.location.assign(to.fullPath);
  }
});
```

Use this one or the Vite event, not both.

## 5. New tabs fail too

Then it isn't about old tabs. Check these in order:

1. **`base` in the Vite config.** If the app is at `example.com/app/`, set `base: '/app/'`.
   Without it, the browser asks for `/assets/…` at the root.
2. **The upload.** The HTML went out before the files, or some files are missing.
3. **HTML in place of a file.** The rule that sends `index.html` for unknown paths also
   catches `/assets/`. Use the nginx rules above.
4. **An old copy in the CDN.** See
   [how to check that a CDN serves the new version](/articles/verify-cdn-cache-refresh-after-deploy).

## 6. Only a few people get it

- **Ad blockers** stop files with names such as `ads-1a2b.js` or `tracking.js`. Rename the
  file.
- **A company proxy or antivirus** changes or blocks scripts.
- **A slow or lost connection.** One retry or a reload fixes it.

Ask for the browser, the address of the failed file and the time. If the time is always close
to a deploy, it is the old-tab problem after all.

## 7. It happens on localhost

Nothing was deployed, so no old file is missing. The file itself has a problem:

- Read the terminal where Vite runs. A wrong import path or a syntax error is there. Upper
  and lower case matter on Linux, so it can work on a Mac and fail in CI.
- Stop Vite, delete `node_modules/.vite` and start it again. This builds its cache of
  dependencies again.
- Turn off browser extensions for `localhost`. Vite's own docs name them as a cause.

Storybook and Vitest in browser mode load your files through Vite as well, so the same steps
work there.

## Test it with an old tab

A normal test after a deploy opens a new tab, so it never finds this error. Test one tab from
before the deploy as well. The download above has everything. Run `npm install` and
`bash build-demo.sh`. It makes build A, build B, and `B-keep`, which is B with the old files
of A.

The steps use [Gregale](/docs/install), our hosting service, with a new test app:

1. Deploy `demo-out/A`. Open the app in two separate browser profiles and wait for
   **Shell A**. Don't click **Open pricing** yet.
2. Upload B without traffic:
   `gregale deploy --path demo-out/B --name "$APP" --source=worktree --no-traffic`.
   [Check that exact deployment](/articles/verify-production-deployment), then give it all
   traffic. Click **Open pricing** in the first old tab. The old file gives a 404.
3. Do the same with `demo-out/B-keep`, and click **Open pricing** in the second old tab. It
   opens the page from A. A new tab shows **Shell B** and **Pricing from B**.

What we saw on a hosted app, in Chromium:

| Tab                                  | Result                                                  |
| ------------------------------------ | ------------------------------------------------------- |
| Old tab, new build without old files | 404 for the old file, and Vite sent `vite:preloadError` |
| Old tab, new build with old files    | 200 with the old file. The page opened without a reload |
| New tab, new build with old files    | The new page and the new file                           |

A [gradual rollout](/docs/rollouts) gives you time to see such errors early. It doesn't
replace the old files: session affinity keeps a user on one version during the split, but
after full promotion nothing promises that the old files are still there.

## What we tested

The browser messages, the second import and the missing CSS file are from our own test on
December 24, 2026, with Vite 6.4, React 19.3, Chrome 159 and Firefox 155 on a Mac. The nginx
rules ran on nginx 1.31. We ran the old-tab test on a hosted app on December 1. We did
not test Safari, S3, Nuxt, SvelteKit, Angular or the Vue Router code. What we say about them
is from their documentation.

Sources, checked on December 24, 2026:
[Vite on load errors](https://vite.dev/guide/build#load-error-handling) and
[Vite troubleshooting](https://vite.dev/guide/troubleshooting),
[the HTML standard change that allows a second try](https://github.com/whatwg/html/pull/10327),
[React Router's route loader](https://github.com/remix-run/react-router/blob/main/packages/react-router/lib/dom/ssr/routeModules.ts),
[Vue Router's `onError`](https://router.vuejs.org/guide/advanced/navigation-guards.html),
[Nuxt on chunk errors](https://nuxt.com/docs/4.x/getting-started/error-handling),
[SvelteKit's `version` setting](https://svelte.dev/docs/kit/configuration),
[Angular's `withNavigationErrorHandler`](https://angular.dev/api/router/withNavigationErrorHandler)
and [Vercel's Skew Protection](https://vercel.com/docs/skew-protection).
