**`Error loading ASGI app` means Uvicorn could not turn the string you gave
it, such as `main:app`, into an application object.** The text after it
says which half failed: `Could not import module "main"` means Python found
no module by that name from where Uvicorn started; `Attribute "app" not
found in module "main"` means the module imported but has no variable called
`app`; `Import string "main" must be in format "<module>:<attribute>"` means
the colon and variable name are missing.

Check the three parts of the import string against your project:

```sh
pwd                          # Uvicorn imports from here
ls main.py app/__init__.py   # does the module path exist from this directory?
grep -n "FastAPI(" -r --include=*.py .   # which file creates the app, and under what name?
```

If the app is created as `app = FastAPI()` in `main.py` in the current
directory, the command is `uvicorn main:app`. In `src/api/main.py`, it's
`uvicorn api.main:app --app-dir src` or `uvicorn src.api.main:app`, depending
on how the code imports its own modules.

## The three messages and what each one means

Uvicorn splits the string at the colon, imports the left half with Python's
`importlib`, then looks up the right half as an attribute. We ran each
mistake against Uvicorn 0.58.0 on Python 3.15 with a one-file app in
`main.py`:

| Command                                                 | Output                                                                                   |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `uvicorn mian:app`                                      | `Error loading ASGI app. Could not import module "mian".`                                |
| `uvicorn main:api`                                      | `Error loading ASGI app. Attribute "api" not found in module "main".`                    |
| `uvicorn main`                                          | `Error loading ASGI app. Import string "main" must be in format "<module>:<attribute>".` |
| `uvicorn api.main:app` (app is in `src/api/`)           | A traceback ending in `ModuleNotFoundError: No module named 'api'`                       |
| `uvicorn broken:app` (module imports a missing package) | A traceback ending in `ModuleNotFoundError: No module named 'not_installed_pkg'`         |

The last two rows matter. Uvicorn prints the short `Could not import module`
message only when the missing module is exactly the one you named. When the
missing name is something else, such as the first part of a dotted path or a
package your code imports, Uvicorn re-raises Python's own error. A
`ModuleNotFoundError` for a dependency is therefore an install problem, not
an import string problem: see
[ModuleNotFoundError: No module named](/articles/modulenotfounderror-no-module-named).

## Seven deploys of one FastAPI app, and what each printed

A deploy adds a second place where the string can go wrong: the host may write the
command for you. On 29 December 2026 we deployed the same small app to Gregale, our
hosting platform, in seven layouts. Only one of them had a start command:

| Project                                                   | Command that ran           | Result                                                             |
| --------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------ |
| `main.py` with `app = FastAPI()`                          | `uvicorn main:app`         | Live                                                               |
| `service/web.py` with `app = FastAPI()`                   | `uvicorn service.web:app`  | Live                                                               |
| `main.py` with `api = FastAPI()`                          | `uvicorn main:app`         | `Attribute "app" not found in module "main".`                      |
| `main.py` with a `create_app()` factory                   | `uvicorn main:app`         | `Attribute "app" not found in module "main".`                      |
| `src/api/main.py`, which has `from api.db import …` in it | `uvicorn src.api.main:app` | `ModuleNotFoundError: No module named 'api'`                       |
| `main.py`, which reads a variable that isn't set          | `uvicorn main:app`         | `KeyError: 'DATABASE_URI'`, and no "Error loading ASGI app" at all |
| `main.py`, with a typo in our own start command           | `uvicorn mian:app`         | `Could not import module "mian".`                                  |

Two things to take from it:

- **The host finds your file more easily than your variable.** It found the app in a
  package without help. A variable that isn't called `app`, a factory or a `src/`
  layout needs a command from you.
- **The last line decides, not the first.** Three of these five failures say "Error
  loading ASGI app". The other two are Python errors from inside the project, and
  changing the import string doesn't fix them.

One line in `gregale.yaml` fixed the three layouts. Each went live in about 41 seconds:

```yaml
hosting:
  start: uvicorn main:api --host 0.0.0.0 --port $PORT
  # factory:     uvicorn main:create_app --factory --host 0.0.0.0 --port $PORT
  # src layout:  uvicorn api.main:app --app-dir src --host 0.0.0.0 --port $PORT
```

Visitors didn't see the five broken releases. We sent two requests a second to the app
all the time, and all 838 got a 200, because the version that worked kept answering.
On a host that stops the old version first, each of these is an outage.

## Common causes

### 1. Uvicorn runs from a different directory

Python resolves `main` against the directories on `sys.path`, and Uvicorn
puts the current working directory first. Run the same command one
directory up or down and the module disappears. This is the usual cause in
Docker images and process managers, where the working directory is not the
project root:

