"""Check the exact downloadable API with no hosted credentials."""

import json
import os
from pathlib import Path
from socket import socket
import subprocess
import sys
import tempfile
import time
import unittest
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent
ZIP = ROOT.parents[1] / "public" / "examples" / "change-live-cpu-limit.zip"


class StarterTest(unittest.TestCase):
    def test_exact_archive_and_runtime_marker(self):
        with tempfile.TemporaryDirectory() as tmp, ZipFile(ZIP) as z:
            dest = Path(tmp)
            self.assertEqual(sorted(z.namelist()), ["Dockerfile", "README.md", "server.py"])
            for name in z.namelist():
                self.assertEqual(z.read(name), (ROOT / name).read_bytes())
            z.extractall(dest)
            with socket() as listener:
                listener.bind(("127.0.0.1", 0))
                port = listener.getsockname()[1]
            # Keep the archive bytes intact; change only the listener address in this local test.
            script = (dest / "server.py").read_text()
            child = subprocess.Popen([sys.executable, "-c",
                                      script.replace('("0.0.0.0", 8080)', f'("127.0.0.1", {port})')],
                                     env={**os.environ, "MEASURE_TOKEN": "synthetic-test-token"},
                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            try:
                base = f"http://127.0.0.1:{port}"
                for _ in range(30):
                    try:
                        with urlopen(base + "/ready", timeout=1) as r:
                            marker = json.load(r)["process_marker"]
                        break
                    except OSError:
                        time.sleep(.05)
                else:
                    self.fail("fixture did not start")
                with self.assertRaises(HTTPError) as error:
                    urlopen(base + "/measure", timeout=1)
                self.assertEqual(error.exception.code, 401)
                req = Request(base + "/measure", headers={"Authorization": "Bearer synthetic-test-token"})
                with urlopen(req, timeout=6) as r:
                    result = json.load(r)
                self.assertEqual(result["process_marker"], marker)
                self.assertGreaterEqual(result["cpu_seconds"], .245)
                self.assertLess(result["wall_seconds"], 4.1)
            finally:
                child.terminate()
                child.wait(timeout=5)


if __name__ == "__main__":
    unittest.main()
