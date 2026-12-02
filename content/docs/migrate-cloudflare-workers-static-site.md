# Move a static site from Cloudflare Workers to Gregale without changing DNS

If your Worker only publishes a build directory, you can deploy the same static output to a separate Gregale app. Check the HTML, assets and routes on the Gregale URL before deciding whether to move the domain. The current Worker, API and database can stay where they are.

If the only problem is `wrangler login` opening a browser, you may not need to move at all. Run Wrangler with a [scoped API token and an explicit account ID](https://developers.cloudflare.com/workers/wrangler/system-environment-variables/). You can do this in a local agent shell without setting up CI. Get the token from the account that owns the Worker and inject it as a secret. Do not add it to the source tree.

## Decide what can move first

| In the Workers project | On the Gregale preview |
| --- | --- |
| `assets.directory` serves a static build such as `dist/` | Build the same directory and serve it from an HTTP container. You do not need Wrangler to deploy it. |
| A `main` script handles SSR, forms, auth or API routes | Keep this logic on Workers until you port it to your runtime. Serving the build directory does not replace the script. |
| `ASSETS`, KV, D1, R2, Durable Objects or service bindings | Inspect where the Worker uses each binding. Gregale does not import the Wrangler configuration or recreate those bindings. |
| Redirects, custom headers, HTML handling or SPA fallback | Reproduce and test each rule you depend on. A missing file must not return the homepage unless you intentionally configured that fallback. |
| API hosted elsewhere | Leave it there. If the preview needs it, check allowed origins, cookies and callback URLs first. Use test accounts or test endpoints for write paths. |

Read the [Workers Static Assets configuration](https://developers.cloudflare.com/workers/static-assets/binding/) alongside your `wrangler.jsonc` or `wrangler.toml`. An `assets.directory` entry alone does not prove every request bypasses Worker code: check `main` and `run_worker_first` too.

## Deploy the same build to a second URL

[Download the Harbor Notes starter](/examples/cloudflare-static-site.zip). It includes a Wrangler config for the source layout and a Dockerfile for the Gregale target. Both use the same static build script. The demo has two HTML routes and a fingerprinted stylesheet. It makes no API calls.

Use Node.js and the [Gregale CLI](cli.md). From the unpacked sample:

```sh
node build.mjs v1
gregale deploy --preview --name harbor-notes-preview
```

Choose an unused app slug and keep it explicit in every command. `--preview` is local configuration inference. It does not deploy anything or produce a URL. To publish the synthetic sample on a separate Gregale hostname, reserve the name, inspect the remote dry run and deploy:

```sh
APP=harbor-notes-preview
gregale --non-interactive --json deploy --name "$APP" --create-only --no-require-authn
gregale --non-interactive --json deploy --name "$APP" --dry-run
gregale --non-interactive --json deploy --name "$APP" --no-require-authn --rollout immediate --yes --wait
```

Use `--rollout immediate` here only because this is a new, disposable app. The sample is public so it can be opened in a browser without a token. For unreleased content, keep request authentication on; don't treat an unshared URL or `noindex` as access control.

If Claude Code runs this from a fresh shell, give it a [scoped Gregale key](agents.md#give-the-agent-its-own-key) through `GREGALE_TOKEN`. Have it check the target workspace and app slug before any write. The setup still needs someone to issue the key; subsequent CLI commands do not need a saved browser login. Keep CLI permissions and any applicable approval gates on. Do not paste the key into the agent prompt or bake it into the image.

## Verify what the URL serves

Use `app_url` from the deploy result. A healthy listener or HTTP 200 alone does not prove that the intended build is serving.

```sh
BASE=https://your-gregale-app-url
curl -fsS "$BASE/" | grep -F 'data-revision="v1"'
curl -fsS "$BASE/about/" | grep -F 'data-revision="v1"'
ASSET=$(find dist/assets -name 'site.*.css' -print | head -n 1)
curl -fsS "$BASE/${ASSET#dist/}" -o /tmp/harbor-preview.css
cmp "$ASSET" /tmp/harbor-preview.css
curl -sS -o /dev/null -w '%{http_code}\n' "$BASE/assets/does-not-exist.css"
```

The last request should return `404`. To rehearse a second release, write `v2` into `revision.txt`, run `node build.mjs v2`, and repeat the deploy and checks on the same disposable app. Expect the HTML marker to be `v2` and the stylesheet URL to change. Verify the new bytes against the local build again. If you serve cached assets on your own site, also test whether an old browser tab can still load the filenames it references.

After checking both releases, delete only the disposable app with `gregale app delete "$APP"`.

Leave the production domain on Cloudflare during this test. If you later choose to switch it, first check canonical URLs, redirects, cache headers, indexing settings and any browser calls into your backend. Attach and verify the domain using the [custom domains guide](custom-domains.md) rather than copying the sample's preview settings into production.
