"""Verify one already-deployed, disposable Gregale fixture. Never prints keys."""
import json
import os
import re
import sys
import time
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, Request, build_opener
from uuid import uuid4

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

opener = build_opener(NoRedirect())

def request(url, method="GET", key=None, body=None):
    headers = {"Accept": "application/json", "Cache-Control": "no-cache"}
    if key:
        headers["Authorization"] = "Bearer " + key
    if body is not None:
        headers["Content-Type"] = "application/json"
    req = Request(url, headers=headers, method=method,
                  data=json.dumps(body).encode() if body is not None else None)
    try:
        result = opener.open(req, timeout=20)
    except HTTPError as err:
        result = err
    with result:
        try:
            data = json.loads(result.read(1024 * 1024))
        except (ValueError, UnicodeError):
            data = {}
        return result.status, data

def check(condition, message):
    if not condition:
        raise RuntimeError(message)

def run():
    slug, app_id = sys.argv[1:]
    check(re.fullmatch(r"dot-consumer-[0-9a-f]{10,16}", slug), "expected a fresh dot-consumer test slug")
    owner = os.environ["GREGALE_TOKEN"]
    control = "https://api.gregale.dev/v1/apps/" + slug
    route = "https://" + slug + ".gregale.dev/rotation-proof"
    fixture = {"fixture": "consumer-rotation-v1", "records": []}

    def api(path, method="GET", data=None, expect=200):
        code, body = request(control + path, method, owner, data)
        check(code == expect, f"{method} control request: expected {expect}, got {code}")
        return body

    def deployments():
        rows = api("/deployments?limit=20")["items"]
        live = [d["id"] for d in rows if d["status"] == "live" and d.get("traffic_percent") == 100]
        check(len(rows) == 1 and len(live) == 1, "expected one 100%-serving deployment on fresh fixture")
        return live[0]

    app = api("")
    check(app["id"] == app_id and app["consumer_auth_mode"] == "required"
          and not app["require_authn"], "app identity or auth mode does not match fixture")
    check(api("/consumers").get("consumers") in (None, []), "app must not have existing consumers")
    baseline = deployments()
    code, data = request(route)
    check(code == 401 and data.get("code") == "consumer_key_required", "consumer auth is not enforced")
    consumer = api("/consumers", "POST", {"name": "Rotation drill", "external_ref": "drill-" + uuid4().hex}, 201)
    check(consumer["app_id"] == app_id and consumer["status"] == "active", "unexpected consumer receipt")
    keypath = "/consumers/" + consumer["id"] + "/keys"

    def issue(name):
        k = api(keypath, "POST", {"name": name, "scopes": ["read"]}, 201)
        check(k["consumer_id"] == consumer["id"] and k["scopes"] == ["read"] and k["key"].startswith("ck_"),
              "key receipt did not identify expected consumer and scope")
        return k

    def admits(k):
        code, body = request(route, key=k)
        check(code == 200 and body == fixture, f"expected fixture 200, got {code}")
        return code

    old = issue("rotation-old")
    old_status = admits(old["key"])
    new = issue("rotation-new")
    check(new["id"] != old["id"], "replacement ID equals old ID")
    overlap = [admits(old["key"]), admits(new["key"])]
    revoked = api(keypath + "/" + old["id"], "DELETE")
    check(revoked["id"] == old["id"] and bool(revoked["revoked_at"]) and "key" not in revoked,
          "revocation receipt did not identify only old key")
    deadline = time.monotonic() + 40
    while True:
        denied, body = request(route, key=old["key"])
        if denied == 401 and body.get("code") == "consumer_key_inactive":
            break
        check(denied == 200 and body == fixture and time.monotonic() < deadline,
              f"expected old credential rejection, got {denied}")
        time.sleep(3)
    new_status = admits(new["key"])
    check(deployments() == baseline, "serving deployment changed")
    current = api("/consumers/" + consumer["id"])
    check(current["id"] == consumer["id"] and current["status"] == "active", "consumer changed")
    print(json.dumps({"initial_old": old_status, "overlap_old_new": overlap,
                      "after_revoke_old_new": [denied, new_status], "consumer_id": current["id"],
                      "unchanged_deployment_id": baseline}))

if __name__ == "__main__":
    try:
        run()
    except RuntimeError as exc:
        sys.exit(str(exc))
    except Exception as exc:
        sys.exit("verification aborted: " + type(exc).__name__)
