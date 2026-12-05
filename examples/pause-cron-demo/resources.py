"""Own, track, and remove only this drill's exact disposable resources."""
import argparse
from contextlib import contextmanager
import fcntl
import json
import os
from pathlib import Path
import re
import secrets
import signal
import stat
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parent
API = "https://api.gregale.dev"
ID = re.compile(r"[0-9a-f]{32}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\Z")
SLUG = re.compile(r"dot-pause-cron-[0-9a-f]{14}\Z")
SCHEDULE = "* * * * *"
CRON = {"kind": "http", "path": "/reconcile", "schedule": SCHEDULE, "timezone": "UTC"}
POLICY = {"version": 1, "overlap": "allow", "missed_runs": "coalesce_latest"}


class Unsafe(RuntimeError):
    pass


class UnacknowledgedNotFound(Unsafe):
    """A not-found response that cannot establish verified deletion."""


def valid_id(value):
    return isinstance(value, str) and ID.fullmatch(value) is not None


def directory(path, create=False):
    provided = Path(path).expanduser()
    path = provided.parent.resolve(strict=True) / provided.name
    if ROOT == path or ROOT in path.parents:
        raise Unsafe("choose a receipt directory outside the example and upload source")
    if create:
        path.mkdir(mode=0o700)
        sync_dir(path.parent)
    info = path.lstat()
    if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or info.st_mode & 0o077:
        raise Unsafe("receipt directory must be private, owned, and not a symlink")
    return path


def sync_dir(path):
    fd = os.open(path, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


@contextmanager
def lock(path, create=False):
    flags = os.O_NOFOLLOW | os.O_RDWR
    if create:
        flags |= os.O_CREAT | os.O_EXCL
    fd = os.open(path / "lock", flags, 0o600)
    try:
        check_private(fd)
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as error:
            raise Unsafe("the drill is still running; wait before rerunning cleanup") from error
        yield fd
    finally:
        os.close(fd)


def check_private(fd):
    st = os.fstat(fd)
    if not stat.S_ISREG(st.st_mode) or st.st_uid != os.getuid() or st.st_mode & 0o077:
        raise Unsafe("receipt files must be owned private regular files")


def save(path, data):
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=path, delete=False) as file:
        tmp = Path(file.name)
        try:
            json.dump(data, file, separators=(",", ":"))
            file.write("\n")
            file.flush()
            os.fsync(file.fileno())
            os.replace(tmp, path / "receipt.json")
            sync_dir(path)
        finally:
            tmp.unlink(missing_ok=True)


def read(path):
    fd = os.open(path / "receipt.json", os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, encoding="utf-8") as file:
        check_private(file.fileno())
        data = json.loads(file.read(4097))
    if not isinstance(data, dict) or set(data) != {
        "version", "account_id", "slug", "app_id", "cron_id", "phase",
        "app_delete_accepted", "cron_delete_accepted"
    }:
        raise Unsafe("unrecognized receipt")
    if data["version"] != 1 or not valid_id(data["account_id"]) or not isinstance(data["slug"], str) or not SLUG.fullmatch(data["slug"]):
        raise Unsafe("unrecognized receipt identity")
    phase = data["phase"]
    if phase not in ("app_pending", "app_owned", "cron_pending", "cron_owned", "closed"):
        raise Unsafe("unrecognized receipt phase")
    if (phase == "app_pending" and data["app_id"] is not None) or (
        phase != "app_pending" and not valid_id(data["app_id"])
    ):
        raise Unsafe("invalid app ownership evidence")
    if (phase == "cron_owned" and not valid_id(data["cron_id"])) or (
        phase not in ("cron_owned", "closed") and data["cron_id"] is not None
    ) or (phase == "closed" and data["cron_id"] is not None and not valid_id(data["cron_id"])):
        raise Unsafe("invalid cron ownership evidence")
    app_delete, cron_delete = data["app_delete_accepted"], data["cron_delete_accepted"]
    if (type(app_delete) is not bool or type(cron_delete) is not bool
            or (app_delete and phase == "app_pending")
            or (cron_delete and not valid_id(data["cron_id"]))
            or (phase == "closed" and (
                not app_delete or (data["cron_id"] is not None and not cron_delete)
            ))):
        raise Unsafe("unrecognized delete acknowledgement")
    return data


