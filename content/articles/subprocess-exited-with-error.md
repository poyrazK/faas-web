**`error: subprocess-exited-with-error` means pip had to build a package
from source and the build failed.** pip prints the box, then says the error
"is likely not a problem with pip": the real cause is in the output above
it. Usually there's no prebuilt wheel for your Python version or platform,
and the source build needs a compiler or a system library you don't have.
Find the package that failed, then give pip a wheel or give the build what
it needs.

```text
error: subprocess-exited-with-error

× Getting requirements to build wheel did not run successfully.
│ exit code: 1
╰─> [12 lines of output]
    Error: pg_config executable not found.
```

## Find the package and the real error

Scroll up to the first `Building wheel for PACKAGE` or
`Collecting PACKAGE` before the box, and read the lines inside
`[N lines of output]`. Then check whether a wheel exists for your setup:

```sh
python -VV                                   # your Python version
pip --version
pip install --only-binary=:all: PACKAGE      # fails fast if no wheel fits
```

## Common causes and fixes

| What the output says                                    | Cause                                                                               | Fix                                                                                                 |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `pg_config executable not found` (psycopg2)             | Building psycopg2 needs PostgreSQL's client headers                                 | Use `psycopg[binary]` (psycopg 3) or `psycopg2-binary`, or install `libpq-dev`                      |
| `gcc: command not found`, `error: command 'gcc' failed` | No C compiler                                                                       | Install `build-essential` (Debian/Ubuntu) or `gcc` and `musl-dev` (Alpine), or use a non-slim image |
| `Python.h: No such file or directory`                   | No Python headers                                                                   | Install `python3-dev` matching your Python                                                          |
| `mysql_config not found`, `libxml/xmlversion.h`         | Missing library headers                                                             | Install the `-dev` package (`default-libmysqlclient-dev`, `libxml2-dev`)                            |
| `metadata-generation-failed`, old `numpy`/`pandas` pin  | No wheel of that old version for your newer Python, and its source no longer builds | Upgrade the pin, or use the Python version the pin supports                                         |
| `can't find Rust compiler`                              | The package builds a Rust extension                                                 | Use a version with a wheel for your platform, or install Rust                                       |
| `ModuleNotFoundError: No module named 'setuptools'`     | Old build tooling                                                                   | `pip install --upgrade pip setuptools wheel`                                                        |

On Alpine, many wheels don't apply because Alpine uses musl instead of
glibc, so pip builds from source more often. A `-slim` Debian-based image
usually gets wheels.

## Prevent it

- Pin versions that publish wheels for your Python version.
- Build in the same Python version and operating system you deploy.
- Use the `binary` extras that packages offer, such as `psycopg[binary]`.
- In a Dockerfile, install compilers in a build stage and copy the
  installed packages into the final stage.

## Building on Gregale

Gregale builds each deploy in its own microVM with 2 vCPUs, 2048 MB of
memory and 10 minutes. When pip fails, the deploy fails with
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

Related: [ModuleNotFoundError](/articles/modulenotfounderror-no-module-named)
and [externally-managed-environment](/articles/externally-managed-environment).

Sources: [pip install](https://pip.pypa.io/en/stable/cli/pip_install/) and
[psycopg installation](https://www.psycopg.org/psycopg3/docs/basic/install.html),
checked on 9 December 2026.
