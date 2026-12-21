**Run Jekyll at build time, then serve the contents of `_site` with Caddy.** The example builds a tiny walking guide. Its harbor page has a pretty permalink, so you can test how a link without a trailing slash behaves and what readers see at a missing URL.

## Build the site once

Put your Jekyll project inside `content/` and keep the Dockerfile, Caddyfile and `gregale.yaml` at the repository root. The example uses Jekyll 4.4.1 with no extra plugins. A site with a Gemfile should install its locked dependencies and use `bundle exec jekyll build` in the build stage.

```dockerfile
FROM ruby:3.4 AS build
WORKDIR /site
RUN gem install jekyll -v 4.4.1 --no-document
COPY content/ ./
RUN JEKYLL_ENV=production jekyll build --strict_front_matter

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /site/_site/ /srv/
EXPOSE 8080
```

The final image serves the generated files. The Ruby toolchain stays in the build stage. Keep private files outside the site source and inspect the generated output before publishing.

## Preserve permalinks and error status

The example sets `permalink: /routes/harbor/` in the front matter of `content/harbor.md`. Jekyll writes `_site/routes/harbor/index.html`. Caddy redirects the bare directory URL to the slash form, which keeps relative links working. The error handler serves a custom HTML page while preserving the 404 status.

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

Create `content/ready.txt` with the word `ready` and use a dedicated path in `gregale.yaml` from the first deployment.

```yaml
hosting:
  health: /ready.txt
```

We first set the check path to `/` and got a successful JSON health response where the homepage should have been. The clean deployment below used `/ready.txt` from the start. On an existing app, check the effective health path before assuming a change to the file took effect.

## Try the walking guide

Use the [tested files](https://github.com/gregale-dev/jekyll-starter/tree/fa91dac0ff082d99a507b91b3dca5b0c4553f1d4) to reproduce the run. The [deploy page](https://gregale.dev/deploy?repo=https://github.com/gregale-dev/jekyll-starter) opens the current starter. For the exact revision, use Git and the [Gregale CLI](/docs/cli) with an account that has room for a new app.

```sh
git clone https://github.com/gregale-dev/jekyll-starter.git
cd jekyll-starter
git checkout --detach fa91dac0ff082d99a507b91b3dca5b0c4553f1d4
APP=jekyll-example-$(date +%s)
gregale deploy --name "$APP" --source=worktree --dry-run
```

Check that the plan adds a new app in the intended account. This sample contains only public example data. Deploy it with public access and copy the resulting HTTPS address into `BASE` without a trailing slash.

```sh
gregale deploy --name "$APP" --source=worktree --no-require-authn --wait
BASE="https://$APP.gregale.app"
curl -fsS "$BASE/" | grep -F 'A walk by the water'
curl -sS -D - -o /dev/null "$BASE/routes/harbor"
curl -fsS "$BASE/routes/harbor/" | grep -F 'ferry stop'
curl -fsS "$BASE/assets/site.css" | grep -F ':root'
curl -sS -w '\n%{http_code}\n' "$BASE/no-such-page"
```

## Check what a reader sees

On the test deployment, the homepage contained “A walk by the water”. The next request returned 308 with a location of `/routes/harbor/`. That URL returned the ferry stop directions. The stylesheet returned CSS and the missing page showed “Trail not found” with HTTP 404. A homepage fallback that returns 200 for every URL would fail this last check.

For a site published under a path prefix, review [Jekyll’s permalink settings](https://jekyllrb.com/docs/permalinks/) and update the links and checks to match its base URL.

When you finish, run `gregale apps rm "$APP"` to remove the temporary app. Check the name before you confirm. The build and requests use your account allowance.
