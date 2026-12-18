**Build Eleventy into `_site/` and serve that directory with Caddy.** Your Markdown, templates and Node dependencies stay in the build stage. The running container needs only Caddy, its configuration and the generated files.

The [Tide notes starter](https://github.com/gregale-dev/eleventy-starter/tree/53313992153b068e88e47bc8179d4aab08ebd9ed) has two Markdown pages, one shared Nunjucks layout and a custom error page. You can [deploy the current starter](https://gregale.dev/deploy?repo=https://github.com/gregale-dev/eleventy-starter) or use the tested revision below.

## Build and check the output

Use Node.js 24 and npm locally. From a clean directory, run these commands.

```sh
git clone https://github.com/gregale-dev/eleventy-starter.git
cd eleventy-starter
git checkout --detach 53313992153b068e88e47bc8179d4aab08ebd9ed
npm ci
npm test
```

The test command runs Eleventy 3.1.8, then checks the generated pages, their internal links and a separate readiness file. Edit `src/field-guide.md` and run `npm run dev` to preview a change.

A page at `src/field-guide.md` becomes `_site/field-guide/index.html`. Link to `/field-guide/` from the homepage. Use `/site.css` with a leading slash in the shared layout so the browser requests the same file from either page.

## Package the generated site

The starter includes this Dockerfile. The build installs development dependencies because that is where the project pins Eleventy. Running the tests inside the build catches a missing page before the image ships.

```dockerfile
FROM node:24-alpine AS build
WORKDIR /site
COPY package.json package-lock.json ./
RUN npm ci --include=dev --ignore-scripts --no-audit --no-fund
COPY eleventy.config.js ./
COPY src/ src/
COPY test/ test/
RUN npm test

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /site/_site/ /srv/
EXPOSE 8080
```

For an existing project, copy your own [Eleventy configuration](https://www.11ty.dev/docs/config/) and all the directories it reads into the build stage. Adjust the tests to match your pages. If you use a different output directory, change the final `COPY` source as well.

## Keep the homepage separate from the health check

Gregale supplies `PORT` and terminates HTTPS. Caddy listens for HTTP inside the container and serves the contents of `/srv`. A missing URL goes through an error handler so the visitor gets the site's own page with HTTP status 404.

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

The starter copies `src/ready.txt` to the root of the output directory. Its `gregale.yaml` reserves that path for platform checks.

```yaml
hosting:
  health: /ready.txt
```

During our test, `/ready.txt` returned HTTP 200 with a JSON response from the platform. The homepage returned the generated HTML. Checking just the health URL would have missed a broken homepage.

## Deploy from the command line

[Install the Gregale CLI](/docs/cli), sign in and choose an account with room for a new app. The dry run should show a new app listening on port 8080 with the health path `/ready.txt`.

```sh
APP=tide-notes-$(date +%s)
gregale deploy --name "$APP" --source=worktree --dry-run
```

The example contains only public files. The next command makes the site publicly accessible and uses your account allowance. Use the HTTPS URL printed by the CLI if it differs from the one below.

```sh
gregale deploy --name "$APP" --source=worktree --no-require-authn --wait
BASE="https://$APP.gregale.app"
```

## Verify the public routes

```sh
curl -fsS "$BASE/" | grep -F 'Reading the shore'
curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' "$BASE/field-guide"
curl -fsS "$BASE/field-guide/" | grep -F 'A guide to tide marks'
curl -fsS "$BASE/site.css" | grep -F ':root'
curl -sS -w '\n%{http_code}\n' "$BASE/missing-notes"
```

The slashless path returned 308 and pointed to `/field-guide/`. Both pages and the CSS matched the local build byte for byte. The missing URL returned our custom HTML and status 404, including when we tried a missing path under a subdirectory.

## Deploy future changes from GitHub

To publish edits from your own repository, fork the starter and [connect GitHub to Gregale](/docs/github-connect-repository). Bind the app to your fork and select the branch you want to publish. Replace `YOUR-ACCOUNT` with your GitHub account and use your actual branch name.

```sh
gregale github link "$APP" --repo YOUR-ACCOUNT/eleventy-starter --branch main
```

A push to that branch triggers the build. Edit the field guide in your fork, push the change and [follow the release](/docs/github-follow-push). Check the nested URL for the new text after the deployment finishes.

For a temporary test, check the value of `$APP` and run `gregale apps rm "$APP"` when you are done.
