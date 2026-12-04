# Gregale API edge scenarios

Five small, independent fixtures for learning what an API gateway can handle before forwarding a request. Deploy each scenario from its own Docker context. Use only new disposable apps and synthetic data. Reserve a random new app name with the apps create API and stop if it reports a conflict. Do not use a deployment command to claim an existing name. Follow the corresponding guide for the product configuration and limits. Nothing here needs real customer credentials, data, billing, or infrastructure.

| Folder              | Scenario                                              | Local test                    |
| ------------------- | ----------------------------------------------------- | ----------------------------- |
| `stale-cache`       | Public cache freshness, application 503, and recovery | `node --test server.test.mjs` |
| `async-export`      | Accept an export, then poll its invocation            | `node --test server.test.mjs` |
| `edge-jwt`          | Verify JWT issuer, audience and expiry at the edge    | `node --test demo.test.mjs`   |
| `consumer-rotation` | Overlap and revoke one synthetic customer credential  | `python test_verify.py`       |
| `shared-cors`       | Reuse one origin list across two apps                 | `node --test server.test.mjs` |

Run a local test in its folder using Node.js 22+ or Python 3.10+. A local test verifies the fixture, not the hosted edge behavior. Async route support is account-gated. Never paste a platform management key into a browser or send it to an application hostname. Keep temporary signing keys outside all Docker contexts, archives, and repositories. Remove the resources you create after testing.
