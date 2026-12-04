"""Reserve a new test app and check exact identities before hosted mutations."""
import argparse
import json
import os
from pathlib import Path
import re
import secrets
import sys
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import HTTPRedirectHandler, Request, build_opener
import uuid


API = "https://api.gregale.dev"
SLUG = re.compile(r"saas-demo-[a-f0-9]{16}")
ZONE = re.compile(r"(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.){2,}[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?")


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def resource_id(value):
    if isinstance(value, str) and re.fullmatch(r"[0-9a-f]{32}|[0-9a-f-]{36}", value):
        parsed = uuid.UUID(value)
        if value in (str(parsed), parsed.hex) and parsed.int:
            return str(parsed)
    raise ValueError("Missing or invalid resource UUID.")


def base_domain(value):
    if not isinstance(value, str) or len(value) > 246 or not ZONE.fullmatch(value):
        raise ValueError("Use a lowercase disposable DNS suffix, such as demo.your-domain.tld.")
    if value.endswith((".test", ".invalid", ".localhost", ".example", ".example.com", ".example.org", ".example.net")):
        raise ValueError("Replace the example suffix with one you control.")
    return value


def client(token):
    opener = build_opener(NoRedirect())

    def call(method, path, *, body=None, expected=200, idempotency=None):
        headers = {"Authorization": "Bearer " + token, "Accept": "application/json"}
        if body is not None:
            headers["Content-Type"] = "application/json"
        if idempotency is not None:
            headers["Idempotency-Key"] = idempotency
        req = Request(API + path, method=method, headers=headers,
                      data=json.dumps(body).encode() if body is not None else None)
        try:
            with opener.open(req, timeout=20) as response:
                if response.status != expected:
                    raise ValueError(f"{method} {path}: expected HTTP {expected}, got {response.status}.")
                value = json.loads(response.read(1_048_577))
        except HTTPError as error:
            raise ValueError(f"{method} {path}: expected HTTP {expected}, got {error.code}.") from None
        if not isinstance(value, dict):
            raise ValueError(f"{method} {path}: expected an object.")
        return value

    return call


def reserve(call, base, receipt_path):
    base = base_domain(base)
    slug = "saas-demo-" + secrets.token_hex(8)
    # Exclusive, private receipt; never overwrite the identity of another run.
    fd = os.open(receipt_path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w") as file:
        print(f"Reserving {slug}. If the response is lost, inspect this exact slug; do not guess its UUID.",
              file=sys.stderr, flush=True)
        result = call(
            "POST", "/v1/apps", expected=201, idempotency=uuid.uuid4().hex,
            body={"slug": slug, "type": "app", "visibility": "public", "require_authn": True},
        )
        if result.get("slug") != slug:
            raise ValueError("The create response named a different app.")
        identity = {"version": 1, "slug": slug, "app_id": resource_id(result.get("id")), "base": base}
        json.dump(identity, file)
        file.flush()
        os.fsync(file.fileno())
    check_app(call, identity, private=True)
    return identity


def read_receipt(path):
    obj = json.loads(path.read_text())
    if not isinstance(obj, dict) or obj.get("version") != 1 or not SLUG.fullmatch(str(obj.get("slug"))):
        raise ValueError("Not a confirmed wildcard demo receipt.")
    base_domain(obj.get("base"))
    if obj.get("app_id") != resource_id(obj.get("app_id")):
        raise ValueError("Invalid app UUID in receipt.")
    return obj


def check_app(call, receipt, *, private=False):
    app = call("GET", "/v1/apps/" + receipt["slug"])
    if app.get("slug") != receipt["slug"] or resource_id(app.get("id")) != receipt["app_id"]:
        raise ValueError("App identity changed; stop without mutating anything.")
    if private and app.get("require_authn") is not True:
        raise ValueError("App must still be protected by the Gregale API-key gate.")
    return app


def check_domain(call, receipt):
    check_app(call, receipt)
    wildcard = "*." + receipt["base"]
    domain = call("GET", "/v1/domains/" + quote(wildcard, safe=""))
    if domain.get("domain") != wildcard or resource_id(domain.get("app_id")) != receipt["app_id"]:
        raise ValueError("Wildcard binding does not belong to the confirmed app; stop without mutation.")
    return domain


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    create = commands.add_parser("reserve")
    create.add_argument("base")
    create.add_argument("receipt", type=Path)
    check = commands.add_parser("check-app")
    check.add_argument("receipt", type=Path)
    check.add_argument("--private", action="store_true")
    check.add_argument("--base", help="Refuse if this differs from the reserved suffix.")
    domain = commands.add_parser("check-domain")
    domain.add_argument("receipt", type=Path)
    args = parser.parse_args()
    try:
        token = os.environ.get("GREGALE_TOKEN")
        if not token:
            raise ValueError("Set GREGALE_TOKEN for the disposable workspace.")
        call = client(token)
        if args.action == "reserve":
            receipt = reserve(call, args.base, args.receipt)
        else:
            receipt = read_receipt(args.receipt)
            if args.action == "check-app":
                if args.base is not None and args.base != receipt["base"]:
                    raise ValueError("Requested suffix does not match the receipt.")
                check_app(call, receipt, private=args.private)
            else:
                check_domain(call, receipt)
        print("*." + receipt["base"] if args.action == "check-domain" else receipt["slug"])
    except (OSError, ValueError, URLError) as error:
        print(f"Stopped: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
