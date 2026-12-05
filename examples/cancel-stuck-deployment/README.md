# Cancel a build while the current revision keeps serving

Follow the [step-by-step guide](https://gregale.dev/articles/cancel-stuck-deployment)
from this directory. Use one disposable internal Gregale app in a test
workspace. The guide pins the CLI and creation helper to the same API and
credential. Run `bash create-app.sh "$APP"` first; it refuses to reuse a slug.

Deploy `baseline/` first and use its exact deployment ID for `BASELINE`.
Wait for it to go live, verify `{"revision":"baseline"}` at `/version`, and
require `bash verify-traffic.sh "$APP" "$BASELINE"` to pass before continuing.

Submit `candidate/` with **both `--no-traffic` and `--no-wait`**. The former
keeps it from taking traffic if the build finishes before cancellation; the
latter gives you its ID without waiting for readiness. The bounded build delay
helps with timing but does not guarantee a cancellation window.

Cancel only the in-flight candidate's exact ID. If it has already gone live
at 0%, leave it there and do not promote it. After a successful cancellation,
check the candidate's terminal state, run the same traffic check again, and
verify that the original revision still returns the baseline marker. Remove
only the disposable app you created.
