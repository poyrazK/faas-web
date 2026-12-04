import importlib.util
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

spec = importlib.util.spec_from_file_location("cors_verifier", Path(__file__).with_name("verify-hosted.py"))
verifier = importlib.util.module_from_spec(spec)
spec.loader.exec_module(verifier)
A = "dot-cors-a-0123456789ab"
B = "dot-cors-b-0123456789ab"
A_ID = "12345678-1234-4234-8234-123456789abc"
B_ID = "12345678-1234-4234-8234-123456789abd"


class FixtureGuardTest(unittest.TestCase):
    def test_accept_two_exact_creation_receipts(self):
        self.assertEqual(verifier.fixture_apps([A, A_ID, B, B_ID]), {A: A_ID, B: B_ID})

    def test_refuse_missing_or_reused_id(self):
        for args in ([A, B], [A, A_ID, B, A_ID], [A, A_ID, A, B_ID]):
            with self.assertRaises(ValueError):
                verifier.fixture_apps(args)

    def test_wrong_app_id_stops_before_a_rule_lookup(self):
        read = Mock(return_value={"slug": A, "id": B_ID})
        with self.assertRaisesRegex(RuntimeError, "identity"):
            verifier.verify_app(A, A_ID, read=read)
        read.assert_called_once_with("/v1/apps/" + A)

    def test_reject_covering_cors_and_unknown_shape(self):
        for rules in ({"unexpected": []}, [{"kind": "cors", "enabled": True, "match_host": "*"}]):
            read = Mock(side_effect=[{"slug": A, "id": A_ID}, rules])
            with self.assertRaisesRegex(RuntimeError, "covering-rule|overlapping CORS"):
                verifier.verify_app(A, A_ID, read=read)
            self.assertTrue(read.call_args.args[0].endswith("?covering=true"))

    def test_non_cors_and_disabled_cors_do_not_overlap(self):
        read = Mock(side_effect=[{"slug": A, "id": A_ID}, [{"kind": "cache", "enabled": True}, {"kind": "cors", "enabled": False}]])
        verifier.verify_app(A, A_ID, read=read)

    def test_disjoint_exact_sibling_rule_does_not_overlap(self):
        read = Mock(side_effect=[{"slug": A, "id": A_ID}, [
            {"kind": "cors", "enabled": True, "match_host": B + ".gregale.dev"},
        ]])
        verifier.verify_app(A, A_ID, read=read)
        read = Mock(side_effect=[{"slug": A, "id": A_ID}, [
            {"kind": "cors", "enabled": True, "match_host": A.upper() + ".gregale.dev"},
        ]])
        with self.assertRaisesRegex(RuntimeError, "overlapping CORS"):
            verifier.verify_app(A, A_ID, read=read)

    def test_both_ids_are_checked_before_preset_creation(self):
        with patch.object(verifier, "verify_app", side_effect=[None, RuntimeError("app ID mismatch")]), \
             patch.object(verifier, "assert_fixture"), patch.object(verifier, "deployments"), \
             patch.object(verifier, "control") as control:
            with self.assertRaisesRegex(RuntimeError, "app ID mismatch"):
                verifier.run({A: A_ID, B: B_ID})
            control.assert_not_called()


if __name__ == "__main__":
    unittest.main()
