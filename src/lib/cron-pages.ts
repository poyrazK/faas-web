/**
 * One page per common cron expression under `/tools/cron/<slug>`.
 *
 * Pages are keyed by the expression, not by the schedule in words: people
 * search for the syntax they are reading ("*\/5 in crontab"), not for "every
 * 5 minutes". This is the light index the route's `loader` and `head` read;
 * those options are not code-split, so each page's own copy lives in
 * `cron-page-content.ts`, which only the page components import.
 *
 * Loaded by `scripts/prerender.mjs` with plain Node: no JSX, no `?raw`.
 */
export const CRON_TOOL_ROUTE = '/tools/cron';
/** The page's H1, and the tool's name in structured data and breadcrumbs. */
export const CRON_TOOL_NAME = 'Cron expression generator';
export const CRON_TOOL_TITLE = 'Cron expression generator and explainer';
export const CRON_TOOL_DESCRIPTION =
  'Paste a cron expression to see what it means and its next runs in any time zone, or build one. Get the syntax for GitHub Actions, Vercel, Kubernetes and AWS.';
/** What the tool does, for its WebApplication structured data; matches the page intro. */
export const CRON_TOOL_FEATURES: readonly string[] = [
  'Explains a cron expression in plain English',
  'Lists the next runs in UTC or your own time zone',
  'Builds a cron expression from a schedule',
  'Shows the form GitHub Actions, Kubernetes, Vercel, Cloudflare and AWS expect',
];
/** Date the pages' content last changed, for the sitemap. */
export const CRON_PAGES_UPDATED = '2026-12-07';

export type CronPageGroup = 'minutes' | 'hours' | 'days' | 'longer';

export interface CronExpressionPage {
  slug: string;
  expression: string;
  /** The schedule in words, for link text: "every 5 minutes". */
  phrase: string;
  group: CronPageGroup;
}

export const CRON_PAGES: readonly CronExpressionPage[] = [
  { slug: 'every-minute', expression: '* * * * *', phrase: 'every minute', group: 'minutes' },
  {
    slug: 'every-2-minutes',
    expression: '*/2 * * * *',
    phrase: 'every 2 minutes',
    group: 'minutes',
  },
  {
    slug: 'every-5-minutes',
    expression: '*/5 * * * *',
    phrase: 'every 5 minutes',
    group: 'minutes',
  },
  {
    slug: 'every-10-minutes',
    expression: '*/10 * * * *',
    phrase: 'every 10 minutes',
    group: 'minutes',
  },
  {
    slug: 'every-15-minutes',
    expression: '*/15 * * * *',
    phrase: 'every 15 minutes',
    group: 'minutes',
  },
  {
    slug: 'every-30-minutes',
    expression: '*/30 * * * *',
    phrase: 'every 30 minutes',
    group: 'minutes',
  },
  {
    slug: 'every-45-minutes',
    expression: '*/45 * * * *',
    phrase: 'every 45 minutes',
    group: 'minutes',
  },
  { slug: 'every-hour', expression: '0 * * * *', phrase: 'every hour', group: 'hours' },
  { slug: 'every-2-hours', expression: '0 */2 * * *', phrase: 'every 2 hours', group: 'hours' },
  { slug: 'every-3-hours', expression: '0 */3 * * *', phrase: 'every 3 hours', group: 'hours' },
  { slug: 'every-6-hours', expression: '0 */6 * * *', phrase: 'every 6 hours', group: 'hours' },
  { slug: 'every-12-hours', expression: '0 */12 * * *', phrase: 'every 12 hours', group: 'hours' },
  {
    slug: 'every-day-at-midnight',
    expression: '0 0 * * *',
    phrase: 'every day at midnight',
    group: 'days',
  },
  { slug: 'every-day-at-9am', expression: '0 9 * * *', phrase: 'every day at 9 AM', group: 'days' },
  { slug: 'weekdays-at-9am', expression: '0 9 * * 1-5', phrase: 'weekdays at 9 AM', group: 'days' },
  {
    slug: 'business-hours-every-30-minutes',
    expression: '*/30 9-17 * * 1-5',
    phrase: 'every 30 minutes in business hours',
    group: 'days',
  },
  {
    slug: 'every-monday-at-9am',
    expression: '0 9 * * 1',
    phrase: 'every Monday at 9 AM',
    group: 'days',
  },
  {
    slug: 'every-sunday-at-midnight',
    expression: '0 0 * * 0',
    phrase: 'every Sunday at midnight',
    group: 'days',
  },
  {
    slug: 'first-day-of-the-month',
    expression: '0 0 1 * *',
    phrase: 'on the first day of every month',
    group: 'longer',
  },
  { slug: 'every-quarter', expression: '0 0 1 */3 *', phrase: 'every quarter', group: 'longer' },
  { slug: 'once-a-year', expression: '0 0 1 1 *', phrase: 'once a year', group: 'longer' },
];

export const CRON_PAGE_BY_SLUG = new Map(CRON_PAGES.map((page) => [page.slug, page]));

/** The search title: the expression people paste, then the schedule in words. */
export const cronPageTitle = (page: CronExpressionPage) =>
  `${page.expression} cron: ${page.phrase}, explained`;

export const cronPageDescription = (page: CronExpressionPage) =>
  `${page.expression} runs ${page.phrase}. See each field, the next runs in your time zone, and the syntax for GitHub Actions, Vercel and AWS.`;

export const cronPageRoute = (page: CronExpressionPage) => `${CRON_TOOL_ROUTE}/${page.slug}`;
