**`ModuleNotFoundError: No module named 'x'` means that the Python running your code
can't find `x` in any folder it searches.** Most often the package isn't installed for
that Python, even if another Python on the same machine has it. Install it with the
same Python that runs the code:

```sh
python -m pip install x
```

If pip says that the package is already there, or `x` is a file you wrote, find your
case here.

| What you see                                       | Go to                                                                                  |
| -------------------------------------------------- | -------------------------------------------------------------------------------------- |
| You never installed it                             | [Install the package](#1-the-package-isnt-installed)                                   |
| pip says it is installed, and the error stays      | [pip used another Python](#2-its-installed-but-python-still-cant-find-it)              |
| `pip install cv2` or `pip install yaml` fails      | [The pip name is different](#3-the-pip-name-is-different)                              |
| The name is `tkinter`, `distutils`, `imp` or `cgi` | [Missing from Python itself](#4-tkinter-distutils-and-other-built-in-modules)          |
| It is your own file or folder                      | [Your own module](#5-your-own-file-or-folder-isnt-found)                               |
| The message ends with "is not a package"           | [A file hides the library](#6-a-file-of-yours-hides-the-library)                       |
| It fails only in Jupyter, VS Code, pytest or cron  | [Another program starts Python](#7-it-fails-only-in-jupyter-vs-code-pytest-or-cron)    |
| It fails only in Docker, CI or on the server       | [Works on your machine only](#8-it-works-locally-but-fails-in-docker-or-on-the-server) |

## Find the cause with three commands

Run these with the same `python` command that fails:

```sh
python -c "import sys; print(sys.executable); print(*sys.path, sep='\n')"
python -c "import importlib.util as u; print(u.find_spec('requests'))"
python -m pip show requests
```

- The first one prints which Python runs, and then every folder it searches, in order.
- The second one prints where `requests` would be loaded from. `None` means this Python
  can't find it.
- The third one prints the `Location` where pip put the package. If that folder isn't in
  the first list, the package belongs to another Python.

## How to fix each cause

### 1. The package isn't installed

Use a virtual environment for each project, and install into it:

```sh
python3 -m venv .venv
. .venv/bin/activate            # Windows: .venv\Scripts\activate
python -m pip install requests  # Windows without venv: py -m pip install requests
```

If you skip the environment, pip on Homebrew or a recent Debian or Ubuntu stops with
`error: externally-managed-environment`. The two lines above are the fix for that too.

Check the spelling and the case. `import Json` fails and `import json` works. Python 3.15
helps here: it answers `No module named 'Json'. Did you mean: 'json'?`

### 2. It's installed, but Python still can't find it

`pip` and `python` can belong to two different installations. On the Mac where we tested
this guide, `python` was 3.14 and `pip3` installed for 3.15, so every `pip3 install` went
to the wrong place. Compare them:

```sh
python --version
pip3 --version        # ends with the Python it installs for
```

Always write `python -m pip install`, not `pip install`. Then the package goes to the
Python that you just named.

Three more ways to end up in the wrong Python:

- **The virtual environment isn't active** in this terminal window. Activate it again.
- **You used `sudo`.** `sudo python app.py` runs the system Python, not the one in `.venv`.
- **You upgraded Python.** Packages belong to one minor version. After a move from 3.13 to
  3.14, make a new environment and install again.

### 3. The pip name is different

The name you import is not always the name you install. We ran `pip download` with the
import name of 12 common packages on December 24, 2026:

| You import   | You install       | What `pip` does with the import name       |
| ------------ | ----------------- | ------------------------------------------ |
| `cv2`        | `opencv-python`   | Error: no matching distribution            |
| `yaml`       | `PyYAML`          | Error: no matching distribution            |
| `PIL`        | `Pillow`          | Error: no matching distribution            |
| `dateutil`   | `python-dateutil` | Error: no matching distribution            |
| `magic`      | `python-magic`    | Error: no matching distribution            |
| `sklearn`    | `scikit-learn`    | Error while building                       |
| `bs4`        | `beautifulsoup4`  | Works: it pulls in the real package        |
| `dotenv`     | `python-dotenv`   | Works: it pulls in the real package        |
| **`jwt`**    | `PyJWT`           | **Installs a different library, no error** |
| **`serial`** | `pyserial`        | **Installs a different library, no error** |
| **`attr`**   | `attrs`           | **Installs a different library, no error** |
| **`Crypto`** | `pycryptodome`    | **Installs a different library, no error** |

The last four are the ones that cost time. The install looks fine, and then the import
works but a function is missing. If you have one of them, remove it first:

```sh
python -m pip uninstall jwt
python -m pip install PyJWT
```

### 4. tkinter, distutils and other built-in modules

These come with Python, so pip can't install them under the same name.

- **`tkinter` or `_tkinter`:** your Python was packaged without the Tk window library.
  On Debian and Ubuntu run `sudo apt install python3-tk`. With Homebrew run
  `brew install python-tk@3.14`, with your own version number.
- **`distutils`:** removed in Python 3.12. `python -m pip install setuptools` brings it back
  for old code.
- **`imp`, `asyncore`, `asynchat`, `smtpd`:** removed in 3.12. For `imp`, use `importlib`.
- **`cgi`, `pipes`, `telnetlib`, `imghdr`, `crypt`, `audioop` and 13 more:** removed in 3.13.
- **`_ctypes`, `_sqlite3`, `_bz2`:** Python was compiled without a system library, which is
  common with pyenv. Install the library's development package and build Python again.

If the import that fails is inside a package you installed, that package is too old for
your Python. Update it first: `python -m pip install --upgrade PACKAGE`.

### 5. Your own file or folder isn't found

Python searches the folder of the script you start, not the folder you are in. Take this
project:

```text
shop/
├── app/
│   ├── __init__.py
│   ├── main.py      # from app import db
│   └── db.py
└── tests/
```

From `shop/`, the first command fails and the second one works:

```sh
python app/main.py     # ModuleNotFoundError: No module named 'app'
python -m app.main     # works
```

With `-m`, Python searches the folder you are in, so it finds `app`. The same change fixes
`ImportError: attempted relative import with no known parent package`.

- **Case matters.** A folder named `Utils` doesn't match `import utils`, on macOS too.
- **A hyphen can't be imported.** `import my-module` is a syntax error. Rename the file to
  `my_module.py`.
- **Code in `src/`?** Install your project into the environment once with
  `python -m pip install -e .`
- **Django or a web server:** start it from the folder that holds the package.
  `gunicorn mysite.wsgi` needs a `mysite/` folder where you run it, and `gunicorn main:app`
  needs a `main.py`.

### 6. A file of yours hides the library

If you name a file `yaml.py`, `import yaml` loads your file and not the library:

```text
ModuleNotFoundError: No module named 'yaml.constructor'; 'yaml' is not a package
```

"Is not a package" is the sign. Rename your file. `print(yaml.__file__)` shows which file
Python loaded.

### 7. It fails only in Jupyter, VS Code, pytest or cron

The program starts a different Python than your terminal does.

- **Jupyter:** run `%pip install requests` in a cell. It installs into the Python of that
  notebook.
- **VS Code:** open the Command Palette, run **Python: Select Interpreter** and choose the
  one in `.venv`.
- **pytest:** with tests in `tests/` and your package next to it, `pytest` failed in our
  test and `python -m pytest` passed. For a `src/` folder, add `pythonpath = ["src"]` under
  `[tool.pytest.ini_options]` in `pyproject.toml`.
- **cron and systemd:** they don't activate anything. Use the full path:
  `/srv/shop/.venv/bin/python /srv/shop/job.py`.

### 8. It works locally, but fails in Docker or on the server

The package is on your machine, and nothing told the server to install it. Test the
dependency file the way a server uses it, in an empty environment:

```sh
python -m venv /tmp/clean
/tmp/clean/bin/python -m pip install -r requirements.txt
/tmp/clean/bin/python -c "import app"
```

If a line is missing, the last command fails with the same error as the server. Add the
package to `requirements.txt` or `pyproject.toml`, and commit the lockfile.

#### Four broken deploys, and where the error showed up

The message isn't always where you look first. On December 28, 2026 we deployed a small
Flask app with gunicorn to Gregale, our hosting service, and broke it in four ways:

| What we broke                                         | Build     | Start                                             | Where the reason was                                     |
| ----------------------------------------------------- | --------- | ------------------------------------------------- | -------------------------------------------------------- |
| `requests` imported, missing from `requirements.txt`  | Succeeded | `ModuleNotFoundError: No module named 'requests'` | The app's log, **not** the build log                     |
| `yaml` in `requirements.txt` instead of `PyYAML`      | Failed    | Never started                                     | The build log: `No matching distribution found for yaml` |
| Start command `gunicorn app:app`, code in `server.py` | Succeeded | gunicorn couldn't import `app`                    | The app's log                                            |
| `requests` removed while a good version was live      | Succeeded | Same as the first                                 | The app's log                                            |

- **A green build proves nothing about imports.** pip installs what the file lists. It
  never runs your code, so a missing line shows up only when the app starts.
- **Read the log from the bottom.** gunicorn prints about 30 lines of its own code, then
  your import, then `Worker failed to boot`. The line that matters is
  `File "/app/app.py", line 2, in <module>`, just above the error.
- **The fourth deploy didn't hurt anyone.** The new version never answered, so the
  previous one kept 100% of the traffic. Check that your host works that way. If it stops
  the old version first, one missing line is an outage.

To catch the first and the third mistake before you deploy, import the app with the real
start module in CI. `gunicorn --check-config app:app` loads the app without serving it: in
our check it ended with exit code 1 for both mistakes and 0 for a working app.

#### Modules that are missing on a server on purpose

Server images are smaller than the Python on your machine. We asked a deployed Python
3.13.18 app for seven modules: `sqlite3` and `_ctypes` were there. `tkinter`, `distutils`,
`imp`, `cgi` and `yaml` weren't. For `tkinter` that is normal, because a server has no
screen. If Matplotlib asks for it, set `MPLBACKEND=Agg` so that it draws without a window.

Also look for:

- **The package is in a development group** that the production install skips.
- **Two Python versions in one Dockerfile.** Packages copied from a `python:3.13` build
  stage are not found by a `python:3.14` image. See
  [a multi-stage Python image that works](/articles/python-docker-multi-stage-build).
- **A `.venv` copied from your computer.** It points to a Python that isn't there. Add it
  to `.dockerignore`.

## ModuleNotFoundError or ImportError?

- **`ModuleNotFoundError: No module named 'x'`:** Python didn't find the module.
- **`ImportError: cannot import name 'y' from 'x'`:** Python found `x`, but `y` isn't in it.
  Look for a wrong version, a typo, or two files that import each other.

`ModuleNotFoundError` is a kind of `ImportError`, so `except ImportError` catches both.

## What we tested

On December 24, 2026 we ran the cases above on macOS with Python 3.12.12, 3.13.15, 3.14.4
and 3.15.0. The messages were the same on all four, with two exceptions on 3.15: the "Did
you mean" hint, and `Unsupported platform for standard library module '_tkinter'` for a
missing Tk. The four broken deploys and the list of missing modules come from a live app on
December 28, 2026, with Python 3.13.18. We did not test Windows, or the Tk packages of
Debian and Ubuntu.

## If your app runs on Gregale

This part is about our own hosting service.

- **Packages come from your dependency file.** Gregale installs from `requirements.txt` or
  `pyproject.toml` (`Pipfile` and `setup.py` work too). The lockfile picks the tool:
  `uv.lock`, `poetry.lock`, `Pipfile.lock`, otherwise pip.
- **Your virtual environment isn't uploaded,** so a package that is only there will be
  missing.
- **Name the start module.** A `Procfile` line such as
  `web: gunicorn app:app --bind 0.0.0.0:$PORT` says which one starts. Without it, a Flask
  app can start with `gunicorn main:app`, which fails if the code is in `app.py`.
  `gregale deploy --dry-run` shows the command first.
- **Read the error in the right log.** `gregale logs my-api --since 30m` shows what the app
  printed, including a version that crashed at its first start. That is where
  `ModuleNotFoundError` was in our tests. `gregale logs my-api --latest-failure` shows the
  build log, which has the pip errors.
- **After a failed deploy,** the last lines name the version that still serves, such as
  `Serving now: v4 (100% traffic)`.

The full setup is in [Deploy a Flask app](/docs/deploy-flask) and
[Deploy a FastAPI app](/docs/deploy-fastapi).

Related: [exit code 137 (OOMKilled)](/articles/exit-code-137-oomkilled) and
[500 Internal Server Error](/articles/500-internal-server-error).

Sources, checked on December 24, 2026: Python's
[`ModuleNotFoundError`](https://docs.python.org/3/library/exceptions.html#ModuleNotFoundError),
[how `sys.path` is built](https://docs.python.org/3/library/sys_path_init.html),
[modules removed in 3.12](https://docs.python.org/3/whatsnew/3.12.html) and
[in 3.13](https://docs.python.org/3/whatsnew/3.13.html),
[pytest's import paths](https://docs.pytest.org/en/stable/explanation/pythonpath.html),
[IPython's `%pip`](https://ipython.readthedocs.io/en/stable/interactive/magics.html),
[VS Code's Python environments](https://code.visualstudio.com/docs/python/environments) and
[pyenv's common build problems](https://github.com/pyenv/pyenv/wiki/Common-build-problems).
