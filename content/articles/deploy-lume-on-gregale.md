**Serve the contents of `_site/` as the root of your site.** Lume 4 builds Markdown and Vento templates with Node.js. Caddy can serve the generated files, redirect a directory path to its trailing slash and return a custom error page when a file is missing.

The [Pier journal example](https://github.com/gregale-dev/lume-starter/tree/77ff9c24608ab451af6c15e597058afd7f879e41) includes a homepage, a story one directory deeper and a shared stylesheet. You can [deploy a copy](https://gregale.dev/deploy?repo=https://github.com/gregale-dev/lume-starter) or follow the steps below with the exact revision we checked.

## Build a nested page

Use Node.js 24 and npm. This example uses [Lume 4](https://lume.land/docs/overview/installation/), so older Deno projects need their own build command.

```sh
git clone https://github.com/gregale-dev/lume-starter.git
cd lume-starter
git checkout --detach 77ff9c24608ab451af6c15e597058afd7f879e41
npm ci --ignore-scripts
npm test
```

The build reads `src/notes/dawn.md` and writes `_site/notes/dawn/index.html`. Open `src/_includes/base.vto` and check the stylesheet URL. The leading slash in `/shore.css` matters. A relative link to `shore.css` would send the browser to `/notes/dawn/shore.css` on the story page.

The configuration copies two files without turning them into pages.

```ts
import lume from '@lumeland/lume';

const site = lume({ src: './src' });
site.add('shore.css');
site.add('ready.txt');
export default site;
```

## Give the error page a stable filename

Set `url: /404.html` in the front matter of `src/404.md`. The tests check this exact file because Caddy's error handler reads it when a request fails.

```text
{
    admin off
    auto_https off
    persist_config off
}

:{$PORT:8080} {
    root * /srv
    encode gzip
    file_server

    handle_errors 404 {
        rewrite * /404.html
        file_server
    }
}
```

The handler rewrites the request internally. A visitor gets the custom page at the original URL with HTTP status 404. This also works for a missing story deep in the site.

## Deploy the generated files

The Dockerfile runs the same tests before copying the site to the final image. Adapt the copy steps if you have a different source directory or additional build inputs.

```dockerfile
FROM node:24-alpine AS build
WORKDIR /site
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --include=dev --no-audit --no-fund
COPY test.mjs ./
COPY _config.ts ./
COPY src/ src/
RUN npm test

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /site/_site/ /srv/
EXPOSE 8080
```

[Install the CLI](/docs/cli) and sign in. The example reserves `/ready.txt` for health checks. Check the dry run for a new app listening on port 8080. The deployment command uses account resources and makes this example public.

```sh
APP=pier-$(date +%s)
gregale deploy --name "$APP" --source=worktree --dry-run
gregale deploy --name "$APP" --source=worktree --no-require-authn --wait
BASE="https://$APP.gregale.app"
```

## Check what readers receive

```sh
curl -fsS "$BASE/notes/dawn/" | grep -F 'Dawn count'
curl -fsS "$BASE/shore.css" | grep -F ':root'
curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' "$BASE/notes/dawn"
curl -sS -w '\n%{http_code}\n' "$BASE/notes/missing"
```

On our temporary app, the path without a trailing slash redirected with 308. The two pages, stylesheet and both tested missing paths matched their local files byte for byte. The health endpoint returned platform JSON, so check the HTML separately.

When you are finished with a temporary copy, verify the value of `$APP` and run `gregale app delete "$APP"`.
