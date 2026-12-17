**A route called `/log/monday` should render in the browser. A typo like `/logbook` should still return HTTP 404.** A broad fallback can make both requests look successful. This guide shows how to keep that distinction in a Quasar static build served by Caddy.

The [tested Quasar starter](https://github.com/gregale-dev/quasar-starter/tree/99948fde021a87ca68be3971c819cd69ef0a7a6f) uses Quasar 2.36.0, Vue Router 5.7.5 and @quasar/app-vite 3.10.4. [Quasar SSG](https://quasar.dev/quasar-cli-vite/developing-ssg/deploying/) is in beta, so keep the lockfile and repeat the checks after upgrades.

## Build the site

Use Node 26, npm and Git. The example expects the site at the root of its domain.

```sh
git clone https://github.com/gregale-dev/quasar-starter.git
cd quasar-starter
git checkout --detach 99948fde021a87ca68be3971c819cd69ef0a7a6f
npm ci --ignore-scripts
npm test
```

Quasar prerenders the home page and `/notes/pier`. The router uses memory history during the build because there is no browser window. On the client, it uses web history so a reader can bookmark a nested page.

Look inside `dist/ssg` for four files.

| File                    | What the browser gets                          |
| ----------------------- | ---------------------------------------------- |
| `index.html`            | The home page                                  |
| `notes/pier/index.html` | The full observation, including its text       |
| `csr.html`              | A shell that lets Vue render the selected day  |
| `404.html`              | A missing-page message for unknown public URLs |

## Limit the fallback in Caddy

The Quasar configuration puts `/log/**` in `clientSideRenderingRoutes`. Caddy needs the same boundary. The relevant part of the starter’s Caddyfile is below.

```caddyfile
@client path /log /log/*
route {
    handle @client {
        try_files {path} {path}/index.html /csr.html
        file_server
    }
    handle {
        file_server
    }
}
handle_errors 404 {
    header Cache-Control "no-cache"
    rewrite * /404.html
    file_server
}
```

Inside `/log`, Caddy checks for a file and a directory index before using the shell. Outside that subtree, a missing file goes to the error handler. In an earlier test, putting the matcher directly after `try_files` let the shell answer `/logbook` with HTTP 200. Moving the fallback inside the matched `handle` block fixed the response.

Keep indexable documents out of the client subtree. Even a nonexistent day there can receive a 200 response before Vue decides what to display. The example reserves `/assets/` for fingerprinted build output. Only files that exist there receive the one-year immutable cache policy. HTML and missing files must revalidate.

## Deploy and test the public URLs

Sign in with the [Gregale CLI](/docs/cli), check your [allowance](/pricing) and choose a new name. This public demo contains synthetic observations. Its final image serves static files with Caddy.

```sh
APP=quasar-harbor-$(date +%s)
gregale deploy --name "$APP" --source=worktree --no-require-authn --rollout immediate --wait
node check-http.mjs "https://$APP.gregale.app"
```

Our US deployment returned 200 for both spellings of the pier path, with and without the trailing slash after redirects. The client shell loaded a hashed script with `max-age=31536000, immutable`. The three negative checks, `/logbook`, `/notes/missing` and `/assets/missing.js`, all returned 404 with the custom page.

Open `/log/monday` directly. We saw “Daily log for monday” after JavaScript ran. Selecting Pier and refreshing preserved “Pier observations”. Visiting `/logbook` showed “Chart not found”. This browser step matters because the HTTP check alone only verifies the shell.

Check that `$APP` names your temporary demo and remove it with `gregale app delete "$APP"`.
