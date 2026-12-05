"""Inspect and exercise the exact downloadable fixture, without cloud access."""
import contextlib
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import urlopen
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
ZIP = HERE.parents[1] / "public" / "examples" / "replay-failed-batch-tasks.zip"


class StarterTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        with ZipFile(ZIP) as zip_file:
            self.assertEqual(
                sorted(zip_file.namelist()),
                ["README.md", "input-server/Dockerfile", "input-server/mode.txt",
                 "input-server/server.py", "task.py"],
            )
            for name in zip_file.namelist():
                self.assertEqual(zip_file.read(name), (HERE / name).read_bytes())
            zip_file.extractall(self.root)

    def test_input_server_blocks_only_bravo_then_serves_it(self):
        from socket import socket
        for mode in ["blocked", "available"]:
            with socket() as candidate:
                candidate.bind(("127.0.0.1", 0))
                port = candidate.getsockname()[1]
            (self.root / "input-server" / "mode.txt").write_text(mode + "\n")
            p = subprocess.Popen([sys.executable, str(self.root / "input-server" / "server.py")],
                                 env={**os.environ, "PORT": str(port)},
                                 stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            try:
                base = f"http://127.0.0.1:{port}"
                for _ in range(30):
                    try:
                        with urlopen(base + "/ready", timeout=1) as r:
                            self.assertEqual(json.load(r), {"mode": mode})
                        break
                    except OSError:
                        time.sleep(.05)
                else:
                    self.fail("fixture didn't listen")
                for name, value in {"alpha": 11, "bravo": 22, "charlie": 33}.items():
                    if name == "bravo" and mode == "blocked":
                        with self.assertRaises(HTTPError) as err:
                            urlopen(base + "/inputs/" + name, timeout=1)
                        self.assertEqual(err.exception.code, 503)
                    else:
                        with urlopen(base + "/inputs/" + name, timeout=1) as r:
                            self.assertEqual(json.load(r), {"id": name, "amount": value})
                with self.assertRaises(HTTPError) as err:
                    urlopen(base + "/inputs/unknown", timeout=1)
                self.assertEqual(err.exception.code, 404)
            finally:
                p.terminate()
                p.wait(timeout=5)

    def test_task_passes_through_http_and_refuses_nonfixture_host(self):
        import runpy
        with patch.dict(os.environ, {"GREGALE_INPUT_ID": "bravo", "GREGALE_INPUT_REF": "bravo",
                                      "DEMO_SOURCE": "https://example.org"}):
            with self.assertRaisesRegex(ValueError, "disposable source"):
                runpy.run_path(str(self.root / "task.py"), run_name="__main__")
        with patch.dict(os.environ, {"GREGALE_INPUT_ID": "bravo", "GREGALE_INPUT_REF": "bravo",
                                      "DEMO_SOURCE": "https://demo-replay-1234567890abcd.gregale.app"}):
            for status, code in [(503, 1), (200, 0), (302, 1)]:
                with self.subTest(status=status), patch("http.client.HTTPSConnection") as client:
                    response = client.return_value.getresponse.return_value
                    response.status = status
                    response.read.return_value = b'{"id":"bravo","amount":22}'
                    with contextlib.redirect_stdout(io.StringIO()) as output, self.assertRaises(SystemExit) as err:
                        runpy.run_path(str(self.root / "task.py"), run_name="__main__")
                    self.assertEqual(err.exception.code, code)
                    self.assertEqual(json.loads(output.getvalue())["input"], "bravo")
                    client.return_value.request.assert_called_once_with("GET", "/inputs/bravo")


if __name__ == "__main__":
    unittest.main()
