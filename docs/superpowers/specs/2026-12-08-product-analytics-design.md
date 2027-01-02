# Product analytics: what visitors click, where they stop, where they get stuck

- **Date:** 2026-12-08
- **Status:** approved (tool: PostHog), built behind `VITE_FEATURE_PRODUCT_ANALYTICS` (off)

## Why

Vercel Analytics told us 132 people reached `/login` and nobody signed in. It
could not tell us why: the site records page views and seven onboarding
events, and nothing about the sign-in form, the landing page's buttons or the
console. `/login` is also reached four ways (nav "Sign in", footer, the
logged-out redirect from `/dashboard`, the return from GitHub/Google), and the
tracker strips the query string there, so those visits look identical.

## Goals

1. Answer, per visitor, where they came from, what they pressed, and where
   they stopped — on the landing page, `/login`, `/signup`, onboarding and the
   console.
2. See it: masked session replay on the public site and the sign-in pages;
   rage clicks and dead clicks everywhere.
3. Name the moments that matter as events, so funnels survive redesigns.
4. Count every error a person is shown (toast, failed panel, broken route).

## Non-goals and anti-goals

- No email, typed value, app name, secret, or server error text leaves the
  page. Error events carry the stable `ApiError.code` only.
- No cookies; nothing kept past the tab.
- No third-party origin in the CSP; no script from a CDN.
- Never slow the landing page's first paint or break a page when blocked.
- Not experiments or feature flags (PostHog's are disabled; Gregale has its own).

## Phase 0 — the 132 question, from data we already have

`reports/2026-12-08-auth-funnel-query.sql` in the GREGALE workspace (outside
this repo) is a read-only query over apid's `events` table: `auth.login` by
method, `auth.login.failed` (attempts vs distinct email hashes),
`auth.signup*` including the per-network cap, and distinct issuing IPs (a
handful means apid is seeing Vercel's edge, not the visitor). Run it against
production for the same dates as the Vercel numbers.

## Design

**Tool:** PostHog Cloud US (Gregale is a US company). Chosen over Gregale's
own `POST /v1/events` (needs a known tenant per event, no replay, no anonymous
visitors yet) and Microsoft Clarity (third-party script).

**Loading.** `lib/telemetry.ts` is the only API the app calls. It is tiny,
typed, and a no-op with the flag off. `installTelemetry` dynamically imports
`lib/telemetry-posthog.ts` on idle; with the flag off the chunk is not in the
build. Events fired before it loads queue (max 50) and flush in order, with
the time they happened. The queue is mirrored to the tab's session storage, so
a click that leaves the page first (GitHub, Google, the CLI redirect) is sent
from the next page instead of being lost.

**Transport.** `posthog.init({ api_host: '/gust' })`; `vercel.json` forwards
`/gust/*` to `https://us.i.posthog.com`. The recorder is bundled
(`posthog-js/dist/recorder`, and `dead-clicks-autocapture` beside it — an
extension PostHog would otherwise fetch from its CDN) and
`disable_external_dependency_loading` is on,
so `script-src 'self'` and `connect-src 'self'` hold.

**Storage and identity.** `persistence: 'sessionStorage'` (no cookies, gone
with the tab, survives the OAuth round trip). `person_profiles:
'identified_only'`. After `/v1/account` loads, `identify(account.id, {plan})`;
`resetIdentity()` when the session ends (sign-out or expiry), and only for a
browser that was identified, so a refused sign-in keeps its anonymous visit
whole. Do Not Track and Global Privacy Control turn it off entirely: nothing
is queued, stored or loaded.

**Masking.**

- Replay runs on public pages only (`replayAllowed`). A recording keeps the
  page's URL, its links and its attributes, and masking covers text only, so
  it is off in the console, on `/onboarding`, `/invite`, `/cli-auth`, on the
  JWT decoder (it prints the pasted token's claims), and on any URL with a
  query beyond `utm_*`/`ref` (`/login?next=…`, `/deploy?repo=…`). It starts
  off; the router stops it before such a page renders (`onBeforeNavigate`)
  and starts it once an allowed page has (`onResolved`). The cost: a sign-in
  reached by redirect is measured by events but not recorded.
- Where it runs: every input masked; text masked under `[data-private]` —
  the address on the password-reset confirmation and every toast (the welcome
  toast carries a first name). No network or console-log recording.
- Events (`before_send` → `scrubProperties`): URLs keep only `utm_*` and
  `ref`; private paths become shapes (`/dashboard/apps/:id/…`,
  `/invite/:id`); on private paths autocapture loses element text and
  `href`/`title`/`aria-label`/`value`/`data-*` attributes, and so does the
  JWT decoder. The tab title is dropped from every event (console titles name
  the app, release or agent). Heatmap points are grouped under shaped URLs,
  and the page addresses inside a recording are shaped the same way.

**Events** (closed list in `EventProps`):

| Event                                          | Where                                                                          | Properties                                                                                |
| ---------------------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `cta_clicked`                                  | `SweepLink cta=…` in hero, nav, mobile nav, pricing, footer, articles          | `place`, `target`                                                                         |
| `auth_viewed`                                  | sign-in / sign-up form mount                                                   | `mode`, `entry` (site, redirect, reauth, external, direct), `from` (previous route shape) |
| `auth_email_entered`                           | first valid email blur                                                         | `mode`                                                                                    |
| `auth_blocked`                                 | submit refused client-side                                                     | `mode`, `reason` (email, password, password_short)                                        |
| `auth_submitted`                               | password submit, GitHub/Google click                                           | `mode`, `method`                                                                          |
| `auth_failed`                                  | password sign-in/up refused                                                    | `mode`, `method`, `code`                                                                  |
| `auth_succeeded`                               | password success; OAuth handoff completes                                      | `mode`, `method`                                                                          |
| `auth_switched`                                | "Create an account" / "Sign in" link                                           | `from`                                                                                    |
| `password_reset_opened` / `_requested`         | forgot-password step                                                           | —                                                                                         |
| `oauth_handoff_failed`                         | handoff shows its error                                                        | `reason` (expired, unverified)                                                            |
| `email_verification_resent` / `email_verified` | verify notice: new link requested; verified while the notice was open          | —                                                                                         |
| `ui_error_shown`                               | error toast, `ErrorState` panel, `RouteError`                                  | `surface`, `code`                                                                         |
| `first_run_chosen`                             | empty Overview: a command copied, or a starter, template or GitHub link opened | `choice` (cli_install, cli_start, starter, templates, github, agent, guide)               |
| `onboarding_*`                                 | both onboarding pages, whatever `onboardingV2` says                            | `source`, `plan`; `code` on `deployment_failed`                                           |
| `first_deploy_live`                            | a new account (under 30 days) has a live app, by any route including the CLI   | `plan`                                                                                    |

Onboarding outcomes and `first_deploy_live` can repeat in a new tab, because the
"already sent" marker lives in the tab only. Count unique people, not events, and
read `first_deploy_live` as when the console first saw the app. A deployment whose
outcome is unknown (network drop, 5xx) sends no `deployment_failed`.

Plus PostHog's own `$pageview`, `$pageleave` (scroll depth), `$autocapture`,
`$rageclick`, `$dead_click`.

OAuth abandonment = `auth_submitted{method: github|google}` without a
following `auth_succeeded` in the same session.

## Turning it on

1. Merge the privacy notice change, poyrazK/faas#8604 (Privacy §1–4, §6,
   DPA §7, sub-processor `analytics-posthog`). The 30-day notice starts when
   it is published, so the flag goes on no earlier than 30 days after that.
   (It was drafted for 2026-12-08 → 2027-01-07 and had not merged by
   2026-12-21; its dates move with it.)
2. In the PostHog US project, sign PostHog's DPA from the organization
   settings (then flip `dpa_signed` in faas `subprocessors.json`). Turn on
   session replay, autocapture, heatmaps and **Discard client IP data**; set
   event retention to 12 months and replay retention to 30 days, as the
   notice says; set "authorized URLs" to `https://gregale.dev`.
3. In Vercel production env: `VITE_FEATURE_PRODUCT_ANALYTICS=1`,
   `VITE_POSTHOG_KEY=phc_…`; redeploy.
4. In PostHog build: funnels `cta_clicked → auth_viewed → auth_submitted →
auth_succeeded` (breakdown `entry`, `method`), `auth_viewed(signup) →
first_deploy_live`; insight `ui_error_shown` by `$pathname` and
   `code`; a replay playlist of sessions with `auth_viewed` and no
   `auth_succeeded`.

## Gregale's own analytics beside PostHog (2026-12-31)

`lib/telemetry-gregale.ts` sends the same events, plus `page_viewed` with the
shaped path, to Gregale's `POST /v1/events`. Anonymous visitors now count
there, which was the reason not to use it. PostHog keeps replay, autocapture
and heatmaps. The privacy choices are the same: no cookies, an id that lives
as long as the tab, the account id after sign-in, off with DNT or GPC.

To turn it on: in the Gregale project, register each event name and property
once with the server key (a browser key cannot add names), then set
`VITE_GREGALE_EVENTS_KEY=gik_p_…` in Vercel and redeploy. Unset it to stop.
Local origins are refused unless the key allows them.

`visitor_engaged` marks the first click, key, tap or wheel turn in a tab
(2027-01-02). In the first 17 hours 363 of 391 visitors sent one event and
most were probably crawlers, so start funnels at this event, not at
`page_viewed`. It carries only the kind of input.

## Left for later

- Server-side events (signup created, first deploy) mirrored into Gregale's
  own analytics via a server ingest key.
- Routing `lib/error-reporting.ts` to PostHog error tracking (its transport
  is still the owner's call).

## Appendix: privacy notice change

Proposed in poyrazK/faas#8604, which carries the final wording; the drafts
below were its starting point. Website analytics went on the sub-processor
list following the `frontend-vercel` precedent, with the 30-day window
(notice 2026-12-08, effective 2027-01-07) and `legal.json` moved to that
date with a change notice.

§1, new bullet after "Security and usage data":

> **Website and dashboard usage:** pages you view, the buttons and links you
> press, how far you scroll, errors you are shown, and a recording of the page
> in which everything you type and all text inside the dashboard is hidden.
> Before you sign in this is anonymous; after, it is linked to your account ID,
> never your email.

§2, new bullet:

> To understand where people get stuck and improve the Service: _our
> legitimate interests_ in a usable service. Your browser's Do Not Track or
> Global Privacy Control setting turns this off.

§3, replace:

> The dashboard uses only cookies it needs to work: a session cookie that
> keeps you signed in, and short-lived security cookies that protect forms
> against cross-site request forgery. Usage measurement sets no cookies: it
> keeps an anonymous identifier in your browser tab's session storage, which
> is cleared when you close the tab. We use no advertising or cross-site
> tracking cookies.

§4, "Service providers" list gains "product analytics (PostHog, US)".
