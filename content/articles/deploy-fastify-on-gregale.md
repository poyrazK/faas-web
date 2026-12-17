**A client can get HTTP 200 while the server is still waiting to close.** In this example you will send a shutdown signal during a Fastify request, check that the client receives the full response and verify that Node exits cleanly. Then you will deploy the same server to Gregale and test the first request after it goes idle.

The [Fastify starter](https://github.com/gregale-dev/fastify-starter/tree/6bbd73ebcd10bcdec69e61d6aaae4d80459a9b91) uses Fastify 5.12.10, HTTP/1.1 and a synthetic route that takes 600 ms to return a total of 36. It needs no database or API keys.

## Send a signal while a request is in flight

Use Git and Node 24 on macOS or Linux. Each test binds a temporary port on the loopback interface.

```sh
git clone https://github.com/gregale-dev/fastify-starter.git
cd fastify-starter
git checkout --detach 6bbd73ebcd10bcdec69e61d6aaae4d80459a9b91
npm ci --ignore-scripts
npm test
```

The parent process calls `/sample` with Node’s built-in `fetch`. It waits for the child to print `sample.started` from inside the handler before sending SIGTERM. That event tells you the request is already active. A fixed delay could send the signal before the request reaches the server.

Check for two passing tests. Each one requires HTTP 200, the expected sample ID and total, a completed response before the close hook, and exit code zero within the ten-second test deadline. The second test starts a fresh process and repeats the sequence with SIGINT.

## Check the socket as well as the response

The server calls `app.close()` with `forceCloseConnections` set to `'idle'`. At that instant, the handler is still doing work. For this HTTP/1.1 server, the following hook tells the client to close the connection after receiving the response if shutdown has begun.

```js
app.addHook('onSend', async (_request, reply, payload) => {
  if (draining) reply.header('Connection', 'close');
  return payload;
});
```

To reproduce the control, temporarily remove just the `reply.header` line in `server.js` and replace the connection-header assertion in `test/lifecycle.test.js` with `console.log(res.headers.get('connection'))`. Run the SIGTERM test with `node --test --test-name-pattern=SIGTERM test/lifecycle.test.js`. Restore those two lines before deploying.

On macOS with Node 24.24.0 and 26.5.0, the control returned `keep-alive`, HTTP 200 and the expected total, then timed out waiting for the child to exit. With the header, both signal tests passed on both versions. This result depends on the client, protocol and timing. See Fastify’s [shutdown lifecycle](https://fastify.dev/docs/latest/Reference/Lifecycle/#shutdown-lifecycle) for hook order.

This hook can only affect responses whose headers have yet to go out. Do not send a `Connection` header over HTTP/2. Upgraded WebSockets, long streams and work that exceeds a host’s shutdown window need separate handling.

## Deploy the public demo

Sign in with the [Gregale CLI](/docs/cli), check your [app and compute allowance](/pricing) and choose an unused name. Use only synthetic data. The Docker build runs the tests on Node 24. The final image runs `node server.js` as an unprivileged user and listens on all interfaces.

```sh
APP=fastify-demo-$(date +%s)
gregale deploy --name "$APP" --source=worktree --no-require-authn --rollout immediate --wait
gregale app "$APP" --idle 15
curl -fsS "https://$APP.gregale.app/checks/ready"
```

Look for `{"ready":true}`. We saw the edge return `{"status":"ok","source":"edge"}` on the configured health path, `/healthz`. The separate readiness route checks that a request reaches Fastify.

## Make the first request after idle count

Stop external monitors and leave the app alone. Use the instance list to observe it without making an HTTP request to the app.

```sh
sleep 35
gregale app instances "$APP" --all
```

The [idle timeout](/docs/scale-to-zero-idle-timeout) is a threshold. Check the current deployment for a parked row and no resident instance. A frozen instance can still be resident, and a previously parked row can coexist with a running instance.

Our US demo was still resident several minutes after the last request. We used the following command to park it explicitly. If your demo is still resident, verify that `$APP` names the disposable app before running it. Parking stops every instance of that app.

```sh
gregale app park "$APP"
gregale app instances "$APP" --all
```

Once the current release has parked, skip the readiness call. Make `/sample` the first request.

```sh
node check-wake.js "$APP"
gregale app instances "$APP" --all
```

In our test, both requests returned HTTP 200 with total 36, the sample IDs differed and the instance list showed a resident server after traffic. The startup marker may survive a snapshot, so it cannot identify a fresh process reliably. Elapsed times include the artificial delay and network overhead.

The hosted test checks application responses across idle periods. Only the local tests deliver signals. Parking does not establish that a host sent SIGTERM or that a deployment will allow enough time for every request to finish.

When you are done, check that `$APP` names your disposable demo and run `gregale app delete "$APP"`.
