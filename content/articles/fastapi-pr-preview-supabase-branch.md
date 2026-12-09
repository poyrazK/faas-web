Give each FastAPI pull-request preview its own Supabase branch to test database changes without sharing production data. Keep Postgres and Auth on Supabase. Run the FastAPI previews on Gregale, and bind the two systems explicitly by PR number.

This example uses **two disposable PRs with one migration and two different fixture rows**. Each preview reads and writes only its matching fixture. If a preview is accidentally pointed at the other branch, the database function rejects the write before updating anything. There is no automatic pairing, production database access or tenant provisioning.

[View the runnable example on GitHub](https://github.com/gregale-dev/supabase-pr-preview-fastapi) or [download the ZIP](/examples/supabase-pr-preview-fastapi.zip).

## 1. Prepare two Supabase branches

Use a disposable Supabase project with no production data. [Supabase Branching](https://supabase.com/docs/guides/deployment/branching) provisions separate credentials per branch; check its [plan and usage requirements](https://supabase.com/docs/guides/platform/manage-your-usage/branching) before enabling it. You can provision branches with the [GitHub integration](https://supabase.com/docs/guides/deployment/branching/github-integration) or create them manually. Use one branch per PR, and wait for the migration to finish. For manual branches without migration automation, run the included migration in each disposable branch's SQL editor, once per branch.

The migration creates a private table and a narrowly scoped RPC. Create a synthetic user in **each branch's Auth**. In each branch's SQL editor, verify you have selected the intended branch, then insert its own row. Replace the number, label and UUID with the actual PR number, test label and that branch's test user ID:

```sql
insert into preview_demo.fixture (pr_number, label, owner_id)
values (17, 'branch-A', '<branch-test-user-uuid>');
```

For the other PR use its number and a different label, such as `branch-B`. Do not commit either marker as a global seed. It identifies the database that actually received the request. Only the branch fixture's owner can use the RPC; the public table API cannot read or edit the row directly.

## 2. Connect the Gregale previews

Use an app and repository you control. Enable [Gregale PR previews](/docs/preview-environments) for the FastAPI app. Each PR must change the workload so Gregale builds a preview; look for the actual preview URL in the GitHub check. Do not share live secrets with pull-request code.

Set `PREVIEW_TARGETS` on the bound app's `pr-preview` scope. Use the project ref and [publishable key](https://supabase.com/docs/guides/getting-started/api-keys) from each **branch**, not the base project. For example, with two PRs numbered 17 and 28:

```json
{
  "17": { "ref": "<branch-A-project-ref>", "publishable_key": "sb_publishable_REPLACE_A" },
  "28": { "ref": "<branch-B-project-ref>", "publishable_key": "sb_publishable_REPLACE_B" }
}
```

Use `gregale env set --app YOUR_APP --env pr-preview --interactive` and paste the JSON as one line. Push a change to the FastAPI workload on each PR to pick up the new mapping. The map contains test project addresses and publishable keys only. Never add a database password, service-role key, Gregale token, or a production entry. Restrict who can trigger preview builds.

FastAPI selects a target from the map using `GREGALE_PREVIEW` and `GREGALE_PR_NUMBER` supplied by Gregale, not a PR number or host from the browser. It forwards the signed-in test user's JWT to the selected Supabase project over HTTPS. It doesn't follow redirects. Supabase checks the user token, and the Postgres function checks the PR marker and user before updating the row. A missing binding fails closed.

## 3. Check the write, not just the URL

Sign in as each branch's test user to obtain a short-lived Supabase session. Call `GET /fixture` with that user's bearer token, then call `POST /fixture` with `{"note":"A only"}` or `{"note":"B only"}`. Keep tokens out of source and logs. If Gregale access controls use the same Authorization header, use a compatible preview access policy for your disposable example before testing; the example expects that header to carry the Supabase session.

The example includes a helper that prompts for a synthetic user password and keeps the session token in memory. Copy the URL from the Gregale PR check and confirm it belongs to the test app before running:

```bash
python hosted_check.py --ref BRANCH_A_REF --preview https://pr-17-test-api.gregale.dev
python hosted_check.py --ref BRANCH_A_REF --preview https://pr-17-test-api.gregale.dev --note "A only"
```

| Test                                                    | Expected result                                                                            |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| PR A with branch A's user; PR B with branch B's user    | Each sees its own label and write count.                                                   |
| PR A temporarily mapped to B, with a valid B user token | The write returns `409 preview_branch_mismatch`. Verify B's note and count did not change. |
| Correct branch but a different signed-in user           | `403`, with no write.                                                                      |
| Missing PR mapping or request to the non-preview app    | `409` without calling Supabase.                                                            |

Test wrong bindings only against your disposable branches. Restore the map, rebuild the changed preview and verify again. Close the test PRs and remove any test branches that were created manually and are no longer needed.

**What was tested:** FastAPI's local test ran the migration in three independent Postgres instances using PGlite, including a stand-in for main. Both intended writes succeeded. Misrouted writes were rejected and the destination rows were unchanged. The HTTP gateway and user session were simulated; hosted provisioning, user authentication and Gregale preview lifecycle were not verified.

## How other platforms compare

| Platform               | Database for each pull request                                                                                                                                                                              |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Supabase Branching** | The GitHub integration creates a preview branch per PR and deletes it when the PR is merged or closed. The schema is built from your migrations, and branches start without data unless you seed them       |
| **Neon with Vercel**   | Optional preview branching creates a copy-on-write Neon branch for each Git branch that gets a Vercel preview deployment; later previews of that Git branch reuse it                                        |
| **Render**             | Preview environments copy the services, datastores and environment groups for each PR. Datastore copies don't include data; you can seed sample data                                                        |
| **Railway**            | PR environments copy the base environment's services, variables and configuration, and are deleted when the PR is merged or closed                                                                          |
| **Heroku**             | Review apps are disposable apps for each PR. Copying a full database isn't supported, so seed the database with a `postdeploy` script                                                                       |
| **Gregale**            | Built-in PR previews can't own a managed Postgres binding. Bind an external branch by PR number, as in this guide, or [run separate review apps on Gregale Postgres branches](/docs/postgres-branch-per-pr) |

Checked against each vendor's public documentation on December 7, 2026:
[Supabase Branching](https://supabase.com/docs/guides/deployment/branching),
[Neon: Vercel integration](https://neon.com/docs/guides/vercel-managed-integration),
[Render preview environments](https://render.com/docs/preview-environments),
[Railway environments](https://docs.railway.com/guides/environments),
[Heroku review apps](https://devcenter.heroku.com/articles/github-integration-review-apps).

For sign-in and row-level data access in a regular backend, see [FastAPI with Supabase Auth and Postgres](/articles/host-python-fastapi-with-supabase).

## Bind a staging project to one preview

When the dashboard exposes **Connect a Supabase staging project** in
an open PR preview's details, you can save a staging ref and its
publishable key to that preview only. A separate disposable Supabase
Cloud project works for the fixture without paid Branching. Gregale
compares the ref with the parent app's readable, canonical
`SUPABASE_URL` before saving. If it cannot identify production, it
refuses the save. It does not deploy, copy data, or create a project.

[Download the two-user staging fixture](/examples/supabase-preview-binding.zip).
This is a separate example from the PR-map sample above. The fixture
reads the preview-local binding and refuses a missing or mismatched PR
number. Follow its README to create two synthetic users, grant
`authenticated` only SELECT on the fixture table, and check that each
user sees only their own row. The verifier distinguishes a wrong
project, missing table access, and a cross-user leak. A green config
save does not prove runtime access: rebuild the preview, then run the
check.

The fixture's SQL and HTTP behavior were exercised with real local
Postgres and a simulated Supabase gateway. A hosted Supabase run is a
separate verification step.
