# Gregale

Marketing site and product console for [one-box FaaS](https://github.com/poyrazK/faas)
— functions on Firecracker microVMs that scale to zero. The console talks to the
real `apid` REST API; the marketing site is static.

## Getting started

```bash
npm install
npm run dev          # http://localhost:3000
```

Sign in with a real account on the box — email and password. There is no demo
code any more; the API has no one-time-code flow, and the console follows it.

`npm run dev` proxies `/v1`, `/login`, `/signup`, `/auth`, `/cli-auth`, and `/dashboard/mfa` to
`https://api.gregale.dev` so the browser sees one origin and the session cookie
works. Point it somewhere else with `API_ORIGIN`:

```bash
API_ORIGIN=http://localhost:8081 npm run dev
```

`npm run dev:mock` runs the console without a backend; `MOCK_HAS_PASSWORD=1`
boots with a password already set (`mock-current-password`), `MOCK_MFA=1` boots
MFA-enrolled so set-password demands a step-up (any six digits verify), and
`MOCK_MFA=required` boots with the policy on and nothing enrolled, so it demands
enrolment first. `MOCK_EMPTY=1` boots with GitHub disconnected, and "Connect
GitHub" connects it and returns with `?github=connected`. Deployments created in
the mock go `pending → building → imaging → snapshotting → live` over about ten
seconds; `MOCK_BUILD_FAIL=1` makes new source builds fail at the dependency
install instead.

### Compatibility to first response

The landing page's **Will it run?** form opens `/will-it-run` for a public GitHub
repository. A green preflight offers **Deploy this commit**; the canonical
repository and exact checked SHA travel through signup/sign-in into the app
wizard (or onboarding for a new account). The check is static analysis, not a
promise that the application will run. Amber/red results offer a recheck.

Wizard source fields live in the URL. OAuth and GitHub installation round trips
also use tab-scoped session storage to restore the destination; installation
handoffs expire after one hour. The connected installation must have access to
the selected repository. The first build uses the checked SHA, while the binding
uses the backend's default branch when the ref is a commit.

Once the API reports a live deployment, **Verify your API** lets the user send
an explicit, credential-free GET to a read-only path on the assigned HTTPS
endpoint. Only a readable 2xx response is marked successful. Requests time out
after 20 seconds and previews are bounded to 16 KB. CORS restrictions or redirects
may prevent browser verification; the public URL and a copyable curl command
remain available. No request is sent automatically.

## Scripts

| Command              | What it does                                        |
| -------------------- | --------------------------------------------------- |
| `npm run dev`        | Vite dev server on port 3000                        |
| `npm run build`      | Typecheck, then production build to `dist/`         |
| `npm run preview`    | Serve the built `dist/` locally                     |
| `npm run typecheck`  | `tsc --noEmit` — types only, no build               |
| `npm run api:types`  | Regenerate API types from `api/openapi.yaml`        |
| `npm run api:pull`   | Re-fetch the spec from upstream, then regenerate    |
| `npm run docs:pull`  | Re-fetch the vendored docs from upstream            |
| `npm run og`         | Redraw the generated card over `public/og.png`      |
| `npm run lint`       | ESLint                                              |
| `npm run test`       | Vitest, once                                        |
| `npm run test:watch` | Vitest in watch mode                                |
| `npm run format`     | Prettier, write in place                            |
| `npm run check`      | typecheck + lint + format + tests — run before a PR |

## Feature flags

The console is regularly built ahead of `apid`. A screen whose endpoint ships
next week still has to live on `main` without reaching customers — a long-lived
branch is the worse answer, because it drifts until the work it carries is
silently obsolete.

Flags are **typed build-time Vite configuration**, declared in
`src/lib/feature-flags.ts`. They are public client configuration and must never
carry a secret. Everything fails closed: only the exact strings `1` and `true`
enable a flag, whitespace is not trimmed, and an unset variable is absent from
the build rather than empty. Changing a flag needs a redeploy, because Vite
inlines the value into the compiled client.

| Environment variable             | Default | Effect                                                                                                                                    |
| -------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_FEATURE_EXAMPLE`           | off     | Reference flag. Gates nothing; proves wiring.                                                                                             |
| `VITE_FEATURE_ONBOARDING_V2`     | off     | Sample/repository quickstart with account-scoped resume and API-confirmed live completion.                                                |
| `VITE_FEATURE_ERROR_REPORTING`   | off     | Browser error capture and redaction (`lib/error-reporting.ts`). The transport is a no-op until a destination is chosen.                   |
| `VITE_FEATURE_AGENTS`            | off     | The Agents pages (`/dashboard/agents`) and the organization agent policy. Held back until launch.                                         |
| `VITE_FEATURE_HOSTED_AGENT_RUNS` | off     | Agent activity on workflow runs. With `VITE_FEATURE_AGENTS`, adds the Playground, hosted run history and tool reviews to personal Agents. |

### Try the Agent Playground

Run `npm run dev:playground` and open the local URL printed by Vite. Use **Dev · open dashboard**, then **Agents → Playground** in the personal workspace. Choose `api-gateway` and `repair`. Review the proposed edit, approve it, then inspect **Changes**, **Usage** and **Debug**. Reload the page and send a follow-up. Use **History** to find an earlier conversation, or **New session** to try rejection, cancellation and retry.

The local demo uses in-memory fixtures for the model and sandbox. Restart Vite to reset them. **Hosted runs** and **Approval inbox** use separate sample runs.

Both flags in the table above must be enabled for the Playground in a real console. The backend also needs agent access and production workflows enabled. Deploy a `defineSessionAgent` workflow with `code.agent_session: true` to list it before the first verified session. Use `savePatch: true` for Git diffs and `streamText: true` for incremental assistant text.

For a live preview, deploy the matching agent API with the `state=awaiting_approval` filter first. Keep access limited to enabled accounts. The approval inbox groups hosted tool requests by run. Workflow agent decisions use the app's existing workflow run detail and event permissions. A decision sent to a workflow is a signal. Check the subsequent steps to see what actually ran.

### First-signup onboarding preview

`VITE_FEATURE_ONBOARDING_V2=1` enables the sample/repository quickstart. It is
**off by default**. Existing app/deployment receipts remain readable when the
flag is disabled, and their app pages remain accessible after authentication.

The sample uses the packaged Node.js starter and needs no GitHub installation.
The repository path preserves the selected repository/ref through the existing
Settings installation return. Both paths reuse New app creation and deployment.
Only a fresh, matching API deployment read reporting `live` opens the success
screen. Free customers can open the assigned public URL or copy curl without a
paid console invocation. Opening a URL is not recorded as a verified response.

Dismissal and versioned drafts belong to the confirmed account and workspace.
Saved descriptors include source/name and app/deployment pointers, never code or
credentials. Interrupted submissions become unknown outcomes on reload. The
customer must inspect actual history before explicitly preparing another
submission; the browser never automatically replays a creation or source upload.
Unsubmitted drafts remain local to the device; existing resources can be found
from another device through the authenticated inventory.

Run the focused browser acceptance against a **fresh** mock server:

```bash
VITE_FEATURE_ONBOARDING_V2=1 MOCK_EMPTY=1 npm run dev:mock
BASE_URL=http://localhost:3000 node scripts/onboarding-tour.mjs
```

Playwright is installed separately as for `tour.mjs`. Optional `SHOTS` saves
1440 px and 390 px screenshots; `CHROMIUM_EXECUTABLE_PATH` selects a system
browser and `PLAYWRIGHT_MODULE` an external Playwright installation. Set
`FAILURE_URL` to a second fresh mock server started with the same flag and
`MOCK_BUILD_FAIL=1` to include build-failure and retained-source retry checks.

Coarse funnel events use the existing Vercel Analytics SDK, only in production
builds with the flag enabled. They send source kind and plan, never account IDs,
app names, repository names, endpoints or code. Source/recovery/return queries
are also removed from SDK URLs on onboarding, authentication, compatibility and
New app pages. Live/failed receipts are
locally deduplicated by account/workspace/app/deployment. Confirm custom-event
availability in the hosting account before relying on rollout reporting.

Keep production disabled until a real Free deployment and GitHub installation
smoke pass. The reported Cloudflare challenge on the deployed same-origin auth/API
path also needs an operator fix; frontend session recovery cannot remove that
upstream challenge.

### Adding a flag

One entry in the registry, and read it from there:

```ts
export const featureFlags = {
  consoleQueuesV2:
    import.meta.env.VITE_FEATURE_CONSOLE_QUEUES_V2 === '1' ||
    import.meta.env.VITE_FEATURE_CONSOLE_QUEUES_V2 === 'true',
} as const;
```

```tsx
import { featureFlags } from '@/lib/feature-flags';

if (!featureFlags.consoleQueuesV2) return <QueuesCurrent />;
```

**Never read `import.meta.env.VITE_FEATURE_*` outside the registry** —
`src/lib/feature-flags.test.ts` fails the build and names the offending file.
(`VITE_API_URL` in `lib/api/client.ts` and `import.meta.env.DEV` elsewhere are
different things and stay as they are.)

**Keep the access literal, and do not freeze the registry.** Both a lookup
table (`env[FLAGS[key]]`), shared helper calls and an `Object.freeze` wrapper stop
Rollup folding the comparison, and the difference is not cosmetic: with either one the code behind
a _disabled_ flag is still emitted into the production bundle, where anyone can
read an unreleased feature in devtools. Written longhand it folds to `false` and
the whole branch is eliminated. A test asserts this shape; the registry is
immutable through its type instead.

Select the variant at **one boundary component**, not scattered through a tree.
Anything you change outside that boundary ships to both variants and is not
covered by the env-var rollback.

### Building ahead of the backend

The typed client makes this less free than it looks: `api` is
`createClient<paths>` over `src/lib/api/schema.d.ts`, generated from the
vendored `api/openapi.yaml`. An endpoint `apid` has not shipped is a **compile
error**, not a runtime 404 — and `src/lib/mock-spec-drift.test.ts` refuses to
let `mock/plugin.ts` answer a path the spec does not contain. So the contract
comes first, in this order:

1. The endpoint lands in `api/openapi.yaml` upstream, in `poyrazK/faas`.
2. `npm run api:pull` — types regenerate; the call now compiles.
3. Add the flag, default off.
4. Build the UI behind it. Mock the endpoint in `mock/plugin.ts` and work
   against `npm run dev:mock`; `MOCK_EMPTY=1` and `MOCK_LATENCY` reach the
   states seeded data does not.
5. Merge to `main` with the flag off. Production is unaffected, and the new code
   is not in the production bundle at all.
6. When `apid` serves it for real, enable on Preview, verify, then Production.
7. Remove the flag and the superseded implementation.

If the spec has not landed, the frontend is blocked on the **contract**, not on
the implementation — landing the OpenAPI change upstream is the unblock. Do not
route around it by hand-writing a fetch: the no-fixtures rule in `src/` still
holds, and an invented URL is exactly the drift the typed client exists to
prevent.

### Running with a flag on

Locally, use the gitignored `.env.local`:

```env
VITE_FEATURE_CONSOLE_QUEUES_V2=1
```

Or for one command: `VITE_FEATURE_CONSOLE_QUEUES_V2=1 npm run dev:mock`.

On Vercel, Preview and Production are configured separately — enable on Preview
first, leave Production unset so it stays fail-closed, and flip Production once
it is verified. Roll back by removing the Production value and redeploying.

Verify in the browser, not in the build log. `/dashboard` is excluded from
prerendering, so a green build says nothing about which variant renders — though
the flagged code's presence or absence in `dist/assets/*.js` is a real signal if
you need to confirm the elimination.

## Architecture

```
api/openapi.yaml   Vendored from poyrazK/faas. The source of truth for types.
src/
  routes/          File-based routes. The filename *is* the URL.
  lib/api/         The API client: generated types, fetch wrapper, queries.
  components/
    landing/       Marketing page sections
    dashboard/     Console shell, nav, palette, tables, charts
    dither-kit/    The in-house chart library
    dotcut/        Canvas dithering engine for the landing visuals
    ui/            Shared primitives (button, input, modal, toast, …)
  lib/             Auth, in-memory store, fixtures, small utilities
  index.css        The entire design system — tokens, both polarities
```

### Routing

[TanStack Router](https://tanstack.com/router) in file-based mode. A file in
`src/routes/` becomes a route, and `src/routeTree.gen.ts` is regenerated by the
Vite plugin on every dev run — **never edit it by hand.** Dots are path
separators, so `dashboard.apps.$appSlug.tsx` serves `/dashboard/apps/:appSlug`.

A page's URL names what its label says. When a page is renamed, its file moves
and the old path stays as a two-line route whose `beforeLoad` is
`movedTo(old, new)` (`src/lib/moved-route.ts`), which carries the slug, query
string, and hash across — `/dashboard/workflows/…` → `/dashboard/apps/…`,
`workers` → `instances`, `traces` → `invocations`, `apis` → `routes`,
`databases` → `upstreams`, `deployments` → `releases`. Keep both paths in
`vercel.json` and `public/_redirects`.

Routes are code-split automatically (`autoCodeSplitting`). The router is
configured in `src/main.tsx` to preload a route's chunk on hover or focus, and
every route inherits a shared error boundary and pending state from
`src/components/route-status.tsx` — so a route that throws degrades to a scoped
panel rather than a blank page.

### The API layer

Everything lives in `src/lib/api/`:

- **`schema.d.ts`** — generated from `api/openapi.yaml`. **Never edit it**; run
  `npm run api:types`. It is in both ignore files, like `routeTree.gen.ts`.
- **`client.ts`** — an [openapi-fetch](https://openapi-ts.dev/openapi-fetch/)
  client typed by that schema, so a path or field that does not exist upstream
  is a compile error rather than a 404 in production.
- **`errors.ts`** — every failure becomes an `ApiError` carrying the RFC 7807
  `code`. **Branch on `code`, never on the prose or the bare status.**
- **`queries.ts`** — TanStack Query hooks and the shared cache keys.
- **`adapters.ts`** — projects REST shapes onto the view models the console
  already renders. A migration seam, not a permanent layer.

**Base URL is empty on purpose.** `apid` serves the API from the same origin as
this app, which is what makes the `HttpOnly` session cookie work — the API sends
no CORS headers, so a cross-origin console could not authenticate at all. The
dev proxy reproduces that same-origin shape.

### State

Providers wrap the app in `src/routes/__root.tsx`:

- **`QueryClientProvider`** — 30s `staleTime`; 4xx are never retried, since a
  401 or a 422 is a settled answer.
- **`AuthProvider`** (`lib/auth.tsx`) — the real session. `POST /login` sets an
  `HttpOnly` cookie that JavaScript cannot read, so a non-secret _hint_ in
  `localStorage` lets the synchronous `beforeLoad` guard route without a
  round-trip. The hint grants nothing; the cookie authorises every request, and
  any 401 clears it. See the note at the top of the file.
- **`DataProvider`** (`lib/store.tsx`) — apps, metrics, and deployments over the
  API. `addWorkflow` and `redeploy` are HTTP writes now: they are async and they
  can fail, so callers must await and report.
- **`ToastProvider`** (`components/ui/toast.tsx`) — `useToast().toast({ … })`.

### What is live

**Every console page reads from the API.** No page renders fixture data any
more; `lib/mock-data.ts` survives only for formatters (`formatRelative`,
`formatCompact`) and a couple of shared types.

The top bar's **Needs Attention** button, immediately before **New app**, opens
a notification-style dropdown directly beneath the button from any console
page rather than an inline Overview panel. It has no backdrop or page scroll
lock. Checks mount only while the dropdown is open and share existing app, deployment, and usage
queries. It shows reported app failures, failed deployments created in the last
24 hours (excluding cancellations), and included compute allowance at 80% used
or above. Each list shows up to three items with direct investigation links.
Deployment coverage is limited to the latest 50 records, not complete history.
Unavailable reads stay explicit and never produce an all-clear message.
Investigation links close the dropdown and navigate to the exact app logs,
deployment details, or usage page. Escape and the close control restore focus;
clicking the trigger again or anywhere outside also dismisses it.

Logs are the one exception to the client above: `/v1/apps/{slug}/logs` is an SSE
stream, so it uses `EventSource` in `lib/api/logs.ts` rather than
`openapi-fetch`. There is no single response to cache, so no TanStack Query
either. Live and build streams retry transport failures after 1, 2, 4, 8, and
16 seconds, then offer **Retry log stream**. A successful connection resets
that budget. Pause, server-reported errors, completed streams, and archive
reads do not automatically retry. Recovery preserves the displayed buffer;
the API does not guarantee replay of lines missed during a disconnect.

Log investigation URLs on `/dashboard/logs` and the app's Logs tab restore
`app` (or the app path), `mode`, `level`, `q`, `instance`, and UTC `date`.
Text filters apply on Enter. Explicit edits add browser history; default archive
coordinates replace the current entry. Saved views include archive coordinates.
An unavailable app link does not fall back to another app. Invocation drawers
use `/dashboard/invocations?invocation=<id>`, including IDs outside loaded history;
refresh and browser navigation retain that selection. Invalid filters are ignored,
and unavailable or denied records remain explicit error states.

Environment import is available on Env vars and the app Env tab. File/paste
imports show additions, overwrites, and redacted invalid/duplicate diagnostics
before one confirmation. The current API applies keys individually and reports
partial success; only failed entries remain for a reviewed retry. Quotas count
all scopes; unmentioned keys are preserved. The selected scope is explicit.
Imported values never enter query/mutation caches or persistent browser storage.
There is no export: apid has never served an env-export endpoint, and
`GET /v1/apps/{slug}/env` never returns plaintext, so the console does not offer
one.

**API monetization** (capability `api-monetization`, preview) has two homes.
The app's **Monetize** tab holds **Consumers** — the stable identities of the
customers calling the app, with keys (plaintext shown once through
`OneTimeSecret` and never cached), plan assignment from a UTC minute, durable
usage with a quote that is labelled an estimate, crossed usage alerts, and
usage statements (snapshot a UTC month, confirmed finalize, handoff receipt
read) — and **Consumer plans**, whose limits and alert thresholds are the only
plan fields the API has. Account-level **Customers** (`/dashboard/customers`,
under Monetize) are platform tenants: register idempotently by external
reference, link existing consumers and surfaces, suspend or resume (which
blocks linked credentials and hostnames), set immutable tenant prices, and
read cross-app usage, statements and credential metadata. Every page shows
`CapabilityNotice` and reads nothing while the capability is unavailable.
App rate cards, graduated tiers and recording a billing handoff are API-only:
the console shows them where they appear but does not author them. Hooks live
in `lib/api/monetization.ts`; the dev mock in `mock/monetization.ts`.

### Waiting on the backend

Two features were built against API work that has not reached `poyrazK/faas`
main, and were taken out of the console with the spec refresh rather than kept
calling endpoints that do not exist. Each is one revertable commit away:

- **Deleted-app recovery** (a "Recently deleted" inventory with reviewed
  restore) — needs [poyrazK/faas#4614](https://github.com/poyrazK/faas/pull/4614)
  and [poyrazK/faas#4632](https://github.com/poyrazK/faas/pull/4632). Restore by
  slug, which apid does serve, is kept as `useRestoreApp`.
- **Companions** (declared helper workloads on the app's Configure tab) — needs
  [poyrazK/faas#4733](https://github.com/poyrazK/faas/pull/4733).

The command palette searches account-scoped deployment, domain, API-key,
and invocation metadata while a query is entered. Search results are grouped
by resource type and open detail URLs. Historical results cover loaded pages;
use **Search older deployments/invocations** to extend coverage, or paste a
full ID for a direct lookup. Resource caches exclude key values, invocation
payloads/results, and domain challenge tokens, and are partitioned by account.

Customer pages do not surface the `/v1/admin/*` routes or operator controls.
The dedicated operations console is deployed separately at
`https://operations.gregale.dev`; the CLI device-code flow, OAuth callbacks,
and the Stripe webhook receiver remain non-UI surfaces in this project.

**Automations** is available in Jobs — the section `/dashboard/jobs` opens on
unless `?section=` or a workload, schedule, or trigger selection in the link
names another — and in the app's Automate group. It reads drafts,
publications, execution availability, definition quotas, and the capability's
preview/beta stage from the API. The create dialog starts from a template and
offers **Create and publish** next to **Save as draft**; in an existing
automation, Publish saves unsaved edits first (**Save and publish**). Either
way one confirmation names the writes before any happen, the publish targets
the revision the save returned, and a failed publish after a successful save
says the draft was kept. The editor opens on name, trigger, schedule, and
steps: schedule presets work in any timezone, UTC schedules preview their next
starts live (other zones show the description and defer to Validate), handler
paths suggest the app's observed routes while accepting any path, and
dependencies are a "Runs after" picker over the other steps that keeps names
matching no step. Advanced trigger and step settings, Advanced JSON (which
preserves other workflow fields), and side-effect-free simulation stay
collapsed until needed. Writes use the observed version, and conflicts or
uncertain responses require a fresh read. Manifest takeover is explicit.
**Delete automation** removes a draft, or a dashboard publication, at the
observed revision and returns to the list; a definition the YAML manifest also
declares asks again before ownership returns to the manifest, and a
manifest-owned one is removed from the YAML rather than from the console.
Pausing automatic starts leaves accepted work running. Real manual starts
carry a stable idempotency key for retries with the same input; the run input
defaults to `{}` and stays collapsed. The workspace shows a one-line health
summary and Definition / Run history / Published revisions tabs; health tiles,
paginated runs, and step attempts sit under Run history, and restoring an
immutable revision creates a draft. The run API does not expose its pinned
publication revision, so the UI states that limit.
Mock mode includes these screens; `MOCK_AUTOMATIONS_DISABLED=1` exercises the
runtime-disabled presentation. No mock data ships in the preview build.

**Events** (`/dashboard/events`, under Messaging) reads the account's event
router: waiting consumers with exact counts and their dominant waiting reason,
retained storage against plan limits, and retention health. A consumer opens
its oldest waiting recipients, each with a fresh routing-blocker read. Receipt
lookup takes a source and event ID, or an app producer key, and shows
acceptance, routing, and execution per recipient; recipients still routing get
their blockers in one batch read, and a missing receipt says so. **Preview
routing** posts only to `/v1/events:preview` and publishes nothing; **Publish**
(account event or app producer key) asks for confirmation first and prefills a
stable event ID so a retry deduplicates. Recovery actions the receipt lists
(routing, handler, keyed handler and dead-letter replay) are submitted through
the typed client after a confirmation that says what runs again; an action
whose URL matches no known operation stays a label, and routing and
dead-letter replay follow capabilities `event-replays` and
`dead-letter-queues`.

The **App consumers** tab (`?view=consumers`) picks an app and reads its side:
the subscriptions its `gregale.yaml` declares (read-only, because a deploy
creates, changes and disables them), each subscription's delivery control —
pause, and resume at a drain rate of 0–100 a second, both confirmed — and the
event deliveries it received, filterable by state, each opening its
acknowledgment lease. Acknowledgment writes need the consumer's secret delivery
token, so the console reads the lease and never acts on it. Each part is gated
on its own capability (`event-subscriptions`, `event-delivery-controls`,
`event-acknowledgments`); hooks live in `lib/api/event-consumers.ts` and the
mock in `mock/event-consumers.ts`.

**Integrations** (`/dashboard/integrations`) lists managed outbound
integrations with credential state and today's requests against the daily
budget. A row opens its overview and usage, credential set/rotate/revoke, the daily
limit and request policy, the probe policy, and delete. Credentials are
write-only: a direct PUT (no TanStack mutation, so nothing is cached), cleared
on success, never rendered back. Operator-provisioned integrations are
read-only. The **AI gateway** tab (usage by model for one UTC day, budget
alerts, fallback routes) renders only when capability `ai-gateway` is
available, and otherwise explains why without calling the AI endpoints. Hooks
live in `lib/api/events.ts` and `lib/api/outbound.ts`; the dev mock answers both
from `mock/events.ts`.

App detail navigation has seven tabs — Overview, Delivery, Observe, Connect,
Monetize, Automate, and Configure — and a segmented control for the pages inside the
selected one, which remembers the last page opened in each. Env vars and
secrets share one **Environment** page; `?tab=Secrets` and `?tab=Env vars`
still resolve to it, and every other existing `?tab=` link is unchanged.
App creation and configuration share a memory selector that disables sizes
above the account's reported RAM limit.

**Workspaces** are organizations, chosen in the breadcrumb switcher. With a
shared one selected, New app (including image deploys) creates through
`POST /v1/orgs/{slug}/apps` and names the workspace in review, and Projects adds
an **In this workspace** inventory from `GET /v1/orgs/{slug}/apps`. The full app
list and projects stay the signed-in account's, and app routes stay with each
app's creator, so the inventory links only apps the account created.

### Where the UI and the API disagreed

Several pages showed things the platform does not have. They now show what it
does, rather than being kept honest-looking with invented data:

| Page      | Was                            | Is                                                |
| --------- | ------------------------------ | ------------------------------------------------- |
| Workers   | A pool of long-lived workers   | **Instances** — microVMs that park when idle      |
| Traces    | A span waterfall               | **Invocations** — with replay                     |
| Databases | Managed databases              | **Upstreams** — observed egress, hostnames hashed |
| Storage   | Object-storage buckets         | VM snapshots and image layers                     |
| APIs      | Invented routes                | Routes observed at the gateway                    |
| Metrics   | Line charts from a seeded PRNG | Scalar aggregates per window                      |
| Plans     | Invented dollar prices         | Real quotas; pricing links to the portal          |

**Regions** were removed rather than faked (it is one box). **Projects** came
back once the API had them: the Projects page is the console's way in, listing
each imported repository with its apps and a group of standalone apps that
belong to no project.

**Charts are drawn only from real series.** The early console's charts came
from a seeded PRNG and were removed. `/v1/apps/{slug}/analytics/timeseries`
now returns zero-filled hourly buckets, and Analytics charts those.
`/v1/apps/{slug}/metrics`, `/slo` and `/usage` still return scalar aggregates
over a window — one p50, one error rate — so they are shown as figures:
plotting a curve between two real numbers would invent the shape of an outage.

## Documentation

`/docs` is served from markdown vendored out of `poyrazK/faas` into
`content/docs/`. `src/lib/docs-manifest.ts` is the table of contents: it pins
each page's upstream path, its URL slug, and its summary, and it drives the
sidebar, the index, prev/next, the prerender list, and the sitemap.

```bash
npm run docs:pull      # refresh the vendored copies
```

The **Docs sync** workflow (`.github/workflows/docs-sync.yml`) runs the same
pull every three hours, and on demand from the Actions tab, and keeps one
rolling pull request from `docs/auto-sync` with the result, its build and its
check. It rebuilds that branch from `main` each run, so fixes go to `main`, not
to the branch. Setting the repository variable `DOCS_SYNC_AUTO_MERGE=true` makes
it squash-merge the pull request when build and check pass.

Content is committed rather than fetched at runtime, for the same reason
`api/openapi.yaml` is — the site prerenders, and docs that depend on GitHub
being reachable break during exactly the incident that sends people to read
them. Vendored files are Prettier-ignored so a refresh shows the upstream
change rather than a reformat.

**It is a curated subset, not a mirror.** The upstream repository holds ~200
markdown files and most are not customer documentation: ~40 runbooks naming
alert thresholds and failover steps, ~100 ADRs, plus operator procedures and
engineering planning notes. Publishing the runbooks in particular would hand an
attacker a map. `docs-manifest.ts` explains the rule and `src/lib/docs.test.ts`
enforces it — a `docs/runbooks/…` or `docs/adr/…` source fails the suite.

Adding a page means adding it to the manifest and running `docs:pull`. The
tests will tell you if the two have drifted.

### Theming

There is one brand rendered in two polarities, both defined in `src/index.css`:

- `:root` — the light **paper** surface: marketing, auth, 404.
- `.console` — the dark surface, applied by `DashboardShell` (and by the
  terminal session embedded in the landing hero).

Every component is written in tokens (`bg-card`, `text-muted-foreground`,
`var(--status-good)`), so **no component knows which polarity it is in**. That
is the rule to preserve: if you find yourself writing a literal hex or a
`dark:` variant in a component, the token is missing — add it to both blocks in
`index.css` instead.

The colour ramp, contrast measurements, and chart tokens are documented inline
at the top of `index.css`.

The console is compact and flat (the `Console density` block in `index.css`):
13px reading size, 12px labels, small radii, hairlines instead of shadows.
Labels are sentence case in the sans face; mono is for identifiers and code.

### Motion

Pages, panels, tables and numbers arrive in place. Overview retains its greeting
and subtle background from the main console; its Analytics section is six soft
number cards (requests, error rate, wake p95, memory now, GB-hours, CPU) built
from the materials in `components/dashboard/bento.css`. The foil New app button and profile rim respond
to interaction. Metric cards animate their position when rearranged.
Dialogs, sheets, the mobile drawer, toasts and menus retain their transitions.
All of these respect reduced motion.

Console microinteractions live in `components/dashboard/microinteractions.css`,
loaded by the dashboard route and scoped to `.console`. Tabs and segments share
an interruptible selection indicator; keyboard changes, wrapped-row changes and
reduced-motion selection snap into place. Buttons give a small press response.
Validation and disclosures reveal locally, and deployment stage icons transition
only when their reported state changes. No page-wide content entrance is added.

`SaveButton` takes an explicit `saved` acknowledgement; an ended request is never
enough to show success. Runtime, release and retry settings use it after an accepted save, while
runtime application remains separately verified. Copy uses the existing
clipboard-confirmed icon morph. The Overview search's third-party beam is static
under reduced motion, including when the preference changes while it is open.

With `npm run dev:mock` running, `node scripts/microinteractions-tour.mjs` checks
selection travel, keyboard focus, button press, saved-state width, disclosures,
mobile alignment and live reduced motion. As with the other tours, Playwright
is installed separately. `BASE_URL`, `PLAYWRIGHT_MODULE`,
`CHROMIUM_EXECUTABLE_PATH` and optional `SHOTS` configure the browser run.

`components/dashboard/motion.tsx` exports the one curve (`EASE`, mirrored in
CSS as `--motion-ease` / `ease-console`) and `Swap`, a keyed block for content
that is replaced. Everything honours `prefers-reduced-motion`.

### Analytics customization

Overview has one Analytics board: All apps shows account totals, and selecting
an app shows its real hourly history. Account totals never pretend to have a
series. Resource cards explicitly say whether they describe now or the billing
period. The range picker offers only windows the current source supports.

`AnalyticsGrid` owns metric selection and ordering. Drag a handle, use its arrow
keys, or choose Move earlier/later in the card menu. Add, remove, and Reset layout
persist in browser storage; a deliberately empty layout stays empty. The app
layout keeps the original `gregale.analytics.order` preference. Overview's account
layout is separate. Browser storage failures affect persistence, not editing.

App Metrics uses one URL-backed analytics window for summaries, charts and grouped
requests. Window percentiles come from the API aggregate; hourly percentiles are
never averaged. A route-filtered card explicitly reflects the selected series.

### Component kit

`/dashboard/kit` (dev only, never built for production) shows every console
primitive in its ready, loading, empty, error and unreachable states. Review a
component change there before clicking through pages.

## Deployment

The build output in `dist/` is static. Public routes have prerendered HTML;
registered dashboard, onboarding, and invitation routes receive `index.html`
for client routing. Unknown URLs receive `404.html` with HTTP 404. Keep
`vercel.json` and `public/_redirects` in sync when adding client routes;
`hosting-contract.test.ts` checks that registered deep links remain reachable.
Vite preview uses a broader SPA fallback, so production status codes also need
`npm run smoke:hosting` against the deployed host.

**The API must win over the SPA fallback.** `apid` and this app are served from
one origin, so whatever fronts the deployment has to send `/v1/*`, `/auth/*`,
`/cli-auth`, and `/dashboard/mfa` to `apid` before the fallback rewrites them to `index.html`.
The MFA challenge and its POST stay server-rendered so verification resumes the
validated `next` destination, including CLI and MCP authorization.

`/login` and `/signup` are the awkward pair: **both sides own them, split by
method.** GET must render this app's page; POST must reach `apid` to set the
session cookie. Route them by method, or a visitor to `/login` gets apid's own
htmx sign-in page instead of this one. `vite.config.ts` does the same split for
`npm run dev`, and the note there explains it.

Config for the common hosts is committed:

- **Netlify / Cloudflare Pages** — `public/_redirects`, copied into `dist/`.
- **Vercel** — `vercel.json`, which also sets far-future caching on the
  content-hashed `/assets/*` and `no-cache` on `index.html`.

**Browser security headers have one source of truth:** `src/lib/security-headers.ts`.
`npm run dev` and `npm run preview` apply it from the module, and `vercel.json`
carries a literal copy of the production set that `src/hosting-contract.test.ts`
checks for equality — on a mismatch, regenerate the literal from the module.
The policy is first-party with one named exception: `script-src 'self'`,
`font-src 'self'`, and `connect-src 'self' https://s3.gregale.dev`, because
object uploads PUT the file straight to a signed URL on the branded S3 gateway
(`lib/api/object-storage.ts`). Fonts are self-hosted from `src/fonts/` for the
same reason (provenance and licenses in its README); Vite content-hashes them
into `/assets/`, which the immutable cache rule covers. The one keyword
allowance is `style-src 'unsafe-inline'`: the prerendered public pages carry
React's `style=""` attributes in their markup, and the overview search's
border-beam package renders a `<style>` element, so a strict `style-src` blanks
both until build-time hashes exist. A new external origin is a policy change,
not a tag in `index.html`, and the dev server blocks it until the module allows
it; the policy tests name each allowed host and why.

`npm run build:mock` then `npm run preview:mock` serve a built console with the
mock API behind it under the production headers; point `npm run tour` at
`http://localhost:4173` before changing the policy — the tour fails on any
Content-Security-Policy violation.

OAuth uses full-page GETs through `/v1/auth/google` and `/v1/auth/github`,
including their callback paths. If the API is behind a WAF or bot check, those
paths must be allowed to reach `api.gregale.dev` without an interactive
challenge: a Vercel rewrite cannot solve a challenge because it has no browser
available to complete it. Register these exact provider callback URLs:

```text
https://gregale.dev/v1/auth/google/callback
https://gregale.dev/v1/auth/github/callback
```

Vercel's native Git integration is connected to `poyrazK/faas-web`. Pull
requests receive preview deployments automatically, and pushes to `main`
deploy to `gregale.dev`. The `main` branch is the production branch.

For other hosts, serve existing files first, rewrite only registered client
routes to the app shell, and use `404.html` for unmatched URLs. A catch-all
rewrite to `index.html` hides missing pages behind HTTP 200.

## Page titles

Routes declare their own metadata through the router's `head` option, rendered
by `<HeadContent />` in the root layout. Helpers live in `src/lib/seo.ts`:

- `pageHead({ title, description })` — any route; omit the title for the
  landing page, which owns the bare brand string.
- `consoleHead(segment)` — console pages. The title is read from
  `nav-config.ts`, the same source as the sidebar and breadcrumb, so a renamed
  nav item cannot leave a stale title behind.
- `useDocumentTitle(title)` — for a title only known after data resolves, like
  the workflow detail page. `head` runs outside React and sees only params.

A new route with no `head` inherits the root's, so it degrades to the brand
title rather than keeping the previous page's.

## Prerendering

Public routes are rendered to real HTML at build time by
`scripts/prerender.mjs`, so `/`, `/login`, and `/signup` each ship a document
with their own title, meta, and copy already in it. Without this, every URL
served the same empty `index.html`: fine for browsers and for crawlers that run
JS, but social unfurlers (Slack, Twitter, iMessage) do not, so every shared
link previewed as the home page.

`npm run build` runs it automatically — a second `vite build --ssr` compiles
`src/prerender.tsx`, the script renders each route through the router, hoists
the resolved head tags into `<head>`, and deletes the SSR bundle afterwards.

Only public routes are listed. Everything under `/dashboard` is behind auth and
has nothing to say to a crawler; the SPA fallback still serves it.

**The client mounts with `createRoot`, not `hydrateRoot`.** Hydration was tried
and does not reconcile — the router wraps matches in Suspense on the client, so
React finds a boundary where the server wrote markup and bails out with a
mismatch. Mounting fresh is the same result without the warning. The prerender
is aimed at consumers that never run the bundle at all.

`src/prerender.test.ts` asserts the built pages: one title each, in the head,
no metadata stranded in the body, and real copy rather than an empty mount
point.

### Crawler directives

The build generates `robots.txt` and lists the public routes in `sitemap.xml`.
The wildcard, `OAI-SearchBot`, `GPTBot`, and `ChatGPT-User` groups all allow
public pages and exclude `/dashboard` and `/onboarding`. `/login` and `/signup`
carry `noindex, follow`. OpenAI uses `OAI-SearchBot` for search and `GPTBot`
for potential model training.

Sitemap `<lastmod>` dates come from revisions of individual docs source files
on the first-parent Git history. Production Vercel builds try to fetch the
full history. Routes without a verifiable content date omit `<lastmod>`.

`/pricing` and `/docs/plans` link to `/pricing.json`, a feed generated from
the same upstream plan table the site displays. Each plan's `computeOverage`
describes either its hard cap or its metered rate and spend-cap policy. Docs
content is also available as Markdown, with `/llms.txt` providing an index
for agents.

### Research publications

`/research` lists the reports registered in `src/lib/research.ts`. Add the
report body under `content/research/<slug>.md` and its public evidence under
`public/research/<slug>/`. Record the measurement and publication dates
separately. Describe the hardware, workload, timing boundaries, and limits,
and include the per-sample data and a script that reproduces the statistics.
The build generates the canonical HTML and Markdown pages and adds them to
the sitemap and agent docs.

### Articles

`/articles` lists the plain-answer articles registered in
`src/lib/articles.ts`: one buyer question each, answered in the first
paragraph, then how Gregale does it and how other platforms compare. The body
goes in `content/articles/<slug>.md`; the questions stay in the registry so
the visible FAQ and its FAQPage structured data cannot drift. Every Gregale
claim must match the vendored docs, and every competitor row names the public
page it was checked against and the date. The build publishes the HTML and
Markdown pages, the TechArticle and FAQPage data, the sitemap entries and the
llms.txt links, and adds a "Related articles" link to the docs pages named in
`RELATED_ARTICLES`.

### Search webmaster tools

Verify `gregale.dev` in [Google Search Console](https://support.google.com/webmasters/answer/9008080)
and [Bing Webmaster Tools](https://www.bing.com/webmasters/help/add-and-verify-site-12184f8b)
and submit `https://gregale.dev/sitemap.xml` in each account. If you choose
HTML tag verification, set `GOOGLE_SITE_VERIFICATION` or `BING_SITE_VERIFICATION`
to the value supplied by that service in the Vercel Production environment
and deploy. Bing also supports importing a verified Search Console property.

For [IndexNow](https://www.indexnow.org/documentation), generate a key and set
`INDEXNOW_KEY` in the Vercel Production environment and the matching GitHub
Actions secret. The production build publishes the root key file and a
release reference listing the research, article, comparison (`/vs/*`) and docs
pages. **Submit changed pages to IndexNow** runs after Vercel reports a
successful production deployment. It checks the release on `gregale.dev`,
compares it with the prior successful Vercel production deployment, and
submits the live URLs affected by the changes: an edited `content/docs/*.md`
page, every comparison page when `src/lib/compare.ts` or the plan catalog
changes, and every listed page when `scripts/prerender.mjs` changes. Run the
workflow manually on `main` to submit the whole list.

For other public paths, such as the home page or `/pricing`, set the same key
locally and pass the paths that were added, updated, or removed.

```bash
npm run indexnow:submit -- /docs/deploy-fastapi
```

The command checks the live ownership file and logs the IndexNow response.

### SITE_URL

Canonical links, `og:url`, and the sitemap use `https://gregale.dev` by default.
Set `SITE_URL` to override the domain for a separate site.

```bash
SITE_URL=https://your-domain.example npm run build
```

### og:image

The 1200×630 social card is `public/og.png`: the end card of the Gregale film
(the logo, the name and the tagline over the harbour at dawn), rendered without
grain from [gregale-film](https://github.com/jackthepunished/gregale-film).
The next build with `SITE_URL` set includes the image in Open Graph and X
metadata.

`npm run og` redraws the older generated card (the logo, an editable headline
and a cropped mint wind silhouette, from `scripts/og-image.mjs`) over that file.
Run it only to go back to the generated card.

## Tests

[Vitest](https://vitest.dev) with jsdom and React Testing Library. Tests sit
next to what they cover as `*.test.ts(x)`, and CI runs `npm run check` plus a
build on every PR.

```bash
npm run test          # once
npm run test:watch    # while working
```

Coverage is deliberately weighted toward logic that is easy to break silently
and annoying to catch by hand:

- `lib/fuzzy` — palette match ranking and highlight segmentation
- `lib/seo` — title composition, and that console titles really do resolve
  through the nav config
- `lib/auth` — email validation, and that a corrupt session payload cannot
  throw inside a route guard
- `lib/store` — workflow creation, and the redeploy timer: version bumps only
  on landing, and nothing sets state after the provider unmounts
- `dashboard/resource-table` — the sort/filter/empty behaviour that ~20
  console pages inherit

Note that `vitest` does not typecheck. `npm run check` runs `tsc` separately,
and it catches things the tests cannot — a test that passes can still be
calling a function with the wrong type.

## Conventions

- **Motion honours `prefers-reduced-motion`, always.** Use `useReducedMotion()`
  from `motion/react` and pass `initial={reduce ? false : …}`; for CSS
  animations, add a `@media (prefers-reduced-motion: reduce)` rule. This is
  consistent across the codebase and worth keeping that way. The shared
  vocabulary is described under [Motion](#motion).
- **Colour is never the only signal.** Status is always colour _plus_ an icon
  _plus_ a text label — see `StateBadge` in `components/dashboard/primitives.tsx`.
- **Comments explain why, not what.** The existing comments carry real design
  reasoning; match that register rather than narrating the code.
- **Two switchers, one rule** (`dashboard/tabs.tsx`). Underline **tabs**
  (`TabNav` + `tabClassName` for links, `Tabs` for an in-page tablist) choose
  which page of a page you are on — one strip per page, state in the URL.
  **Segments** (`SegmentedControl`, or `SegmentGroup` + `segmentClassName` for
  links) switch a view inside a panel: a direction, scope, filter, or range. Do
  not style a switcher with `Button` variants or a one-off class string.
- **Reuse the shared primitives.** `PageHeader`, `Panel`, `Stats` +
  `StatTile`, `EmptyState`, `RangeSelector` (`dashboard/primitives.tsx`),
  `ResourceTable` (`dashboard/resource-table.tsx`), and the kit in
  `dashboard/kit/`: `Sheet` for create and edit flows, `HelpTip` for
  explanations, `TimeChart`/`Sparkline` for series. Figures go in a `Stats`
  strip, not a grid of cards; a table in an unpadded `Panel` drops its own
  frame.
- **Say less.** A page has a title and no subtitle; a panel has a title and no
  description. An explanation someone needs before acting goes in the `help`
  prop (a "?" popover), short. Internal names (apid, microVM, evidence,
  telemetry) never reach the UI; `src/lib/copy.test.ts` pins that.
- **Adding a console page:** create the route file, then add it to
  `components/dashboard/nav-config.ts`. The sidebar, the breadcrumb, and the
  ⌘K palette are all driven from that one config, so the page becomes
  reachable everywhere at once. The sidebar lists account-wide pages only,
  grouped by resource category (Compute, Storage, Networking, Messaging,
  Monetize, Observe, Account). A `/v1/apps/{slug}/…` resource is an app
  section instead (`APP_TAB_GROUPS` in `app-tab-navigation.tsx`): opening an
  app swaps the rail to that app's sections (`app-rail.tsx`). The reasoning
  is in `docs/superpowers/specs/2026-10-20-sidebar-categories-design.md`.

## Keyboard

| Key     | Action                    |
| ------- | ------------------------- |
| `⌘K`    | Command palette           |
| `⌘B`    | Collapse / expand sidebar |
| `↑` `↓` | Move through results      |
| `Esc`   | Close, or clear a filter  |

## Notes

Formatting was adopted after the bulk of the code was written; `npm run format`
was applied across the tree in a single dedicated commit, kept separate so it
never obscures a real change.

### Release recovery

Release detail offers cancellation only for pending, building, imaging, and
snapshotting attempts. Live, superseded, cancelled, failed, and unknown states
explain why cancellation is unavailable. Only a failed record can be retried.
Both actions require confirmation; a state change during the dialog cancels the
submission. The retry names the selected original release and starts a new
attempt from its recorded source/image and release inputs. The backend currently
rebuilds retained source instead of restoring intermediate checkpoints, so all
build and security stages run again. Missing original source is an explicit
rejection; the UI never substitutes current editor configuration.

Recovery refreshes global and app history even on permission or terminal-state
races. Accepted retries link directly to their new record and disable another
submission. Retrying is non-idempotent: automatic mutation retries are disabled,
and a dropped/5xx response directs the user to inspect history before refreshing
and trying again. It cannot claim failure or start a second attempt while the
first request's outcome is unknown.

The Git creation journey also keeps recovery inline. A failed first deployment
shows the API's reported explanation and logs, offers an immutable **Retry original
deployment**, and separates it from **Deploy a fix**. The latter builds an explicitly
chosen branch, tag, or commit in the same saved app using its current configuration;
it neither creates another app nor changes the app's auto-deploy binding. A previous
commit SHA is not silently preselected as the fixed source. Known environment or
startup error codes link to the relevant app settings.

An allowlisted `recovery` search object records the app slug, repository, ref,
deployment ID, and submission phase—never credentials, environment values, or logs.
Reloading resolves the app and deployment through the API and verifies their
association before offering actions. A pending or ambiguous submission survives
refresh as an unknown outcome, with a link to app deployment history and no
automatic resubmission. Explicit server rejections leave correction available.
Only a confirmed new deployment changes the saved source and selected attempt.

### Resource activity

The app **Activity** tab and release **Audit context** show the existing curated
workspace activity feed. The app's stable ID is resolved through accessible
workspace inventories, including personal and shared workspaces; the console's
workspace label is not an ownership signal. Every feed request filters by app ID
on the server. Release views further restrict loaded events to the exact recorded
deployment ID and link to app-wide config/domain context. No browser event store,
unscoped fallback, or duplicated audit producer is added.

Events remain newest first with captured actor, UTC timestamp, affected-resource
links, safe details, and outcomes derived only for known event kinds. Unknown
kinds explicitly have no reported outcome. Category and actor filters use the API;
older pages use its opaque cursor. Account/app/filter changes isolate caches and
selection state. Failed older-page reads keep loaded evidence available to review
and retry. The timeline polls every 30 seconds while open and can be refreshed.

Workspace membership controls access. The API does not advertise a retention
expiry; historical coverage can be incomplete for older/deleted resources.
Deployment forensics remains a distinct, latest-50-row audit without a pagination
cursor. Its separate limits and permission failures are stated beside the feed.
The account audit log remains linked for security/account events outside the
resource timeline. Mock mode includes scoped inventory, curated actor categories,
config/environment/domain/TLS events, and older pages.

### Website sales inquiries

After the matching apid intake release and migration, set
`VITE_FEATURE_SALES_INTAKE=1` at build time to enable `/contact` and its footer
and pricing links. Apid also requires `FAAS_SALES_ENABLED=1` and the separately
opt-in `FAAS_SALES_INTAKE_ENABLED=1`. The same-origin typed API captures contact
or demo requests, an optional six-character salesperson code and a signed form
check. Retry an uncertain result with the same check to avoid duplicates. An
expired check refreshes without clearing the message. Limits are UTF-8 bytes.

The sales workspace receives assignments and manager-review requests, with an
initial follow-up task. A contact code routes the inquiry; referral credit still
requires entering a code during account creation. No outbound message or payout
is triggered by the form. Both website and public intake are off by default.

### Console analytics and creation

New app starts with seven compact source choices and keeps the existing wizard,
source fields, OAuth handoffs and deployment recovery. Edge rules live under each
app and describe each saved outcome, such as routing a path to a named app or
blocking requests from a named country. Opening a row shows its technical settings.
Add rule starts with searchable, plain-English outcomes and essential inputs, with
country names and readable units. A live preview shows the effect, app scope and
starting mode. Advanced settings exposes the full editor without losing the draft;
hidden validation errors reopen it, and malformed JSON stays visible until corrected.
Sidebar groups animate their expansion and respect reduced motion.

Overview and app analytics cards retain add, remove and reorder controls. Select
a card or the larger request chart to open an in-place detail dialog. Its metric,
app, grouping, route and time bounds use the `inspect*` URL keys; closing preserves
the page's existing filters. Drag handles use arrow keys independently of opening
details. Charts support arrow-key readouts and the dialog offers hourly table data.

Account Analytics presents platform totals, response times, ranked apps and a
clearly labelled selected-app history. Account totals have no hourly series or
previous-period comparison in the current API. Platform latency covers successful
(2xx) responses; per-app request history includes all recorded statuses. Estimated
error counts from platform rates are labelled. Request charts use UTC and the
server's retained bounds; partial hours are excluded from within-window comparisons.
Missing telemetry, empty windows, plan limits and failed reads have distinct states.

### Agents

**Agents** (`/dashboard/agents`, Account in the rail, behind `VITE_FEATURE_AGENTS` until launch) lists the coding agents
connected through the hosted MCP server or an agent key
(`/v1/agent-connections`; a company workspace reads
`/v1/orgs/{slug}/agent-connections`). Requests waiting for a person lead the
page and link to apid's review page (`review_url`): a person decides only
there, so the console never approves or denies. An agent's own page
(`/dashboard/agents/<key id>`) shows its always-on budget, what it changed in
the last 7 days, and undo, which always shows the server's plan before it
applies that exact plan (`plan_digest`; a 409 plans again). The budget route
finds only the caller's own keys, so a colleague's agent shows no budget.
Connecting an agent and toolsets stay in the CLI. A change gets a sentence
("Deployed api") only for paths the API contract fixes and only when it went
through; otherwise the row shows the request.

A company workspace also has **Agent policy** (`/dashboard/agents/policy`,
`/v1/orgs/{slug}/agent-policy`): whether agents may act in it, the capabilities
they may get, what every agent asks a person before, a ceiling on their
budgets, and the member's own channels for its approval requests. Every member
reads it; owners and admins save it, and the page tells them apart by whether
the agent list answers (the same role guards both). Saving a stricter policy
revokes the connections it no longer allows in the same request, so the page
names those agents first and asks. The contract's request enum lists four
capabilities while apid accepts seven (`api.MCPGrantableScopes`); the page
offers the seven and keeps any other the policy already carries.
