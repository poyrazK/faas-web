**Use Mist to listen on `0.0.0.0` at the port Gregale supplies. Build an Erlang shipment in Docker and run its entrypoint in an Erlang runtime image.** This example serves a small harbor log and a fixed sample tide reading. It needs no database, API key or live weather feed.

## Start the HTTP listener

The [sample project](https://github.com/gregale-dev/gleam-starter/tree/08868d4dab3cabd189fcfc72da45f34ab59727f7) uses [Mist](https://hexdocs.pm/mist/) 6.0.3 and [Envoy](https://hexdocs.pm/envoy/envoy.html) 1.2.0. The `main` function in `src/harbor.gleam` reads the port before starting the listener.

```gleam
pub fn main() {
  let port = case envoy.get("PORT") {
    Ok(value) -> {
      let assert Ok(number) = int.parse(value)
      number
    }
    Error(_) -> 8080
  }
  let assert Ok(_) =
    handle
    |> mist.new
    |> mist.bind("0.0.0.0")
    |> mist.port(port)
    |> mist.start
  process.sleep_forever()
}
```

A missing `PORT` falls back to 8080 for local use. An invalid value stops startup so a configuration error is visible. Binding to a loopback address would leave a healthy local process unreachable from outside its container. The final call keeps the main process alive after the server starts.

## Package the application

Both stages use Erlang 28 on Alpine. The build copies the Gleam compiler from the project image. The second stage runs the shipment as an unprivileged user.

```dockerfile
FROM erlang:28-alpine AS build
COPY --from=ghcr.io/gleam-lang/gleam:v1.19.2-erlang-alpine /bin/gleam /bin/gleam
WORKDIR /app
COPY gleam.toml ./
RUN gleam deps download
COPY src/ src/
RUN gleam export erlang-shipment

FROM erlang:28-alpine
RUN addgroup -S harbor && adduser -S -G harbor harbor
WORKDIR /app
COPY --from=build /app/build/erlang-shipment/ ./
USER harbor
EXPOSE 8080
ENTRYPOINT ["/app/entrypoint.sh"]
CMD ["run"]
```

The example resolves dependencies when the dependency layer builds. For a service where you need repeatable package versions, commit your generated `manifest.toml` and copy it alongside `gleam.toml` before running `gleam deps download`. The example uses floating base image tags, so rebuilding later can also pick up newer OS packages.

## Check a request end to end

The app answers `/ready` for startup. Use that path in `gregale.yaml` and test a separate route through the public address. A health response alone cannot tell you whether the handler for the tide reading works.

Use the [tested files](https://github.com/gregale-dev/gleam-starter/tree/08868d4dab3cabd189fcfc72da45f34ab59727f7) to reproduce the run. The [deploy page](https://gregale.dev/deploy?repo=https://github.com/gregale-dev/gleam-starter) opens the current starter. For the exact revision, use Git and the [Gregale CLI](/docs/cli) with an account that has room for a new app.

```sh
git clone https://github.com/gregale-dev/gleam-starter.git
cd gleam-starter
git checkout --detach 08868d4dab3cabd189fcfc72da45f34ab59727f7
APP=gleam-example-$(date +%s)
gregale deploy --name "$APP" --source=worktree --dry-run
```

Check that the plan adds a new app in the intended account. This sample contains only public example data. Deploy it with public access and copy the resulting HTTPS address into `BASE` without a trailing slash.

```sh
gregale deploy --name "$APP" --source=worktree --no-require-authn --wait
BASE="https://$APP.gregale.app"
curl -fsS "$BASE/"
curl -fsS "$BASE/api/tide"
curl -sS -w '\n%{http_code}\n' "$BASE/missing"
```

The test deployment returned `Harbor log` at the root, `falling` from `/api/tide`, and `unknown route` with HTTP 404 for the last request. If startup succeeds but a route fails, check the request path in the handler. If startup itself fails, check that the shipment includes `entrypoint.sh` and that the listening port matches the one Gregale assigned.

When you finish, run `gregale apps rm "$APP"` to remove the temporary app. Check the name before you confirm. The build and requests use your account allowance.
