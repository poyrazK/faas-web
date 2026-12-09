If Vite reports **“Failed to fetch dynamically imported module”** after a deploy, inspect the failed request before changing your cache settings. If an old tab is asking for a hashed JavaScript file that the new release no longer serves, keep the file available at its original URL. Serve HTML with `Cache-Control: no-cache` so new navigations revalidate it. Revalidating HTML alone does not update a page that is already open.

The wording depends on the browser: Chrome and Edge say `Failed to fetch dynamically imported module`, Firefox says `error loading dynamically imported module`, and Safari says `Importing a module script failed`. Each is a `TypeError` from the same failed `import()`.

[Download the runnable Vite example](/examples/vite-old-tab-deployment.zip)

## 1. Check which request actually failed

Open the browser’s Network panel and click the route that fails. Compare the failed asset with the JavaScript named by the current build. Match the remedy to what the response shows:

| What you see                                                         | What to check                                                                                                                                            |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Only tabs opened before the deploy request a missing old hashed file | Retain the previous build’s immutable assets.                                                                                                            |
| Fresh tabs request a missing file too                                | Check that HTML and assets were published together, the configured Vite `base` matches the URL, and the served artifact includes the file.               |
| The chunk returns 200 with `text/html`                               | The SPA fallback may be answering missing asset paths with `index.html`. Serve JavaScript with the right type and return a real 404 for an absent asset. |
| The request never reaches the origin                                 | Check the browser’s CSP, CORS errors if the asset is on another origin, and the network. Do not assume a deploy mismatch from the error alone.           |

Vite documents the old-tab case and its [`vite:preloadError` event](https://vite.dev/guide/build#load-error-handling). A full-page reload can recover when HTML revalidates, but it can lose unsaved work. If you offer a reload, give users a clear prompt or limit automatic recovery to one attempt. Retention avoids the reload for this failure.

### Handle `vite:preloadError` once

Vite dispatches `vite:preloadError` on `window` when a dynamic import fails. `event.payload` holds the original error, and `event.preventDefault()` stops Vite from throwing it. This handler reloads at most once a minute, so a chunk that is missing from the new build too shows the error instead of reloading in a loop:

```js
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem('vite-preload-reload') ?? 0);
  if (Date.now() - last < 60_000) return; // reloaded recently: let the error surface
  sessionStorage.setItem('vite-preload-reload', String(Date.now()));
  event.preventDefault();
  window.location.reload();
});
```

Register it in your entry module, before the first lazy route loads. It recovers a tab only when the HTML it reloads is current, which is why the HTML needs `Cache-Control: no-cache`, and it still throws away unsaved form input. Keep it as the fallback behind retention, not instead of it.

## 2. Keep the old hashed URLs alive

Publish the new build, but do not remove the previous hashed files at cutover. Copy them into the candidate’s asset directory or keep them in storage at the same public URLs. If a name clashes, confirm the bytes match; never put new code under the old immutable path. Retain assets long enough for the old sessions you expect, then clean them up. This is independent of keeping old API clients compatible.

A useful baseline is:

- **HTML:** `Cache-Control: no-cache`. New navigations revalidate the shell.
- **Content-hashed JavaScript and CSS:** `Cache-Control: public, max-age=31536000, immutable` on files whose content never changes under that URL.
- **Missing asset:** return 404, not a successful HTML fallback. Do not cache the missing-file response in the demo.

## 3. Check an old tab before and after promotion

From the downloaded directory, run `npm install` and `bash build-demo.sh`. It builds A, B, and B with A’s hashed assets retained as `B-keep`. Use an authenticated [Gregale CLI](/docs/install) and a new disposable app.

1. Deploy `demo-out/A` once. Open the stable app URL in two separate browser profiles and wait for **Shell A**. Don’t click **Open pricing** yet.
2. Stage `demo-out/B` using `gregale deploy --path demo-out/B --name "$APP" --source=worktree --no-traffic`. Use [the exact deployment's response check](/articles/verify-production-deployment) for a first check, then promote the candidate in this disposable demo. Verify B receives 100% of traffic. Click **Open pricing** in the first old tab and look for the old asset’s 404.
3. Stage and promote `demo-out/B-keep` the same way. Click **Open pricing** in the untouched A tab. It should load A’s original pricing chunk. A fresh tab should show **Shell B** and **Pricing from B**.

A staged HTTP check is useful, but a 200 for the HTML does not prove the browser can render it or navigate to a lazy route. Keep one browser test with a fresh tab and another with a tab from the release you are replacing. On a real site, a [gradual rollout](/docs/rollouts) gives you time to spot regressions. Session affinity during a split does not guarantee old assets will remain available after full promotion.

## Hosted test results

We opened two tabs on build A in Chromium, then advanced a private Gregale Scale app through two staged deployments. The browser harness fetched authenticated responses from the stable app URL. The candidate started at 0% each time, and we checked it was at 100% before clicking.

| Browser and release                                 | What happened                                                                                                  |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Old A tab, B serving without old assets             | The original pricing chunk returned 404. Vite emitted `vite:preloadError`.                                     |
| Untouched A tab, B serving with old assets retained | The same URL returned 200 with the original JavaScript bytes. The tab showed Pricing from A without reloading. |
| Fresh tab, B serving with old assets retained       | The tab loaded Shell B and showed Pricing from B.                                                              |

If the HTML or assets come through a CDN, [check that the CDN is serving the new version after a deploy](/articles/verify-cdn-cache-refresh-after-deploy) before you debug the browser.

We reproduced the same outcomes with the included local Chromium test. This proves one lazy JavaScript import on the fixture, not anonymous ingress, a production CDN, or every in-flight user session.
