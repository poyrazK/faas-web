**A VuePress site under `/manual/` needs the same prefix in its generated URLs and on the server.** If the first page renders but a refresh on a chapter fails or its styles disappear, check both locations.

The [Trail handbook starter](https://github.com/gregale-dev/vuepress-starter/tree/ecc7a43630961e6f572559b732615647218a59d9) uses VuePress 2 with Vite and the default theme. You can [deploy the starter](https://gregale.dev/deploy?repo=https://github.com/gregale-dev/vuepress-starter) or reproduce the tested build with Node.js 24 and npm.

## Generate the handbook

```sh
git clone https://github.com/gregale-dev/vuepress-starter.git
cd vuepress-starter
git checkout --detach ecc7a43630961e6f572559b732615647218a59d9
npm ci --ignore-scripts
npm test
```

The lockfile pins VuePress 2.0.0-rc.33. The build command is `vuepress build docs`. Three Markdown pages and the generated error page go into `docs/.vuepress/dist/`.

In `docs/.vuepress/config.js`, the [VuePress base](https://vuepress.vuejs.org/reference/config.html#base) determines the URLs used in links, CSS and JavaScript.

```js
import { defineUserConfig } from 'vuepress';
import { viteBundler } from '@vuepress/bundler-vite';
import { defaultTheme } from '@vuepress/theme-default';

export default defineUserConfig({
  title: 'Trail handbook',
  description: 'Maintenance notes for a walking trail',
  base: '/manual/',
  bundler: viteBundler({ viteOptions: { ssr: { noExternal: true } } }),
  theme: defaultTheme({
    navbar: ['/guide/'],
    sidebar: false,
    lastUpdated: false,
    contributors: false,
  }),
});
```

Our initial build compiled successfully but stopped during server rendering because Node could not resolve `@internal/routes`. For this dependency set, `ssr.noExternal: true` keeps the dependencies in the Vite server bundle. The build then rendered all four pages. If your project already builds, keep your working bundler settings.

## Match the public path to the files

The build output still starts with `index.html` at its root. The Dockerfile copies it into a directory called `manual` under Caddy's document root.

```dockerfile
FROM node:24-alpine AS build
WORKDIR /site
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --include=dev --no-audit --no-fund
COPY test.mjs ./
COPY docs/ docs/
RUN npm test

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /site/docs/.vuepress/dist/ /srv/manual/
EXPOSE 8080
```

For example, the browser requests `/manual/guide/junction.html`. Caddy finds it at `/srv/manual/guide/junction.html`. The same rule applies to the generated CSS and JavaScript under `/manual/assets/`.

```text
{
    admin off
    auto_https off
    persist_config off
}

:{$PORT:8080} {
    root * /srv
    redir / /manual/ 308
    respond /ready.txt "ready" 200
    encode gzip
    file_server

    handle_errors 404 {
        rewrite * /manual/404.html
        file_server
    }
}
```

The homepage redirects to the handbook. Unrecognized URLs use the error document while keeping a 404 status. To host at the root, set `base` to `/`, copy the build directly to `/srv/`, remove the root redirect, change the error handler to `/404.html` and update the expected paths in `test.mjs`.

## Deploy and test a deep link

[Install the CLI](/docs/cli) and sign in. Use an unused app name. Check the dry run before deploying the public example, which uses account resources.

```sh
APP=trail-$(date +%s)
gregale deploy --name "$APP" --source=worktree --dry-run
gregale deploy --name "$APP" --source=worktree --no-require-authn --wait
BASE="https://$APP.gregale.app"
curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' "$BASE/"
curl -fsS "$BASE/manual/guide/junction.html" | grep -F 'Record any missing arrows'
curl -sS -o /dev/null -w '%{http_code}\n' "$BASE/manual/unknown"
```

Our root request returned 308 and led to `/manual/`. The nested HTML, stylesheet and JavaScript returned 200 when requested directly. Both an unknown chapter and the same chapter outside the configured base returned 404.

When you are done, verify the temporary app name before running `gregale app delete "$APP"`.
