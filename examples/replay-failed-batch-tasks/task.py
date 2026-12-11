"""Run one attempt against the demo's synthetic input source."""

from http.client import HTTPSConnection
import json
import os
import re
import sys
from urllib.parse import urlsplit


def main():
    key = os.environ["GREGALE_INPUT_ID"]
    ref = os.environ["GREGALE_INPUT_REF"]
    source = urlsplit(os.environ["DEMO_SOURCE"])
    if (
        source.scheme != "https"
        or not re.fullmatch(r"demo-replay-[a-f0-9]{14}\.gregale\.(?:app|dev)", source.netloc)
        or source.path not in {"", "/"}
        or source.query
        or source.fragment
        or key not in {"alpha", "bravo", "charlie"}
        or ref != key
    ):
        raise ValueError("Expected the exact disposable source hostname and synthetic input ID")
    # HTTPSConnection does not follow redirects. A redirect is not an imported input.
    connection = HTTPSConnection(source.netloc, timeout=10)
    try:
        connection.request("GET", f"/inputs/{ref}")
        response = connection.getresponse()
        if response.status != 200:
            print(json.dumps({"input": key, "status": response.status}), flush=True)
            return 1
        row = json.loads(response.read(1024))
    finally:
        connection.close()
    if row.get("id") != key or type(row.get("amount")) is not int:
        raise ValueError("Wrong synthetic record")
    print(json.dumps({"input": key, "amount": row["amount"], "imported": True}), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
