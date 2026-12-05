# Replay only the failed tasks in a batch job

This fixture imports exactly one synthetic record per task. The small input
server initially returns HTTP 503 for `bravo`; `alpha` and `charlie` are
available. After the first Job run, set `input-server/mode.txt` to
`available` and redeploy only the input server. Replay the original run by
its ID; the Job image, command and input references stay unchanged.

Follow the guide for deploy and cleanup steps. Use only a disposable Gregale
workspace. The input server is public and contains no credentials or user
data. Never reuse an existing app, Job, or input URL.
