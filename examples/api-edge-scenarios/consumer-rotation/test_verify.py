import contextlib
import io
import json
import unittest
from unittest.mock import patch
import verify

class RotationTest(unittest.TestCase):
    def test_proof_excludes_credentials_and_revokes_old(self):
        state = {"revoked": []}
        def request(url, method="GET", key=None, body=None):
            if url.endswith("/rotation-proof"):
                if key is None: return 401, {"code": "consumer_key_required"}
                if key == "ck_secret_old" and state["revoked"]:
                    return 401, {"code": "consumer_key_inactive"}
                return 200, {"fixture": "consumer-rotation-v1", "records": []}
            if url.endswith("/deployments?limit=20"):
                return 200, {"items": [{"id": "deploy-id", "status": "live", "traffic_percent": 100}]}
            if url.endswith("/consumers") and method == "GET":
                return 200, {"consumers": []}
            if url.endswith("/consumers") and method == "POST":
                self.assertNotIn("trial_days", body)
                return 201, {"id": "customer", "app_id": "app-id", "status": "active"}
            if url.endswith("/consumers/customer"):
                return 200, {"id": "customer", "status": "active"}
            if url.endswith("/keys") and method == "POST":
                self.assertEqual(body["scopes"], ["read"])
                label = body["name"].removeprefix("rotation-")
                return 201, {"id": label, "consumer_id": "customer", "scopes": ["read"],
                             "key": "ck_secret_" + label}
            if method == "DELETE":
                state["revoked"].append(url.rsplit("/", 1)[1])
                return 200, {"id": state["revoked"][-1], "revoked_at": "now"}
            return 200, {"id": "app-id", "consumer_auth_mode": "required", "require_authn": False}

        stdout = io.StringIO()
        with contextlib.redirect_stdout(stdout), patch.object(verify, "request", request), \
             patch.object(verify.sys, "argv", ["verify.py", "dot-consumer-abc1234567", "app-id"]), \
             patch.dict(verify.os.environ, {"GREGALE_TOKEN": "owner-secret"}):
            verify.run()
        self.assertEqual(state["revoked"], ["old"])
        self.assertNotIn("secret", stdout.getvalue())
        self.assertEqual(json.loads(stdout.getvalue())["after_revoke_old_new"], [401, 200])

if __name__ == "__main__":
    unittest.main()