```dockerfile
WORKDIR /srv/app
COPY . .
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

If `main.py` is in `/srv/app/src`, either set `WORKDIR /srv/app/src` or keep
the root and pass `--app-dir src`, which adds that directory to the import
path.

### 2. The app lives in a package under `src/`

With a `src/` layout, `api.main` isn't importable from the project root,
because `src` itself isn't on the path. Two commands work:

```sh
uvicorn api.main:app --app-dir src     # src/ becomes an import root
uvicorn src.api.main:app               # src is imported as a package
```

Pick the one that matches how your code imports itself. If `main.py` says
`from api.db import engine`, use `--app-dir src`; the second form would then
fail inside your module with `No module named 'api'`. Both commands started
the server in our test, with or without an `__init__.py`.

### 3. The variable has a different name

FastAPI apps are often called `api`, `application` or `server`, and the
default in tutorials is `app`. The part after the colon must match the
variable exactly. An app built by a function needs `--factory`:

```python
def create_app() -> FastAPI:
    app = FastAPI()
    ...
    return app
```

```sh
uvicorn main:create_app --factory
```

Without the flag, Uvicorn 0.58 still noticed the factory in our test, called
it and served requests, but printed `ASGI app factory detected. Using it, but
please consider setting the --factory flag explicitly.` Set the flag rather
than rely on that guess.

### 4. The module fails while importing

Any exception raised at import time, such as a missing environment variable
read with `os.environ["DATABASE_URL"]` or a syntax error, stops the load.
Uvicorn shows the original traceback. Read the last line of it, not the
first: the first lines are Uvicorn's own frames.

### 5. A file or folder shadows the module

A package folder `app/` (with an `__init__.py`) next to a file called
`app.py`, or a module named like an installed package (`fastapi.py`,
`uvicorn.py`), makes Python import something other than your file. Rename the file. `python -c "import main;
print(main.__file__)"` from the same directory shows what Python actually
loads.

## How hosting platforms find a FastAPI app

The error usually appears after a deploy because the platform's start
command doesn't match the project. Checked 19 December 2026:

| Platform                | How the app is located                                                                                        | What to change                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Uvicorn                 | The `module:attribute` string you pass; `--app-dir` adds an import root; `--factory` for app factories        | The command                                                                |
| Vercel                  | An `app` defined at the top level of `app.py`, `index.py`, `server.py`, `main.py`, `wsgi.py` or `asgi.py`     | `tool.vercel.entrypoint` in `pyproject.toml`, such as `backend.server:app` |
| Heroku, Render, Railway | The start command or `Procfile` line you write                                                                | That command, including `--host 0.0.0.0` and the platform's port           |
| Gregale                 | Finds the module that creates `FastAPI()` and starts its `app` variable with Uvicorn on `0.0.0.0` and `$PORT` | `hosting.start` in `gregale.yaml`                                          |

## Fix it on Gregale

Gregale [deploys FastAPI from source](/docs/deploy-fastapi): it installs your
dependencies, looks for the module that creates `FastAPI()` and starts it with
Uvicorn. It expects the variable to be called `app`. See what it found before you
deploy:

```sh
gregale deploy --dry-run
```

If your variable has another name, or the app comes from a factory or a `src/` folder,
set the command yourself:

```yaml
# gregale.yaml
hosting:
  start: uvicorn api.main:app --app-dir src --host 0.0.0.0 --port $PORT
  health: /healthz
```

Keep `--host 0.0.0.0` and `--port $PORT`; Uvicorn's default
`127.0.0.1:8000` can't be reached from outside the instance. List `uvicorn`
in your dependencies, and start it directly rather than through `uv run` or
`poetry run`. If the app still doesn't start, the deploy stops and prints the last lines
of your app's output. In our seven deploys the reason was there every time.
`gregale logs my-api --latest-failure` shows the whole traceback.

Related: [ModuleNotFoundError: No module named](/articles/modulenotfounderror-no-module-named),
[attempted relative import with no known parent package](/articles/attempted-relative-import-with-no-known-parent-package),
[Gunicorn workers](/articles/gunicorn-workers) and
[502 Bad Gateway](/articles/502-bad-gateway).

Sources: Uvicorn's [settings reference](https://uvicorn.dev/settings/) and
its [`importer.py`](https://github.com/Kludex/uvicorn/blob/main/uvicorn/importer.py),
Vercel's [FastAPI guide](https://vercel.com/docs/frameworks/backend/fastapi)
and Python's [module search path](https://docs.python.org/3/library/sys_path_init.html),
checked 19 December 2026. The first table is from our own machine, with Uvicorn 0.58.0
on Python 3.15.0. The seven deploys ran on Gregale on 29 December 2026.
