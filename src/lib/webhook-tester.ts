/**
 * The webhook tester page at `/tools/webhook-tester`: its title and where its
 * backend runs. This is the light module the route's `head` reads; those
 * options are not code-split, so the page copy lives in
 * `webhook-tester-content.ts`.
 *
 * The backend is `services/webhook-tester`, deployed as one always-on Gregale
 * app; its limits below must match `DEFAULTS` in `server.mjs`. Loaded by
 * `scripts/prerender.mjs` with plain Node: no JSX, no `?raw`.
 */

export const WEBHOOK_TESTER_ROUTE = '/tools/webhook-tester';
/** The page's H1, and the tool's name in structured data and breadcrumbs. */
export const WEBHOOK_TESTER_NAME = 'Webhook tester';
export const WEBHOOK_TESTER_TITLE = 'Webhook tester: free URL to inspect webhook requests';
export const WEBHOOK_TESTER_DESCRIPTION =
  'Get a free webhook URL and watch every request sent to it: headers, query and body. Pick the response status to test retries, then replay it with curl.';
/** Date the page's content last changed, for the sitemap. */
export const WEBHOOK_TESTER_UPDATED = '2026-12-08';

/** Origin of the backend app. The site's CSP `connect-src` allows exactly this. */
export const WEBHOOK_TESTER_API = 'https://webhook-tester.gregale.app';

export const WEBHOOK_TESTER_LIMITS = {
  ttlHours: 24,
  requestsKept: 100,
  storedBodyKb: 64,
  maxBodyMb: 1,
  requestsPerMinute: 60,
  urlsPerHour: 20,
} as const;

/** What the tool does, for its WebApplication structured data; matches the page intro. */
export const WEBHOOK_TESTER_FEATURES: readonly string[] = [
  'A webhook URL with no account needed',
  'Shows each request: method, path, query string, headers and body',
  'Choose the status the URL answers with to test retries',
  'Copy any request as a curl command to replay it',
  `URLs last ${WEBHOOK_TESTER_LIMITS.ttlHours} hours and keep the last ${WEBHOOK_TESTER_LIMITS.requestsKept} requests`,
];

/** The statuses a webhook URL can answer with; mirrors `RESPONSE_STATUSES`. */
export const WEBHOOK_RESPONSE_STATUSES = [
  200, 201, 202, 204, 400, 401, 403, 404, 409, 410, 422, 429, 500, 502, 503, 504,
] as const;
