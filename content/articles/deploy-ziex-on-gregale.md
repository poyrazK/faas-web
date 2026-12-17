**Compile the Ziex app on Linux, then copy the entire bundle into the serving image.** This preserves the public assets alongside the native binary. You can check both with a two-page walking guide that has a link to a pier and a separate stylesheet.

## Match the compiler to the project

The [starter](https://github.com/gregale-dev/ziex-starter/tree/3d3936a23358eb51f94f24b89936d64caf96183b) uses Zig 0.17.0 and pins Ziex to commit `70134f5` in `build.zig.zon`. Its build setup comes from the [Ziex project template](https://github.com/ziex-dev/template-railway/tree/a8da8e67f6df1c4934dc4f3f0622a6154f4d600f). The sample leaves out the database and key-value examples. All it needs is the application and the files under `app/public`.

The Dockerfile targets Linux x86-64, the architecture used for this run. If you build locally on another architecture, use a compatible builder. When upgrading Zig, change the archive and its checksum together using the [official downloads](https://ziglang.org/download/).

```dockerfile
FROM alpine:3.24.4 AS build
WORKDIR /build
RUN wget -q https://ziglang.org/download/0.17.0/zig-x86_64-linux-0.17.0.tar.xz -O zig.tar.xz \
    && echo "1cbe9df9f27e6b78d14ccbca43b6703a404ef79ef1c463de901d7f088d4e2026  zig.tar.xz" | sha256sum -c - \
    && tar -xf zig.tar.xz && mv zig-x86_64-linux-0.17.0 /opt/zig
ENV PATH="/opt/zig:${PATH}"
COPY build.zig build.zig.zon ./
RUN zig build --fetch
RUN zig build zx -- version
COPY app/ ./app/
RUN zig build zx -- build --release=safe
RUN zig build zx -- bundle

FROM alpine:3.24.4
WORKDIR /app
COPY --from=build /build/bundle/ /app/
ENV HOST=0.0.0.0
EXPOSE 8080
ENTRYPOINT ["/app/ziex_app"]
```

The dependency fetch runs before the source is copied. An edit to a page can reuse that layer when the build cache is available. The final image includes the output of `zig build zx -- bundle` and starts `ziex_app` from its working directory.

## Give the app its own routes

The image sets `HOST=0.0.0.0` so the listener accepts traffic from outside the container. Gregale supplies `PORT`. In this build the exposed port is 8080.

| File                     | Request      | What to check                                              |
| ------------------------ | ------------ | ---------------------------------------------------------- |
| `app/pages/page.zx`      | `/`          | The link to the pier                                       |
| `app/pages/pier/page.zx` | `/pier`      | A direct request works without first visiting the homepage |
| `app/public/walks.css`   | `/walks.css` | The response is CSS                                        |
| `app/public/ready.txt`   | `/ready.txt` | The startup check has a dedicated path                     |

The sample sets `hosting.health` to `/ready.txt` in `gregale.yaml`. The edge can respond to requests on that path, so use the other three URLs to test the deployed application.

## Verify a clean deployment

Use the [tested files](https://github.com/gregale-dev/ziex-starter/tree/3d3936a23358eb51f94f24b89936d64caf96183b) to reproduce the run. The [deploy page](https://gregale.dev/deploy?repo=https://github.com/gregale-dev/ziex-starter) opens the current starter. For the exact revision, use Git and the [Gregale CLI](/docs/cli) with an account that has room for a new app.

```sh
git clone https://github.com/gregale-dev/ziex-starter.git
cd ziex-starter
git checkout --detach 3d3936a23358eb51f94f24b89936d64caf96183b
APP=ziex-example-$(date +%s)
gregale deploy --name "$APP" --source=worktree --dry-run
```

Check that the plan adds a new app in the intended account. This sample contains only public example data. Deploy it with public access and copy the resulting HTTPS address into `BASE` without a trailing slash.

```sh
gregale deploy --name "$APP" --source=worktree --no-require-authn --wait
BASE="https://$APP.gregale.app"
curl -fsS "$BASE/" | grep -F 'Take the pier route'
curl -fsS "$BASE/pier" | grep -F 'red lighthouse'
curl -fsS "$BASE/walks.css" | grep -F '#e6f1f5'
curl -sS -o /dev/null -w '%{http_code}\n' "$BASE/missing"
```

Our run returned 200 for the homepage and the nested page. The stylesheet returned 200 with a CSS content type, and the missing route returned 404. If the markup loads without styles, inspect the contents of the bundle and the destination of the final `COPY` instruction. The layout requests `/walks.css` from the root on both pages.

When you finish, run `gregale apps rm "$APP"` to remove the temporary app. Check the name before you confirm. The build and requests use your account allowance.
