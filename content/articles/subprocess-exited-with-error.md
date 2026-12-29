**`error: subprocess-exited-with-error` means pip tried to build a package on
your computer and the build failed.** The real error is a few lines higher,
between `[N lines of output]` and `[end of output]`. Most often you asked for a
package name or an old version that has no ready-made file (a wheel) for your
Python, so pip fell back to building it from source. Try the newest version of
the package first, or a slightly older Python. Only after that install
compilers.

```text
  error: subprocess-exited-with-error

  × Getting requirements to build wheel did not run successfully.
  │ exit code: 1
  ╰─> [15 lines of output]
      The 'sklearn' PyPI package is deprecated, use 'scikit-learn'
      rather than 'sklearn' for pip commands.
      ...
      [end of output]

  note: This error originates from a subprocess, and is likely not a problem with pip.
```

The note at the end is right: reinstalling pip rarely helps.

## Fix it in this order

1. **Read the lines inside the box**, from the bottom up, and look for the
   message in the [table below](#what-the-output-says).
2. **Check the name and the version.** Is it `scikit-learn`, not `sklearn`? Is an
   old version pinned in `requirements.txt`?
3. **Ask pip for ready-made files only.** This tells you in seconds whether one
   exists for your Python and your system, and lists the versions that do:

   ```sh
   pip install --only-binary=:all: PACKAGE
   ```

4. **No ready-made file? Change one thing:** a newer version of the package, a
   `-binary` variant, or an older Python.
5. **Still building from source?** Install the [compiler and
   headers](#install-the-build-tools) for your system.

## What the output says

| Text in the output                                      | Cause                                                                    | Fix                                                                                                    |
| ------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `The 'sklearn' PyPI package is deprecated`              | Wrong name                                                               | `pip install scikit-learn`                                                                             |
| `pg_config executable not found` (psycopg2)             | It needs PostgreSQL's client files to build                              | `psycopg[binary]` (psycopg 3) or `psycopg2-binary`; or install `libpq-dev`                             |
| `Can not find valid pkg-config name` (mysqlclient)      | It needs MySQL's client files, and has ready-made files only for Windows | `sudo apt install python3-dev default-libmysqlclient-dev build-essential pkg-config`; or use `PyMySQL` |
| `No module named 'pkg_resources'`                       | An old package that expects an old setuptools                            | Use a newer version of the package                                                                     |
| `No module named 'distutils'`                           | An old package on Python 3.12 or later, which removed `distutils`        | Use a newer version of the package, or Python 3.11                                                     |
| `metadata-generation-failed`, with an old pin           | No ready-made file of that old version for your newer Python             | Raise the pin, or use the Python the pin was made for                                                  |
| `Microsoft Visual C++ 14.0 or greater is required`      | Windows has no C++ compiler                                              | [Install the Build Tools](#windows), or use a version with a wheel                                     |
| `command 'gcc' failed`, `gcc: command not found`        | No C compiler                                                            | [Install one](#debian-ubuntu-and-wsl)                                                                  |
| `Python.h: No such file or directory`                   | Python's own headers are missing                                         | `sudo apt install python3-dev`, for the same Python version                                            |
| `libxml/xmlversion.h: No such file or directory` (lxml) | A library's headers are missing                                          | `sudo apt install libxml2-dev libxslt1-dev`, or a newer lxml                                           |
| `can't find Rust compiler`                              | Part of the package is written in Rust                                   | A newer version with a wheel, a newer pip, or [Rust](https://rustup.rs)                                |
| `Killed`, or exit code 137                              | The build ran [out of memory](/articles/exit-code-137-oomkilled)         | Build with more memory, or use a wheel                                                                 |

## Four real failures

We ran these on 24 December 2026 with Python 3.13 and pip 26.2 on a Mac:

| Command                       | The line that mattered                                         | What worked                                                     |
| ----------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------- |
| `pip install sklearn`         | `The 'sklearn' PyPI package is deprecated, use 'scikit-learn'` | The right name                                                  |
| `pip install psycopg2==2.9.9` | `pg_config executable not found`                               | `pip install psycopg2-binary`, in a few seconds and no compiler |
| `pip install mysqlclient`     | `Can not find valid pkg-config name`                           | Not tested further; see the table above                         |
| `pip install pandas==1.3.5`   | `ModuleNotFoundError: No module named 'pkg_resources'`         | Version 2.2.3 or later, which have wheels for Python 3.13       |

The last one is the most common pattern: pandas 1.3.5 is from 2021 and knows
nothing about Python 3.13. With `--only-binary=:all:`, pip said so in one line
and listed the versions that do fit.

## Is your Python too new?

Not for the big packages any more. On 24 December 2026 we asked pip whether each
of these has a wheel for 64-bit Linux:

| Package                                                                                                                                     | Python 3.14 | Python 3.15 |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ----------- |
| numpy, pandas, scipy, torch, lxml, pillow, cryptography, grpcio, pydantic-core, tokenizers, opencv-python, psycopg2-binary (newest version) | Yes         | Yes         |
| psycopg2, mysqlclient                                                                                                                       | No          | No          |

So if one of the first group fails on a new Python, an old version is pinned.
psycopg2 and mysqlclient publish wheels for Windows only, so on Linux and a Mac
they always need the build tools. For smaller packages, look at "Download files" on the package's PyPI
page: `cp313` in a file name means Python 3.13, and `none-any` fits every
version.

To use an older Python for one project:

```sh
uv venv --python 3.12          # downloads it if needed
source .venv/bin/activate
uv pip install -r requirements.txt
```

## Install the build tools

### Debian, Ubuntu and WSL

```sh
sudo apt update
sudo apt install build-essential python3-dev pkg-config
```

### Windows

Use a wheel when there is one. Otherwise, install the
[Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/),
tick "Desktop development with C++", restart the terminal and try again. Check
that your Python is the 64-bit one: many packages have no 32-bit wheels.

### macOS

```sh
xcode-select --install
brew install pkg-config        # plus the library the package needs, such as libpq
```

### Alpine and other Docker images

Alpine uses musl instead of glibc, so the usual Linux wheels don't fit, and pip
builds from source more often. Moving to a `-slim` image, which is Debian, often
fixes the error on its own. If you stay on Alpine:

```dockerfile
RUN apk add --no-cache gcc musl-dev python3-dev
```

On `-slim` images there's no compiler either. Install it in a build stage and
copy only the result, as in the
[multi-stage Python build](/articles/python-docker-multi-stage-build).

## What doesn't help

- **`pip install --upgrade pip setuptools wheel`** is the usual advice. It fixes
  the case where a very old pip doesn't recognize newer wheels, and little else.
  pip builds each package in its own fresh environment, so your setuptools isn't
  the one it uses.
- **`sudo pip install`** changes who installs, not what is missing, and can
  damage the system's Python. If pip says
  [externally-managed-environment](/articles/externally-managed-environment),
  make a virtual environment.
- **`--no-build-isolation`** makes pip use your own setuptools. Only try it for an
  old package you can't replace, together with an old setuptools.

## Keep it from coming back

- Lock versions with `uv lock` or `pip freeze`, and use the same Python
  version on your machine, in CI and in production.
- In CI, add `--only-binary=:all:`. A missing wheel then fails in one clear
  line, not after ten minutes of compiling.
- Raise old pins before you move to a new Python, not during the move.

## Building on Gregale

Gregale (we make it) builds each deploy in its own microVM with 2 vCPUs, 2048 MB
of memory and 10 minutes. When pip fails, the deploy fails with
`422 dep_install_failed`, the version already serving keeps serving, and
the build log has pip's full output:

```sh
gregale logs my-api --latest-failure
```

A Python project without a Dockerfile builds from `requirements.txt` or
`pyproject.toml`. When a package needs system libraries, add a Dockerfile
that installs them; Gregale builds it in the same microVM. Python
functions run on a glibc base where manylinux 2.17 wheels load. See
[builds](/docs/build) and [troubleshooting](/docs/troubleshooting).

If the install works but Python can't find the package, see
[ModuleNotFoundError](/articles/modulenotfounderror-no-module-named).

Sources: [pip install](https://pip.pypa.io/en/stable/cli/pip_install/),
[psycopg2 installation](https://www.psycopg.org/docs/install.html),
[psycopg 3 installation](https://www.psycopg.org/psycopg3/docs/basic/install.html)
and [mysqlclient](https://pypi.org/project/mysqlclient/), checked on 24 December 2026.
