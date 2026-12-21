**`error: externally-managed-environment` means pip refused to install into
a Python that the operating system manages.** Since PEP 668, distributions
such as Debian 12 and Ubuntu 23.04 and later mark their system Python with
an `EXTERNALLY-MANAGED` file, so `pip install` can't overwrite packages that
`apt` installed. Homebrew's Python does the same. The fix is to install
into a virtual environment, not to turn the check off.

```text
error: externally-managed-environment

× This environment is externally managed
╰─> To install Python packages system-wide, try apt install
    python3-xyz, where xyz is the package you are trying to
    install.
```

## Fix it

**For a project: use a virtual environment.**

```sh
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
```

On Debian and Ubuntu, `python3 -m venv` needs the `python3-venv` package.

**For a command-line tool: use pipx.** `pipx install httpie` puts each tool
in its own environment and adds it to your `PATH`.

**For a package the distribution ships: use the package manager.**
`apt install python3-requests` installs a version that matches the system.

## In a Dockerfile

The error shows up when a Dockerfile starts from `debian` or `ubuntu`,
installs `python3` with `apt`, and then runs `pip install`. Either:

- start from an official `python:3.x-slim` image, whose Python isn't marked
  as managed, so `pip install` works directly; or
- create a virtual environment in the image and put it first on `PATH`:

  ```dockerfile
  RUN python3 -m venv /opt/venv
  ENV PATH="/opt/venv/bin:$PATH"
  RUN pip install -r requirements.txt
  ```

## The escape hatch

`pip install --break-system-packages` (or `PIP_BREAK_SYSTEM_PACKAGES=1`)
skips the check. It's acceptable only in a throwaway container where
nothing else uses the system Python. On a real machine it can break tools
the operating system relies on. Deleting the `EXTERNALLY-MANAGED` file
does the same thing and has the same risk.

## Building on Gregale

A Python project without a Dockerfile builds from `requirements.txt` or
`pyproject.toml` with Gregale's Python profile. If you bring a
Dockerfile, it builds the same way it does on your machine, so the
fixes above apply. A failed install fails the deploy with
`422 dep_install_failed`, and the version already serving keeps serving:

```sh
gregale logs my-api --latest-failure
```

See [builds](/docs/build). Related:
[subprocess-exited-with-error](/articles/subprocess-exited-with-error) and
[ModuleNotFoundError](/articles/modulenotfounderror-no-module-named).

Sources: [PEP 668](https://peps.python.org/pep-0668/) and the
[externally managed environments specification](https://packaging.python.org/en/latest/specifications/externally-managed-environments/),
checked on 9 December 2026.
