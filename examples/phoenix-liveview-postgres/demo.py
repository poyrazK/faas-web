"""Create, deploy, and remove only the disposable Phoenix starter resources."""
import argparse
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

API = "https://api.gregale.dev"
ROOT = Path(__file__).resolve().parent
SCOPE = "default"
BINDINGS = {"DATABASE_URL": "read_write", "MIGRATION_DATABASE_URL": "migration"}
SLUG = re.compile(r"phoenix-demo-[0-9a-f]{16}")
SOURCE = (
    ".dockerignore", "Dockerfile", "gregale.yaml", "mix.exs", "mix.lock",
    "migrate.sh", "pack-assets.sh", "config/config.exs", "config/runtime.exs",
    "lib/live_counter.ex", "priv/repo/migrations/20261204000001_create_counter.exs",
    "priv/static/assets/demo.css", "priv/static/assets/demo.js",
)

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def need(condition, message):
    if not condition:
        raise RuntimeError(message)

def exact_id(value):
    try:
        need(isinstance(value, str) and str(uuid.UUID(value)) == value, "Missing resource UUID.")
    except ValueError:
        raise RuntimeError("Invalid resource UUID.") from None
    return value

def client(token):
    opener = urllib.request.build_opener(NoRedirect())
    def call(method, path, body=None, *, expected=(200,)):
        headers = {"Authorization": "Bearer " + token}
        if body is not None:
            headers["Content-Type"] = "application/json"
        if method == "POST":
            headers["Idempotency-Key"] = uuid.uuid4().hex
        request = urllib.request.Request(API+path, method=method, headers=headers,
            data=None if body is None else json.dumps(body).encode())
        try:
            with opener.open(request, timeout=20) as response:
                data = response.read()
                code, result = response.status, json.loads(data) if data else {}
        except urllib.error.HTTPError as error:
            code = error.code
            try:
                result = json.load(error)
            except ValueError:
                result = {}
        if code not in expected:
            failure = str(result.get("code", "")) if isinstance(result, dict) else ""
            safe = failure if re.fullmatch(r"[a-z0-9_.-]{1,100}", failure) else ""
            raise RuntimeError(f"{method} {path}: HTTP {code} {safe}".rstrip())
        return code, result
    return call

def write_receipt(path, receipt):
    with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as file:
        temp = Path(file.name)
        try:
            json.dump(receipt, file, indent=2)
            file.flush()
            os.fsync(file.fileno())
            os.replace(temp, path)
        finally:
            temp.unlink(missing_ok=True)

def validate_receipt(receipt, require_complete=False):
    need(isinstance(receipt, dict) and receipt.get("version") == 1 and isinstance(receipt.get("slug"), str)
        and SLUG.fullmatch(receipt["slug"]) and receipt.get("database_name") == receipt["slug"]+"-db",
        "Not a Phoenix demo receipt.")
    for field in ("app_id", "database_id"):
        if require_complete or field in receipt:
            exact_id(receipt.get(field))
    if require_complete:
        need(set(receipt.get("bindings", {})) == set(BINDINGS), "Both binding UUIDs are required.")
        ids = [exact_id(v) for v in receipt["bindings"].values()]
        need(len(set(ids)) == 2, "Bindings must have distinct UUIDs.")

def checked_app(call, receipt, allow_gone=False):
    path = "/v1/apps/"+receipt["slug"]
    code, result = call("GET", path, expected=(200, 404) if allow_gone else (200,))
    if code == 404:
        return None
    need(result.get("id") == exact_id(receipt["app_id"]) and result.get("slug") == receipt["slug"],
         "App identity changed; refusing to mutate.")
    return result

def checked_db(call, receipt, allow_gone=False):
    path = "/v1/postgres/databases/"+exact_id(receipt["database_id"])
    code, result = call("GET", path, expected=(200, 404) if allow_gone else (200,))
    if code == 404:
        return None
    need(result.get("id") == receipt["database_id"] and result.get("name") == receipt["database_name"],
         "Database identity changed; refusing to mutate.")
    return result

def check_binding(value, receipt, key, expected_id):
    expected = {"id": expected_id, "app_id": receipt["app_id"], "database_id": receipt["database_id"],
                "environment_key": key, "access": BINDINGS[key], "scope": SCOPE}
    need(all(value.get(k) == v for k, v in expected.items()), f"{key}: binding identity changed.")

def wait_ready(read, label, *, timeout=120, now=time.monotonic, sleep=time.sleep):
    cutoff = now()+timeout
    while True:
        current = read()
        state = current.get("state")
        if state == "ready" and not current.get("rotation_pending"):
            return
        need(state not in {"failed", "error", "deleted", "deleting", "delete_scheduled"},
             f"{label} ended in {state}.")
        remaining = cutoff-now()
        need(remaining > 0, f"{label} never became ready; do not deploy yet.")
        sleep(min(3, remaining))

def wait_for_bindings(call, receipt, waiter=wait_ready):
    for key in BINDINGS:
        expected_id = exact_id(receipt["bindings"][key])
        def read():
            _, value = call("GET", "/v1/postgres/bindings/"+expected_id)
            check_binding(value, receipt, key, expected_id)
            return value
        waiter(read, key)

