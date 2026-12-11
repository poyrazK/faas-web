**`ModuleNotFoundError: No module named 'x'` means Python searched every
directory on its import path and didn't find `x`.** Usually the package isn't
installed for the interpreter that's running. It went into a different Python
or virtual environment, it's installed under a different name, or it was never
added to the project's dependency file, so a fresh install on a server lacks
it. Less often your own module isn't on the path because of how the program
was started. Check which interpreter runs the code, then install the package
into it or add it to the dependency file.

`ModuleNotFoundError` is a subclass of `ImportError`, added in Python 3.6.

## Common causes

### 1. Installed into a different Python

`pip` and `python` can belong to different installations, and every virtual
environment has its own packages. Install with the interpreter that runs the
code:

```sh
python -m pip install requests
python -c "import sys; print(sys.executable)"
```

In an editor, select the project's virtual environment as the interpreter, or
it runs files with a different Python than your terminal.

### 2. The import name isn't the package name

| You import | You install      |
| ---------- | ---------------- |
| `cv2`      | `opencv-python`  |
| `yaml`     | `PyYAML`         |
| `PIL`      | `Pillow`         |
| `sklearn`  | `scikit-learn`   |
| `bs4`      | `beautifulsoup4` |
| `dotenv`   | `python-dotenv`  |

### 3. Missing from the dependency file

The code works on your machine because the package is installed there, but
`requirements.txt` or `pyproject.toml` doesn't list it, so CI, a Docker build
or a host installs without it. The same happens when it's listed only in a
development group that the production install skips. Add it to the main
dependencies and commit the lockfile.

### 4. The wrong start directory or module name

`python app/main.py` puts `app/` on the path, not the directory you ran it
from, so `from app import db` inside it fails. Run `python -m app.main` from
the project root instead. A server command that names a module that doesn't
exist fails the same way: `gunicorn main:app` gives `No module named 'main'`
when the code is in `app.py`.

### 5. A file that hides the real package

A file in your project named like a library, such as `yaml.py` or
`fastapi.py`, is imported in its place:

```text
ModuleNotFoundError: No module named 'yaml.constructor'; 'yaml' is not a package
```

Rename the file and delete its `__pycache__` directory.

## Find the cause

```python
import sys
print(sys.executable)   # the interpreter that runs
print(sys.path)         # where it looks for modules
```

`python -m pip show PACKAGE` prints the package's `Location`. If that
directory isn't in `sys.path`, the package belongs to another interpreter.

## Running the app on Gregale

- **Dependencies come from your dependency file.** Gregale installs from
  `requirements.txt` or `pyproject.toml` (`Pipfile` and `setup.py` work too),
  and the lockfile picks the tool: `uv.lock`, `poetry.lock`, `Pipfile.lock`,
  otherwise pip. Commit the lockfile so the build installs what you tested.
- **Your local virtual environment isn't uploaded.** Any directory holding
  `pyvenv.cfg` stays on your machine, so a package installed only there is
  missing until the dependency file lists it.
- **Name the start module explicitly.** A `Procfile` line such as
  `web: gunicorn app:app --bind 0.0.0.0:$PORT` settles which module starts.
  Without one, a Flask source build can start `gunicorn main:app`, which fails
  with `No module named 'main'` unless the app is in `main.py`.
  `gregale deploy --dry-run` shows the command Gregale would run.
- **Read the error where it happened:** `gregale logs my-api --latest-failure`
  for a failed deployment, `gregale logs my-api --since 1h` for a running app.

See [Deploy a Flask app](/docs/deploy-flask) and
[Deploy a FastAPI app](/docs/deploy-fastapi) for the full setup.

Related: [exit code 137 (OOMKilled)](/articles/exit-code-137-oomkilled) and
[500 Internal Server Error](/articles/500-internal-server-error).

Sources: Python's [built-in exceptions](https://docs.python.org/3/library/exceptions.html#ModuleNotFoundError)
and [`sys.path`](https://docs.python.org/3/library/sys.html#sys.path)
documentation, checked on 9 December 2026. The `'yaml' is not a package`
message was reproduced with Python the same day.
