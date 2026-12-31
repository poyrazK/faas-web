import posthog from 'posthog-js';
// Bundled rather than fetched: the CSP allows scripts from 'self' only, and
// `disable_external_dependency_loading` keeps PostHog from trying its CDN.
// `posthog-recorder`, not `recorder`: the latter is rrweb alone and never
// registers `initSessionRecording`, so replay sat at `lazy_loading` forever.
import 'posthog-js/dist/posthog-recorder';
import 'posthog-js/dist/dead-clicks-autocapture';
import { privacySignal, scrubEvent, type TelemetryTransport } from './telemetry';

/**
 * The PostHog half of `telemetry.ts`, loaded lazily by `installTelemetry` and
 * only when `featureFlags.productAnalytics` is on, so it is a separate chunk
 * the landing page's first paint never waits for.
 *
 * Choices that the privacy notice depends on — change them together with it:
 * - `persistence: 'sessionStorage'`: no cookies; the anonymous id lives as
 *   long as the tab (long enough to survive the GitHub/Google round trip).
 * - `person_profiles: 'identified_only'`: an anonymous visitor never gets a
 *   profile; a signed-in one is keyed by the opaque account id, never email.
 * - Replay starts off and `telemetry.ts` turns it on for public pages only
 *   (`replayAllowed`): a recording keeps URLs, links and attributes, which
 *   masking does not cover. It masks every input, and anything marked
 *   `data-private`. Network requests and console logs are not recorded.
 * - Do Not Track and Global Privacy Control turn the whole thing off.
 * - Traffic goes to `/gust`, which `vercel.json` forwards to PostHog's US
 *   region, so `connect-src 'self'` still holds.
 */

const API_HOST = '/gust';
const UI_HOST = 'https://us.posthog.com';

/** The masked selector for replay: the console shell and setup flows. */
export const PRIVATE_TEXT_SELECTOR = '.console *, [data-private], [data-private] *';

export function startPostHog(key: string): TelemetryTransport | null {
  if (!key || privacySignal()) return null;

  posthog.init(key, {
    api_host: API_HOST,
    ui_host: UI_HOST,
    defaults: '2025-11-30',
    persistence: 'sessionStorage',
    person_profiles: 'identified_only',
    respect_dnt: true,
    disable_external_dependency_loading: true,
    disable_session_recording: true,
    disable_surveys: true,
    advanced_disable_feature_flags: true,
    capture_pageview: 'history_change',
    capture_pageleave: true,
    capture_dead_clicks: true,
    capture_performance: false,
    enable_recording_console_log: false,
    mask_personal_data_properties: true,
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: PRIVATE_TEXT_SELECTOR,
      recordHeaders: false,
      recordBody: false,
    },
    before_send: (event) => (event ? scrubEvent(event) : null),
  });

  return {
    capture: (name, props, at) => posthog.capture(name, props, { timestamp: new Date(at) }),
    identify: (accountId, props) => posthog.identify(accountId, props),
    reset: () => posthog.reset(),
    replay: (on) => (on ? posthog.startSessionRecording() : posthog.stopSessionRecording()),
  };
}