def request(method, route, payload=None):
    token = os.environ.get("GREGALE_TOKEN", "")
    if re.fullmatch(r"[A-Za-z0-9_.-]+", token) is None:
        raise Unsafe("export a scoped GREGALE_TOKEN for a disposable workspace")
    args = ["curl", "-q", "--silent", "--show-error", "--proto", "=https", "--max-time", "15",
            "--max-filesize", "1048576", "--config", "-", "--request", method, "--write-out", "\n%{http_code}"]
    if payload is not None:
        args.extend(["--json", json.dumps(payload, separators=(",", ":"))])
    args.append(API + route)
    try:
        result = subprocess.run(args, input=f'header = "Authorization: Bearer {token}"\n',
                                text=True, capture_output=True, timeout=17)
    except subprocess.TimeoutExpired as error:
        raise Unsafe(f"{method} {route} timed out; outcome may be unknown") from error
    if result.returncode:
        raise Unsafe(f"{method} {route} transport failed; outcome may be unknown")
    body, _, status = result.stdout.rpartition("\n")
    if not re.fullmatch(r"[1-5][0-9]{2}", status):
        raise Unsafe("invalid HTTP status")
    parsed = json.loads(body) if body.strip() else {}
    if not isinstance(parsed, dict):
        raise Unsafe("invalid API response")
    return int(status), parsed


def require_api(call, method, route, expected, payload=None):
    status, data = call(method, route, payload)
    if status != expected:
        raise Unsafe(f"{method} {route} returned HTTP {status}; expected {expected}")
    return data


def account(call, expected=None):
    data = require_api(call, "GET", "/v1/account", 200)
    value = data.get("id")
    if not valid_id(value) or (expected is not None and value != expected):
        raise Unsafe("account identity does not match the receipt")
    return value


def reserve_app(path, account_id, call):
    slug = "dot-pause-cron-" + secrets.token_hex(7)
    row = {"version": 1, "account_id": account_id, "slug": slug, "app_id": None,
           "cron_id": None, "phase": "app_pending", "app_delete_accepted": False,
           "cron_delete_accepted": False}
    save(path, row)  # fsynced before submitting the app create
    print(f"Recorded app create intent for {slug}; receipt: {path}", file=sys.stderr, flush=True)
    app = require_api(call, "POST", "/v1/apps", 201,
                      {"slug": slug, "type": "app", "require_authn": True})
    if (app.get("slug") != slug or not valid_id(app.get("id")) or app.get("type") != "app"
            or app.get("require_authn") is not True):
        raise Unsafe("unrecognized fresh app create acknowledgement")
    row.update(app_id=app["id"], phase="app_owned")
    save(path, row)
    return row


def app_matches(row, app):
    return app.get("slug") == row["slug"] and app.get("id") == row["app_id"] and app.get("type") == "app"


def cron_matches(row, cron, cron_id):
    return (cron.get("id") == cron_id and cron.get("app_id") == row["app_id"]
            and all(cron.get(key) == value for key, value in CRON.items()))


def reserve_cron(path, call):
    row = read(path)
    if row["phase"] != "app_owned" or row["app_delete_accepted"]:
        raise Unsafe("cron creation requires exact app ownership and no existing cron intent")
    account(call, row["account_id"])
    app = require_api(call, "GET", "/v1/apps/" + row["slug"], 200)
    if not app_matches(row, app) or (app.get("public_auth") or {}).get("mode") != "internal_only":
        raise Unsafe("only the verified internal-only disposable app may receive this cron")
    row["phase"] = "cron_pending"
    save(path, row)  # fsynced before submitting the cron create
    payload = dict(CRON, app_id=row["app_id"], enabled=True, schedule_policy=POLICY)
    del payload["kind"]
    cron = require_api(call, "POST", "/v1/crons", 201, payload)
    cron_id = cron.get("id")
    if not valid_id(cron_id) or not cron_matches(row, cron, cron_id) or cron.get("enabled") is not True:
        raise Unsafe("unrecognized fresh cron create acknowledgement")
    row.update(cron_id=cron_id, phase="cron_owned")
    save(path, row)
    return cron_id


def current(call, route, matches, deletion_acknowledged):
    status, data = call("GET", route, None)
    if status == 404 and data.get("code") == "not_found":
        if deletion_acknowledged:
            return None
        raise UnacknowledgedNotFound(
            f"{route} not visible without a saved delete acknowledgement; absence is inconclusive"
        )
    if status != 200:
        raise Unsafe(f"could not verify {route} (HTTP {status})")
    if not matches(data):
        raise Unsafe(f"identity mismatch for {route}; no guessed cleanup")
    return data


def remove(path, row, call, route, matches, field):
    # Recheck exact immutable app identity or exact cron ID before deletion.
    if current(call, route, matches, row[field]) is None:
        return
    if not row[field]:
        status, data = call("DELETE", route, None)
        if status == 404 and data.get("code") == "not_found":
            raise UnacknowledgedNotFound(
                f"{route} not visible during delete; absence is inconclusive"
            )
        if status != 204:
            raise Unsafe(f"deletion of {route} returned HTTP {status}")
        row[field] = True
        save(path, row)
    for attempt in range(3):
        if current(call, route, matches, row[field]) is None:
            return
        if attempt != 2:
            time.sleep(1)
    raise Unsafe(f"deletion of {route} not verified; use the same receipt to retry")


