"""Offline guard checks. No Gregale account or DNS is contacted."""
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import MagicMock, patch

from identity import base_domain, check_app, check_domain, client, read_receipt, reserve

ID = "fef7d9e9-d20b-4000-beaa-1a74d7a413ec"
BASE = "demo.your-domain.tld"
SLUG = "saas-demo-0123456789abcdef"
RECEIPT = {"version": 1, "slug": SLUG, "app_id": ID, "base": BASE}


class IdentityTests(unittest.TestCase):
    def test_reservation_requires_exact_http_201_and_checks_private_app(self):
        def call(method, path, *, body=None, expected=200, idempotency=None):
            if method == "POST":
                self.assertEqual(expected, 201)
                self.assertTrue(body["require_authn"])
                self.assertIsNotNone(idempotency)
                self.slug = body["slug"]
            else:
                self.assertEqual(path, "/v1/apps/" + self.slug)
            return {"id": ID, "slug": self.slug, "require_authn": True}

        with TemporaryDirectory() as temp:
            path = Path(temp) / "receipt.json"
            receipt = reserve(call, BASE, path)
            self.assertEqual(read_receipt(path), receipt)
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)
            with self.assertRaises(FileExistsError):
                reserve(call, BASE, path)

    def test_http_200_does_not_count_as_reservation(self):
        with patch("identity.build_opener") as opener:
            opened = opener.return_value.open.return_value
            response = MagicMock(status=200)
            opened.__enter__.return_value = response
            with self.assertRaisesRegex(ValueError, "expected HTTP 201, got 200"):
                client("test-credential-not-real")("POST", "/v1/apps", body={"slug": SLUG}, expected=201)
            response.read.assert_not_called()

    def test_wrong_create_slug_cannot_produce_confirmed_receipt(self):
        call = lambda *a, **kw: {"id": ID, "slug": "unrelated-app"}
        with TemporaryDirectory() as temp:
            path = Path(temp) / "receipt.json"
            with self.assertRaises(ValueError):
                reserve(call, BASE, path)
            with self.assertRaises(ValueError):
                read_receipt(path)

    def test_wrong_uuid_blocks_before_domain_lookup(self):
        paths = []
        def call(method, path):
            paths.append(path)
            return {"id": "6a3cf907-a012-45b4-9b15-a7151f689263", "slug": SLUG}

        with self.assertRaises(ValueError):
            check_domain(call, RECEIPT)
        self.assertEqual(paths, ["/v1/apps/" + SLUG])

    def test_wrong_binding_is_refused_and_compact_uuid_is_supported(self):
        domain = {"domain": "*." + BASE, "app_id": ID.replace("-", "")}
        def call(method, path):
            return domain if path.startswith("/v1/domains/") else {"id": ID, "slug": SLUG}
        self.assertEqual(check_domain(call, RECEIPT), domain)
        domain["domain"] = "*.unrelated.tld"
        with self.assertRaises(ValueError):
            check_domain(call, RECEIPT)

    def test_private_preflight_rejects_public_app(self):
        with self.assertRaises(ValueError):
            check_app(lambda *a: {"id": ID, "slug": SLUG, "require_authn": False}, RECEIPT, private=True)

    def test_reject_example_suffix_and_shell_metacharacters(self):
        for name in ["demo.example.com", "*.demo.zone.com", "demo.zone.test", "demo.zone;bad.com"]:
            with self.assertRaises(ValueError):
                base_domain(name)


if __name__ == "__main__":
    unittest.main()