def prepare(call, save, waiter=wait_ready):
    slug = "phoenix-demo-"+secrets.token_hex(8)
    receipt = {"version": 1, "slug": slug, "database_name": slug+"-db", "bindings": {}}
    save(receipt)
    _, app = call("POST", "/v1/apps", {
        "slug": slug, "type": "app", "visibility": "public", "require_authn": True,
        "websocket_enabled": True, "max_concurrency": 1,
    }, expected=(201,))
    need(app.get("slug") == slug, "App create returned a different slug.")
    receipt["app_id"] = exact_id(app.get("id"))
    save(receipt)
    checked_app(call, receipt)
    _, db = call("POST", "/v1/postgres/databases", {
        "name": receipt["database_name"], "service_class": "development", "scale_to_zero": True,
    }, expected=(201,))
    need(db.get("name") == receipt["database_name"], "Database create returned a different name.")
    receipt["database_id"] = exact_id(db.get("id"))
    save(receipt)
    waiter(lambda: checked_db(call, receipt), "Database")
    for key, access in BINDINGS.items():
        checked_app(call, receipt)
        _, value = call("POST", f"/v1/postgres/databases/{receipt['database_id']}/bindings", {
            "app_id": receipt["app_id"], "scope": SCOPE, "environment_key": key, "access": access,
        }, expected=(201,))
        binding_id = exact_id(value.get("id"))
        check_binding(value, receipt, key, binding_id)
        receipt["bindings"][key] = binding_id
        save(receipt)
    validate_receipt(receipt, require_complete=True)
    wait_for_bindings(call, receipt, waiter)
    return receipt

def deploy_guard(call, receipt, waiter=wait_ready):
    validate_receipt(receipt, require_complete=True)
    checked_app(call, receipt)
    waiter(lambda: checked_db(call, receipt), "Database")
    wait_for_bindings(call, receipt, waiter)
    app = checked_app(call, receipt)
    need(app.get("max_concurrency") == 1 and app.get("websocket_enabled") is True,
         "Expected one replica and WebSocket upgrades on the exact test app.")
    url = urllib.parse.urlsplit(app.get("url") or "")
    need(url.scheme == "https" and not url.username and not url.password and url.port in (None, 443)
         and url.hostname and url.hostname.split(".")[0] == receipt["slug"]
         and url.hostname.endswith(".gregale.dev"), "Expected the test app's Gregale HTTPS URL.")
    return url.hostname

def deploy(call, receipt, token):
    with tempfile.TemporaryDirectory(prefix="phoenix-demo-upload-") as directory:
        staging = Path(directory)/"starter"
        for name in SOURCE:
            path = staging/name
            path.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(ROOT/name, path)
        env = {k: v for k, v in os.environ.items() if not k.startswith(("GREGALE_", "FAAS_"))}
        env.update(GREGALE_TOKEN=token, GREGALE_API_URL=API, FAAS_API=API,
                   XDG_CONFIG_HOME=directory+"/config", XDG_STATE_HOME=directory+"/state")
        host = deploy_guard(call, receipt)
        path = Path(directory)/"secrets.env"
        with path.open("x", opener=lambda name, flags: os.open(name, flags, 0o600)) as file:
            file.write(f"PHX_HOST={host}\nSECRET_KEY_BASE={secrets.token_hex(64)}\n")
        subprocess.run(["gregale","--non-interactive","deploy","--name",receipt["slug"],"--path",str(staging),
            "--source","worktree","--no-require-authn","--secrets-file",str(path),"--yes","--wait","--timeout","6m"],
            cwd=staging, env=env, timeout=385, check=True)
        print("Verify both browser tabs at https://"+host)

def cleanup(call, receipt, *, authorized=False):
    need(authorized, "Pass --yes to remove only the disposable resources in this receipt.")
    validate_receipt(receipt)
    need("app_id" in receipt or "database_id" in receipt,
         "No confirmed resource IDs. Inspect any uncertain creates; do not delete by name.")
    # Read both identities before the first deletion. Never purge a database.
    app = checked_app(call, receipt, allow_gone=True) if receipt.get("app_id") else None
    db = checked_db(call, receipt, allow_gone=True) if receipt.get("database_id") else None
    if app is not None:
        path = "/v1/apps/"+receipt["slug"]
        call("DELETE", path, expected=(204, 404))
        need(checked_app(call, receipt, allow_gone=True) is None,
             "Test app removal is not confirmed; database was not deleted.")
    if db is not None and db.get("state") not in {"delete_scheduled", "deleting", "deleted"}:
        _, result = call("DELETE", "/v1/postgres/databases/"+receipt["database_id"])
        need(result.get("id") == receipt["database_id"] and result.get("name") == receipt["database_name"],
             "Database deletion receipt does not match.")
        need(result.get("restorable_until") or result.get("state") in {"delete_scheduled", "deleting", "deleted"},
             "Check the database deletion status; removal is not confirmed.")
    print("Confirmed disposable resources removed or scheduled for deletion; no database purge.")

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("prepare", "deploy", "cleanup"))
    parser.add_argument("receipt", type=Path, help="private JSON receipt outside the checkout")
    parser.add_argument("--yes", action="store_true", help="confirm teardown of the exact test resources")
    args = parser.parse_args()
    token = os.environ.get("GREGALE_TOKEN")
    if not token:
        parser.error("Set GREGALE_TOKEN for the disposable workspace.")
    call = client(token)
    try:
        if args.action == "prepare":
            with args.receipt.open("x", opener=lambda name, flags: os.open(name, flags, 0o600)) as file:
                file.write("{}\n")
            print("Private test receipt:", args.receipt, flush=True)
            prepared = prepare(call, lambda v: write_receipt(args.receipt, v))
            print("Both exact bindings are ready for", prepared["slug"])
        else:
            receipt = json.loads(args.receipt.read_text())
            if args.action == "deploy":
                deploy(call, receipt, token)
            else:
                cleanup(call, receipt, authorized=args.yes)
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as error:
        # Don't expose URL parameters, environment or subprocess arguments.
        message = str(error) if type(error) is RuntimeError else type(error).__name__
        parser.exit(1, f"{message}\nCheck the test receipt before retrying or cleaning up: {args.receipt}\n")

if __name__ == "__main__":
    main()
