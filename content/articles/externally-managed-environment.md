**`error: externally-managed-environment` means pip refused to install into a
Python that your operating system or Homebrew looks after.** Nothing is broken.
The fix is to give your project its own environment and install there:

```sh
python3 -m venv .venv
source .venv/bin/activate
pip install requests
```

On our Mac those three steps took 6 seconds. For a command-line tool, use
`pipx install TOOL` instead. Don't turn the check off on a machine you care
about: it exists because pip can overwrite files that system tools need.

## Pick the right fix

| What you want to install              | Use                                                                  | Example                              |
| ------------------------------------- | -------------------------------------------------------------------- | ------------------------------------ |
| Libraries for a project or a script   | [A virtual environment](#for-a-project-a-virtual-environment)        | `python3 -m venv .venv`              |
| A command-line tool written in Python | [pipx, or `uv tool`](#for-a-command-line-tool-pipx-or-uv)            | `pipx install httpie`                |
| A library that a system script needs  | [The system's own package](#for-a-system-script-the-systems-package) | `sudo apt install python3-requests`  |
| Anything, inside a Docker image       | [An official Python image](#in-a-dockerfile)                         | `FROM python:3.14-slim`              |
| A library in a Jupyter notebook       | [A kernel in its own environment](#in-a-jupyter-notebook)            | `python -m ipykernel install --user` |

## The full message

It starts the same everywhere, and the advice inside it depends on who manages
your Python. On Debian and Ubuntu:

```text
error: externally-managed-environment

× This environment is externally managed
╰─> To install Python packages system-wide, try apt install
    python3-xyz, where xyz is the package you are trying to
    install.
```

With Homebrew, it says `try brew install xyz` and suggests `pipx`. uv has the
same check: `uv pip install --system` stops with
`error: The interpreter at … is externally managed`.

## Where you will meet it

| Python                                           | Refuses `pip install`? |
| ------------------------------------------------ | ---------------------- |
| Debian 12 and later, Raspberry Pi OS based on it | Yes                    |
| Ubuntu 23.04 and later, also under WSL           | Yes                    |
| Homebrew's `python@3.x` on a Mac or Linux        | Yes                    |
| Apple's own `/usr/bin/python3`                   | No                     |
| Python from python.org, pyenv, conda or uv       | No                     |
| Official `python:3.x` Docker images              | No                     |
| Any virtual environment                          | No                     |

The check is a file named `EXTERNALLY-MANAGED` next to Python's standard
library. To see whether your Python has it:

```sh
ls "$(python3 -c 'import sysconfig; print(sysconfig.get_path("stdlib"))')/EXTERNALLY-MANAGED"
```

## For a project: a virtual environment

A virtual environment is a folder with its own Python and its own packages.

```sh
cd my-project
python3 -m venv .venv
source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

- **Debian and Ubuntu** need `sudo apt install python3-venv` first. Without it,
  the first command stops with `ensurepip is not available`.
- **In a new terminal, activate it again** with the same `source` line. The
  prompt shows `(.venv)` while it's on.
- **In cron jobs, systemd units and scripts, skip activating** and call the
  environment's Python by its path: `/home/me/my-project/.venv/bin/python
app.py`.
- **Add `.venv/` to `.gitignore`.** The folder can't be moved to another machine;
  `requirements.txt` is what you share.
- **Still the same error with `(.venv)` showing?** You're calling another pip.
  `python -m pip install …` always uses the environment's own. Never put `sudo`
  in front: it leaves the environment and goes back to the system's Python.

### The same with uv

[uv](https://docs.astral.sh/uv/) does the job of pip and venv together and makes
the environment for you:

```sh
uv init --bare
uv add requests
uv run python app.py
```

You never activate anything. pip is still what comes with Python and works
everywhere; uv is faster and also installs Python versions.

## For a command-line tool: pipx or uv

```sh
sudo apt install pipx          # Mac: brew install pipx
pipx ensurepath
pipx install httpie
```

Each tool gets its own environment, and its command is on your `PATH`.
`uv tool install httpie` does the same.

## For a system script: the system's package

```sh
sudo apt install python3-requests
```

The names usually start with `python3-`, and the version is the one your
distribution tested. Use this for scripts that run with `/usr/bin/python3`, not
for projects: you can't choose the version.

## In a Dockerfile

The error shows up when a Dockerfile starts from `debian` or `ubuntu`,
installs `python3` with `apt`, and then runs `pip install`. Either:

- start from an official `python:3.x-slim` image, whose Python isn't marked
  as managed, so `pip install` works directly; or
- create a virtual environment in the image and put it first on `PATH`:

  ```dockerfile
  RUN apt-get update && apt-get install -y python3 python3-venv
  RUN python3 -m venv /opt/venv
  ENV PATH="/opt/venv/bin:$PATH"
  RUN pip install -r requirements.txt
  ```

For smaller images, copy `/opt/venv` from a build stage; see the
[multi-stage Python build](/articles/python-docker-multi-stage-build).

## In a Jupyter notebook

`!pip install` in a notebook uses the Python that Jupyter runs on, so it fails
the same way. Make an environment, register it, and pick it in the notebook's
kernel menu:

```sh
python3 -m venv .venv
source .venv/bin/activate
pip install ipykernel requests
python -m ipykernel install --user --name my-project
```

## Turning the check off

`pip install --break-system-packages PACKAGE` skips it, and so does the
variable `PIP_BREAK_SYSTEM_PACKAGES=1`. Both need pip 23.0.1 or later. Deleting the `EXTERNALLY-MANAGED` file
does the same until the next Python update puts it back.

That's fine in a container that runs one app and nothing else. On a real machine
it can replace a library that `apt`, your desktop or a Homebrew program needs,
and those stop working. `pip install --user` is refused too, for the same
reason: packages in your home folder also change what system tools import.

**Already did it, and something broke?** `pip list --user` shows what went into
your home folder. Remove it with
`python3 -m pip uninstall --break-system-packages PACKAGE`. For a system
package that pip replaced, reinstall it:
`sudo apt install --reinstall python3-PACKAGE`.

## Why this exists

`apt` and pip both used to write to the same folder without knowing about each
other. Upgrading a library with pip could break programs the system installed.
[PEP 668](https://peps.python.org/pep-0668/) lets a distribution leave a marker,
and pip has respected it since version 23.0 (January 2023). Before that, the
same command worked, which is why older tutorials still tell you to run it.

## Building on Gregale

Gregale (we make it) builds a Python project without a Dockerfile from
`requirements.txt` or `pyproject.toml`, so you don't meet this error there. If
you bring a Dockerfile, it builds the same way it does on your machine, and the
fixes above apply. A failed install fails the deploy with
`422 dep_install_failed`, and the version already serving keeps serving:

```sh
gregale logs my-api --latest-failure
```

See [builds](/docs/build). If the install now starts but fails further on, see
[subprocess-exited-with-error](/articles/subprocess-exited-with-error). If it
worked and Python can't find the package, see
[ModuleNotFoundError](/articles/modulenotfounderror-no-module-named).

Sources: [PEP 668](https://peps.python.org/pep-0668/), the
[externally managed environments specification](https://packaging.python.org/en/latest/specifications/externally-managed-environments/)
and uv's guides to [environments](https://docs.astral.sh/uv/pip/environments/) and
[tools](https://docs.astral.sh/uv/guides/tools/), checked on 24 December 2026.
We ran the Mac steps that day with Homebrew's Python 3.15.0 and uv 0.14.0; we
didn't rerun the Debian and Ubuntu ones.