def clean(path, call):
    row = read(path)
    if row["phase"] == "closed":
        return
    if row["phase"] == "app_pending":
        raise Unsafe(f"{row['phase']}: create outcome unconfirmed for {row['slug']}; no inferred deletion")
    account(call, row["account_id"])
    app = "/v1/apps/" + row["slug"]
    check_app = lambda value: app_matches(row, value)
    cron_id = row["cron_id"]
    cron = "/v1/crons/" + cron_id if cron_id else None
    check_cron = lambda value: cron_matches(row, value, cron_id)
    # Validate both identities before any mutation. A mismatch blocks all cleanup.
    current(call, app, check_app, row["app_delete_accepted"])
    cron_uncertain = None
    if row["phase"] == "cron_pending":
        cron_uncertain = "cron create outcome is unconfirmed; no cron ID was inferred"
    if cron:
        try:
            # Cancels planned work and removes only this exact UUID.
            remove(path, row, call, cron, check_cron, "cron_delete_accepted")
        except UnacknowledgedNotFound as error:
            # Do not treat a masked or unacknowledged 404 as a deleted cron.
            # The separately proven app can still be removed.
            cron_uncertain = str(error)
    remove(path, row, call, app, check_app, "app_delete_accepted")
    if cron_uncertain:
        # App deletion suspends its schedules. Keep the original cron phase
        # and delete evidence: suspension is not proof of cron deletion.
        raise Unsafe(
            f"Exact app removal verified; any remaining schedules on it are suspended. "
            f"Cron deletion remains unverified: {cron_uncertain}"
        )
    row["phase"] = "closed"
    save(path, row)
    print("Cleanup verified: exact disposable app and tracked cron are gone.", flush=True)


def held_lock(path, fd):
    # Runner child inherits the descriptor; standalone invocation cannot bypass
    # the coordinating process's private receipt lock.
    check_private(fd)
    ours = os.fstat(fd)
    expected = (path / "lock").lstat()
    if (ours.st_dev, ours.st_ino) != (expected.st_dev, expected.st_ino):
        raise Unsafe("missing demo lock")
    fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)


def run(path, fd):
    interrupted = None
    process = None

    def cancel(signum, _frame):
        nonlocal interrupted
        interrupted = interrupted or signum
        if process is not None and process.poll() is None:
            try:
                os.killpg(process.pid, signal.SIGTERM)
            except ProcessLookupError:
                pass

    signal.signal(signal.SIGINT, cancel)
    signal.signal(signal.SIGTERM, cancel)
    rc = 1
    try:
        account_id = account(request)
        if interrupted:
            return 128 + interrupted
        reserve_app(path, account_id, request)
        if not interrupted:
            process = subprocess.Popen(
                ["bash", str(ROOT / "run-demo.sh"), "--worker", str(path), str(fd)],
                start_new_session=True, pass_fds=(fd,),
            )
            # Handle a signal received just before Popen returned.
            if interrupted:
                cancel(interrupted, None)
            while True:
                try:
                    rc = process.wait(timeout=1)
                    if rc < 0:
                        rc = 128 - rc
                    break
                except subprocess.TimeoutExpired:
                    if interrupted:
                        # Give the isolated CLI/build group a short graceful exit.
                        try:
                            process.wait(timeout=4)
                        except subprocess.TimeoutExpired:
                            try:
                                os.killpg(process.pid, signal.SIGKILL)
                            except ProcessLookupError:
                                pass
                            process.wait(timeout=5)
                        break
    finally:
        if (path / "receipt.json").exists():
            try:
                clean(path, request)
            except (OSError, ValueError, Unsafe) as error:
                print(f"Cleanup unverified: {error}. Preserve {path}.", file=sys.stderr)
                rc = rc or 1
    return (128 + interrupted) if interrupted else rc


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=("run", "cleanup", "_reserve_cron", "_worker_identity"))
    parser.add_argument("directory")
    parser.add_argument("lock_fd", type=int, nargs="?")
    args = parser.parse_args()
    os.umask(0o077)
    if args.action == "run":
        path = directory(args.directory, create=True)
        with lock(path, create=True) as fd:
            return run(path, fd)
    path = directory(args.directory)
    if args.action in ("_reserve_cron", "_worker_identity"):
        if args.lock_fd is None:
            raise Unsafe("missing runner descriptor")
        held_lock(path, args.lock_fd)
        if args.action == "_worker_identity":
            row = read(path)
            if row["phase"] != "app_owned" or row["app_delete_accepted"]:
                raise Unsafe("runner requires a fresh owned app before deployment")
            print(row["slug"], row["app_id"], flush=True)
        else:
            print(reserve_cron(path, request), flush=True)
        return 0
    with lock(path):
        clean(path, request)
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError, Unsafe) as error:
        print(f"Demo stopped: {error}", file=sys.stderr)
        raise SystemExit(1) from error
