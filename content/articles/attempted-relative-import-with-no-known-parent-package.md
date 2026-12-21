**`ImportError: attempted relative import with no known parent package`
means Python ran a file that uses `from .x import y` as a script, so it
didn't know which package the file belongs to.** Relative imports only work
inside a package. Running `python app/main.py` loads `main.py` as the
top-level module `__main__`, with no parent. Run it as a module from the
directory that contains the package instead:

```sh
# from the project root, the directory that contains app/
python -m app.main
```

Python 3.15 on 18 December 2026, with `app/main.py` doing
`from .db import NAME`:

```text
$ python app/main.py
ImportError: attempted relative import with no known parent package
$ python -m app.main
ok db
$ cd app && python -m main
ImportError: attempted relative import with no known parent package
```

The last one fails too: inside `app/`, the module is called `main`, not
`app.main`, so it again has no parent. What matters is the name Python gives
the module, and that comes from how you start it and where you start it.

| How you start it                              | Module name | Relative imports |
| --------------------------------------------- | ----------- | ---------------- |
| `python app/main.py`                          | `__main__`  | Fail             |
| `python -m app.main` from the project root    | `app.main`  | Work             |
| `uvicorn app.main:app` from the project root  | `app.main`  | Work             |
| `uvicorn main:app` from inside `app/`         | `main`      | Fail             |
| `gunicorn app.main:app` from the project root | `app.main`  | Work             |

## Fix it for each way you run the code

### Web servers: name the module by its full path

Uvicorn, Gunicorn and most other servers import the module you name, so name
it the way the package is laid out, from the directory that contains the
package:

```sh
uvicorn app.main:app --host 0.0.0.0 --port 8000
gunicorn app.main:app -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000
```

If the server must start inside the package directory, Uvicorn's `--app-dir`
adds a directory to the import path. Gunicorn's `--chdir` changes directory
before loading the app.

### Scripts inside a package: use `-m`

A script such as `app/tasks/cleanup.py` that imports `from ..db import
session` runs as `python -m app.tasks.cleanup` from the project root. Or move
it out of the package and use absolute imports.

### Choose absolute imports instead

`from app.db import NAME` works however the file is started, as long as the
directory that contains `app/` is on the import path. Starting from the
project root puts it there. Installing the project into the environment with
`pip install -e .` puts it there from anywhere.

### Tests

pytest imports test files with their package path when the test directories
contain `__init__.py` files, or when the project is installed. If the
error appears only under pytest, add `__init__.py` to the test directories or
set `pythonpath = ["."]` in the `[tool.pytest.ini_options]` table.

## The related error: beyond top-level package

`ImportError: attempted relative import beyond top-level package` means the
module has a package, but `..` climbs above it. `python -m app.up` with
`from ..x import y` in `app/up.py` printed it on 18 December 2026, because
`app` is the top. Start from one directory higher so the outer directory
becomes a package too, or use an absolute import.

`ModuleNotFoundError: No module named 'app'` is the opposite case. The
command names the right module, but it runs from a directory that doesn't
contain `app/`. See [ModuleNotFoundError: No module named](/articles/modulenotfounderror-no-module-named).

## Where each platform runs your start command

Checked 18 December 2026. The error appears after a deploy when the start
command names the module differently from how the code imports it.

| Platform         | Where the command is set                                     | Directory it runs in                                 |
| ---------------- | ------------------------------------------------------------ | ---------------------------------------------------- |
| Heroku           | `web:` line in the `Procfile`                                | The app's root                                       |
| Render           | Start Command setting                                        | The repository root, or the service's Root Directory |
| Railway          | Start command setting or the detected command                | The service's root directory                         |
| Google Cloud Run | The image's `CMD` or `ENTRYPOINT`                            | The image's `WORKDIR`                                |
| Fly.io           | The image's `CMD`, or `[processes]` in `fly.toml`            | The image's `WORKDIR`                                |
| Gregale          | `hosting.start` in `gregale.yaml`, or `web:` in a `Procfile` | The project directory you deploy                     |

## Starting a Python app on Gregale

- **Gregale infers the command from the module that creates the app.** For
  FastAPI it finds the module that calls `FastAPI()` and starts
  `uvicorn main:app --host 0.0.0.0 --port $PORT` with that module's name.
  `gregale deploy --dry-run` prints the detected framework, start command and
  port before anything deploys. If the app lives in a package, check that the
  command names it by its dotted path, such as `app.main:app`.
- **Set the command yourself** when the layout needs it:

  ```yaml
  # gregale.yaml
  hosting:
    start: uvicorn app.main:app --host 0.0.0.0 --port $PORT
    health: /healthz
  ```

  Keep `--host 0.0.0.0` and `--port $PORT`. Start the server directly rather
  than through `uv run` or `poetry run`.

- **Run one-off scripts the same way.** `gregale app exec my-api -- python -m app.tasks.cleanup`
  runs a module in a fresh VM built from the live deployment.

Related: [deploy FastAPI on Gregale](/docs/deploy-fastapi),
[background jobs with FastAPI and Postgres](/articles/fastapi-background-jobs-postgres),
and [Gunicorn workers: how many to run](/articles/gunicorn-workers).

Sources: Python's [import system](https://docs.python.org/3/reference/import.html)
and [`-m` option](https://docs.python.org/3/using/cmdline.html#cmdoption-m),
[Uvicorn settings](https://www.uvicorn.org/settings/),
[Gunicorn settings](https://docs.gunicorn.org/en/stable/settings.html) and the
[pytest import modes](https://docs.pytest.org/en/stable/explanation/pythonpath.html),
checked 18 December 2026. Every message above was reproduced with Python 3.15
the same day.
