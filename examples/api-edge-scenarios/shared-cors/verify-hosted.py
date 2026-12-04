"""Use only two dedicated, public disposable Gregale apps already deployed from this fixture."""
import json, os, re, sys, time, urllib.error, urllib.request, uuid

def fixture_apps(argv):
    if len(argv) != 4:
        raise ValueError("Pass APP_A APP_A_ID APP_B APP_B_ID from the two create receipts.")
    apps = dict(zip(argv[::2], argv[1::2]))
    if len(apps) != 2 or len(set(apps.values())) != 2:
        raise ValueError("Use two distinct app slugs and IDs.")
    for slug, app_id in apps.items():
        if not re.fullmatch(r"dot-cors-[a-z0-9-]{6,40}", slug):
            raise ValueError("Use two disposable slugs beginning dot-cors-.")
        if not re.fullmatch(r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}", app_id):
            raise ValueError("Use the exact app ID from each create receipt.")
    return apps


api = "https://api.gregale.dev"
origins = [f"http://localhost:{port}" for port in (4173, 4174, 4175)]

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

opener = urllib.request.build_opener(NoRedirect())

def request(url, method="GET", headers=None, data=None):
    body = None if data is None else json.dumps(data).encode()
    r = urllib.request.Request(url, body, headers or {}, method=method)
    try:
        with opener.open(r, timeout=20) as resp:
            return resp.status, resp.headers, resp.read()
    except urllib.error.HTTPError as err:
        return err.code, err.headers, err.read()

def control(path, method="GET", data=None, expected=200):
    token = os.environ.get("GREGALE_TOKEN")
    if not token:
        raise RuntimeError("Set GREGALE_TOKEN before starting verification.")
    status, _, raw = request(api+path, method, {
        "Authorization": "Bearer "+token, "Content-Type": "application/json",
        "Idempotency-Key": uuid.uuid4().hex}, data)
    if status != expected:
        try:
            code = json.loads(raw).get("code", "unknown")
        except (ValueError, AttributeError):
            code = "unknown"
        raise RuntimeError(f"{method} {path}: {status} {code} (expected {expected})")
    return json.loads(raw) if raw else {}

def fixture_path(app):
    return f"https://{app}.gregale.dev/api/inventory"

def preflight(app, origin):
    return request(fixture_path(app), "OPTIONS", {
        "Origin": origin, "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "x-fixture-client",
    })

def assert_fixture(app, origin=None, expected_cors=None):
    status, headers, body = request(fixture_path(app), headers=({"Origin": origin, "X-Fixture-Client": "smoke"} if origin else None))
    assert status == 200 and json.loads(body) == {"inventory": ["fixture-catalog"], "revision": "cors-fixture-v1"}, (app, status)
    assert headers.get("Access-Control-Allow-Origin") == expected_cors, (app, origin)

def deployments(app):
    items = control(f"/v1/apps/{app}/deployments?limit=20")["items"]
    live = [row["id"] for row in items if row["status"] == "live" and row["traffic_percent"] == 100 and row.get("scope", "default") in ("", "default", "production")]
    assert len(live) == 1, (app, live)
    return live[0], sorted(row["id"] for row in items)

def verify_phase(apps, allowed, denied):
    failures = None
    for _ in range(12):
        try:
            for app in apps:
                status, headers, _ = preflight(app, allowed)
                assert status == 204 and headers.get("Access-Control-Allow-Origin") == allowed, (app, status, allowed)
                assert "GET" in headers.get("Access-Control-Allow-Methods", "").upper().split(", ") or any(
                    v.strip().upper() == "GET" for v in headers.get("Access-Control-Allow-Methods", "").split(",")
                ), (app, "allowed methods")
                assert "x-fixture-client" in [v.strip().lower() for v in headers.get("Access-Control-Allow-Headers", "").split(",")], (app, "allowed headers")
                assert_fixture(app, allowed, allowed)
                for origin in denied:
                    _, rejected, _ = preflight(app, origin)
                    assert rejected.get("Access-Control-Allow-Origin") not in (origin, "*"), (app, origin)
            return
        except AssertionError as err:
            failures = err
            time.sleep(2)
    raise failures

def verify_app(app, expected_id, read=control):
    current = read(f"/v1/apps/{app}")
    if not isinstance(current, dict) or current.get("id") != expected_id or current.get("slug") != app:
        raise RuntimeError("App identity differs from its creation receipt; refusing to write a rule to this app.")
    rules = read(f"/v1/apps/{app}/edge-rules?covering=true")
    if not isinstance(rules, list):
        raise RuntimeError("Unexpected covering-rule response; refusing to write a rule to this app.")
    for rule in rules:
        if not isinstance(rule, dict) or not isinstance(rule.get("kind"), str):
            raise RuntimeError("Unknown covering rule; refusing to write a rule to this app.")
        if rule["kind"] != "cors" or rule.get("enabled") is False or rule.get("expired") is True:
            continue
        host = rule.get("match_host")
        # The API includes exact-host rules from siblings, even when their host
        # differs. Only skip a canonical, provably different exact DNS name.
        if isinstance(host, str) and re.fullmatch(r"[A-Za-z0-9-]+(?:[.][A-Za-z0-9-]+)+", host):
            if host.lower() != app + ".gregale.dev":
                continue
        raise RuntimeError("Found a potentially overlapping CORS rule; refusing to write a rule to this app.")



def run(apps):
    before = {}
    for app, expected_id in apps.items():
        verify_app(app, expected_id)
        assert_fixture(app)
        assert_fixture(app, origins[0])
        before[app] = deployments(app)

    preset = None
    rules = []
    try:
        preset = control("/v1/cors-presets", "POST", {
            "name": "dot-cors-"+uuid.uuid4().hex[:12], "allow_origins": [origins[0]],
            "allow_methods": ["GET"], "allow_headers": ["X-Fixture-Client"],
            "allow_credentials": False, "max_age_seconds": 0,
        }, 201)["id"]
        print("Created disposable preset:", preset, flush=True)
        for app, expected_id in apps.items():
            verify_app(app, expected_id)
            rule = control(f"/v1/apps/{app}/edge-rules", "POST", {
                "kind": "cors", "match_host": app+".gregale.dev",
                "match_path": "/api/inventory", "priority": 100, "enabled": True,
                "action": {"cors_preset_id": preset},
            }, 201)["id"]
            rules.append(rule)
            print("Created disposable rule:", app, rule, flush=True)
        verify_phase(apps, origins[0], origins[1:])
        print("Before: old origin reads both; new and control origins blocked.", flush=True)
        control(f"/v1/cors-presets/{preset}", "PATCH", {"allow_origins": [origins[1]]})
        verify_phase(apps, origins[1], [origins[0], origins[2]])
        assert all(before[app] == deployments(app) for app in apps), "deployment changed"
        print("After: new origin reads both; old and control origins blocked.", flush=True)
        for app in apps:
            print(app, "unchanged live release", before[app][0], flush=True)
    finally:
        had_cleanup_error = False
        for rule in reversed(rules):
            try:
                control(f"/v1/edge-rules/{rule}", "DELETE", expected=204)
            except RuntimeError as err:
                had_cleanup_error = True
                print("Cleanup error:", err, file=sys.stderr, flush=True)
        if preset:
            control(f"/v1/cors-presets/{preset}", "DELETE", expected=204)
            print("Deleted disposable preset.", flush=True)
        if had_cleanup_error:
            raise RuntimeError("At least one rule cleanup was not verified.")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run without Python optimization so verification assertions are active.")
    run(fixture_apps(sys.argv[1:]))
