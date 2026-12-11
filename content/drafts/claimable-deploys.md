# Deploy before signup, then claim the app on Gregale

> **Draft, not for publication.** Claimable deploys is marked preview in the customer page registry. Keep this copy unregistered until the capability reaches beta, a supported CLI release is available, and a signed-out deployment and claim both pass on Gregale. Only then reconcile with the existing canonical path, `/docs/claimable-deploys`; do not launch a second page for the same query.

**Claimable deploys let you get a disposable demo running before creating a Gregale account.** The CLI gives you an app URL to try and a separate claim link to keep private. The person who will own the app opens the claim link and verifies a new email address. Claiming keeps the existing app; it does not import it into an existing account.

This is for a demo you can afford to lose, not a production migration. Use a small app with synthetic data and no real credentials. If you already have a Gregale account, sign in first and deploy there.

## 1. Deploy a disposable app without signing in

Use a Gregale CLI version that lists `--anonymous` under `gregale deploy --help` and exposes `gregale claim`. In a clean local CLI profile with no saved login or `GREGALE_TOKEN`, open the demo’s project directory and run:

```sh
gregale deploy --anonymous
```

Review the project files before upload. The CLI attaches a short suffix to the app name so the temporary app does not reserve a shared short name. Save the resulting app URL and confirm that an application route responds. Do not rely on the platform health URL alone to prove your own code ran.

The CLI also prints the claim deadline. An app left unclaimed is temporary: the implementation gives it a 72-hour claim window. Use the printed deadline rather than calculating how much time remains yourself. A known coding agent can use the anonymous fallback from a signed-out local CLI; regular CI should use a scoped deployment credential and not depend on that fallback.

## 2. Share the app URL, not the claim link

The two URLs have different jobs:

| URL            | Who should receive it                            |
| -------------- | ------------------------------------------------ |
| **App URL**    | People you want to try the demo, if it is public |
| **Claim link** | Only the person who should own it                |

Do not post the claim link in a repo, issue, screenshot, or public chat. While the anonymous session is still valid, `gregale account claim create` (or `gregale claim`) creates a replacement link and invalidates earlier links and their outstanding email confirmations.

## 3. Claim it with a new Gregale email address

Open the claim link and check the app name and deadline. Enter an address that does not already have a Gregale account, open the verification email, then select **Claim and sign in**. Sign in to the dashboard and check that the same app appears there before relying on it.

The anonymous deploy key stops working after the claim. If a coding agent should keep working on the app, give it separately authorized access rather than reusing the anonymous key.

**Already have an account?** Claiming cannot attach this app to your existing account. Sign in with `gregale login` and deploy the source to that account instead.

## What needs an account?

An unclaimed session is for one small app. It can deploy updates and expose enough status and logs to try the demo. A custom domain, database, cron, multi-app project, billing changes, or long-term operation needs a normal account; plan limits still apply after the claim.

**If the command or hosted flow is unavailable:** Sign in first and follow the [normal deployment quickstart](/docs/quickstart). Do not remove credentials from a working CI pipeline just to try the preview.
