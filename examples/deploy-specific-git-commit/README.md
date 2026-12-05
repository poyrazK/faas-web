# Deploy a specific Git commit fixture

Run `bash init.sh example-repo` from this directory. This creates a new local
Git repo with two commits. `main` returns `{"version":"main"}`; `main^` returns
`{"version":"older"}`. Neither commit is pushed anywhere.

Use a disposable Gregale app. The first deploy ships `main`; the second
checks out `main^` by full SHA and stages it with `--source=head --no-traffic`.
Verify the exact candidate at `/version` and check the traffic table. Follow
the guide for the guarded promotion. Remove the disposable app after the
exercise.
