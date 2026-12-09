/**
 * Each cron expression page's own copy, keyed by slug: what the expression
 * is and what people run on it, so every page says something a generic
 * explainer does not. Kept apart from the light index in `cron-pages.ts`
 * because only the page components, which are code-split, should carry it.
 *
 * Loaded by `scripts/prerender.mjs` with plain Node: no JSX, no `?raw`.
 */
import {
  awsCron,
  cloudflareCron,
  describeCron,
  fieldBreakdown,
  numericCron,
  parseCron,
  runsPerDay,
  shortestGapMinutes,
} from './cron-explain.ts';
import type { FaqEntry } from './faq.ts';
import { CRON_PAGES, type CronExpressionPage } from './cron-pages.ts';

export interface CronPageContent {
  /** What the expression is and why people pick it. Plain text. */
  intro: string;
  /** Jobs this schedule is commonly used for. */
  uses: readonly string[];
}

export const CRON_PAGE_CONTENT: Readonly<Record<string, CronPageContent>> = {
  'every-minute': {
    intro:
      'Five asterisks match every minute of every hour of every day: 1,440 runs a day. It is the finest schedule standard cron has. For anything more often, run a loop inside one job or put the work on a queue.',
    uses: [
      'Draining a small queue or outbox table',
      'Heartbeat checks against an external service',
      'Trying out a new cron endpoint before setting the real schedule',
    ],
  },
  'every-2-minutes': {
    intro:
      'The step after the slash counts from minute 0, so */2 runs on every even minute: :00, :02, :04 and on through :58. That is 720 runs a day. GitHub Actions and Railway will not run anything this often; their floor is 5 minutes.',
    uses: [
      'Near-real-time sync where a webhook is not available',
      'Retrying failed deliveries',
      'Refreshing a short-lived cache',
    ],
  },
  'every-5-minutes': {
    intro:
      'The */5 in a crontab means "every 5th minute": the asterisk is the whole 0–59 range and /5 steps through it, so the job runs at :00, :05, :10 and on through :55, 288 times a day. It is the most common polling schedule, and the shortest interval GitHub Actions and Railway accept.',
    uses: [
      'Polling an API that has no webhooks',
      'Sending queued emails or notifications in batches',
      'Checking that a site or endpoint is up',
    ],
  },
  'every-10-minutes': {
    intro:
      '*/10 steps through the minutes ten at a time: :00, :10, :20, :30, :40 and :50, 144 runs a day. Ten minutes is also the shortest interval Heroku Scheduler offers, so it is a common target when moving jobs off Heroku.',
    uses: [
      'Importing new rows from a partner’s feed',
      'Recomputing a leaderboard or dashboard numbers',
      'Expiring stale sessions or reservations',
    ],
  },
  'every-15-minutes': {
    intro:
      '*/15 runs on the quarter hours, :00, :15, :30 and :45, 96 times a day. The same schedule can be written 0,15,30,45 * * * *; the step form is shorter and harder to get wrong.',
    uses: [
      'Syncing records between a CRM and your database',
      'Refreshing exchange rates or prices',
      'Rolling up metrics into 15-minute buckets',
    ],
  },
  'every-30-minutes': {
    intro:
      '*/30 runs twice an hour, on the hour and at half past: 48 runs a day. It is the same as 0,30 * * * *. On Vercel’s Hobby plan it fails at deploy time, because Hobby crons may run only once a day.',
    uses: [
      'Pulling new orders or tickets for a report',
      'Rebuilding a search index incrementally',
      'Checking certificates or domains for expiry',
    ],
  },
  'every-45-minutes': {
    intro:
      '*/45 does not run every 45 minutes. A step restarts at the top of every hour, and the only minutes from 0 to 59 that are multiples of 45 are 0 and 45. So the job runs at :00 and :45, 15 minutes apart, then 45 minutes apart. Cron cannot express an interval that does not divide 60; run every 15 minutes and skip in code, or use a scheduler with fixed-rate intervals.',
    uses: [
      'Knowing why a "45-minute" job runs at :00 and :45',
      'Choosing an interval that divides the hour evenly: 5, 10, 15, 20 or 30',
      'Moving an interval job to a fixed-rate scheduler',
    ],
  },
  'every-hour': {
    intro:
      'A 0 in the minute field and an asterisk in the hour field run the job at the top of every hour, 24 times a day; @hourly means the same. The top of the hour is when every other hourly job fires too, and GitHub warns that scheduled runs are most often delayed then. If the exact minute does not matter, pick an odd one, such as 17 * * * *.',
    uses: [
      'Hourly reports and digests',
      'Rotating or uploading logs',
      'Refreshing data that changes slowly',
    ],
  },
  'every-2-hours': {
    intro:
      'The 0 fixes the minute and */2 steps through the hours from midnight: 00:00, 02:00, 04:00 and on through 22:00, 12 runs a day. To run on the odd hours instead, write 0 1-23/2 * * *.',
    uses: [
      'Backing up a small database',
      'Fetching analytics from a third-party API with tight rate limits',
      'Clearing temporary files',
    ],
  },
  'every-3-hours': {
    intro:
      '0 */3 * * * runs at 00:00, 03:00, 06:00, 09:00, 12:00, 15:00, 18:00 and 21:00: eight runs a day, evenly spaced because 3 divides 24. The hours are read in the scheduler’s time zone, which on most platforms is UTC.',
    uses: [
      'Syncing a product catalogue',
      'Re-checking failed payments',
      'Updating a sitemap or feed',
    ],
  },
  'every-6-hours': {
    intro:
      '0 */6 * * * runs four times a day, at 00:00, 06:00, 12:00 and 18:00. Spread across the day like this, it is a common middle ground between hourly and daily for jobs that are slow or costly to run.',
    uses: [
      'Database backups or snapshots',
      'Refreshing OAuth tokens before they expire',
      'Pulling a daily-changing dataset more than once a day',
    ],
  },
  'every-12-hours': {
    intro:
      '0 */12 * * * runs twice a day, at midnight and noon, and is the same as 0 0,12 * * *. Whose midnight depends on the scheduler: GitHub Actions, Vercel and Cloudflare read it as UTC unless you set a zone.',
    uses: [
      'Twice-daily backups',
      'Morning and evening data exports',
      'Renewing certificates or checking expiry dates',
    ],
  },
  'every-day-at-midnight': {
    intro:
      '0 0 * * * runs once a day at 00:00, the same as @daily and @midnight. Midnight UTC is evening in the Americas and morning in Asia, so if the job should run at your midnight, set the time zone on the schedule rather than shifting the hour by hand; a hand-shifted hour drifts by one when daylight saving changes.',
    uses: [
      'Nightly backups and database maintenance',
      'Daily billing or usage roll-ups',
      'Cleaning up expired records',
    ],
  },
  'every-day-at-9am': {
    intro:
      '0 9 * * * runs once a day at 09:00 in the scheduler’s time zone. On a UTC scheduler that is 04:00 or 05:00 in New York depending on the season, which is why morning emails often arrive at the wrong time. Set the schedule’s time zone to the audience’s, such as America/New_York, and the run stays at 9 AM local through daylight saving.',
    uses: [
      'Morning digest or summary emails',
      'Posting a daily standup reminder',
      'Starting a daily data pipeline',
    ],
  },
  'weekdays-at-9am': {
    intro:
      'The 1-5 in the day-of-week field is Monday through Friday, so this runs at 09:00 on weekdays only. One exception: Cloudflare Workers number the week from 1 = Sunday, where 1-5 means Sunday through Thursday; write MON-FRI there instead.',
    uses: [
      'Business-day reports',
      'Reminders that should not go out on weekends',
      'Opening a support queue or rota each workday',
    ],
  },
  'business-hours-every-30-minutes': {
    intro:
      'Each field narrows the one before: */30 runs on the hour and half past, 9-17 limits that to the hours 09 through 17, and 1-5 to Monday through Friday. The last run is at 17:30, because 9-17 includes the whole 17:00 hour. Use 9-16 if the job should stop at 17:00.',
    uses: [
      'Syncing a shared inbox or helpdesk while staff are working',
      'Checking stock levels during trading hours',
      'Posting status updates to a team channel',
    ],
  },
  'every-monday-at-9am': {
    intro:
      '0 9 * * 1 runs once a week, at 09:00 on Monday; in standard cron, 1 is Monday and 0 is Sunday. The same schedule can be written 0 9 * * MON on most platforms, but not on Vercel, which accepts only numbers.',
    uses: [
      'Weekly reports for the team',
      'Sending a weekly newsletter',
      'Rotating on-call or review assignments',
    ],
  },
  'every-sunday-at-midnight': {
    intro:
      '0 0 * * 0 runs at 00:00 on Sunday, once a week, and is what @weekly means. Linux cron also accepts 7 for Sunday, but Gregale and Kubernetes accept only 0 through 6, so 0 or SUN is the portable spelling.',
    uses: [
      'Weekly full backups',
      'Rebuilding indexes or vacuuming a database',
      'Archiving last week’s logs',
    ],
  },
  'first-day-of-the-month': {
    intro:
      '0 0 1 * * runs at 00:00 on day 1 of every month, the same as @monthly. Cron has no portable way to say "last day of the month"; the usual trick is to run on days 28 through 31 and exit unless tomorrow is the 1st.',
    uses: [
      'Monthly invoices and statements',
      'Resetting usage quotas',
      'Monthly reports and data exports',
    ],
  },
  'every-quarter': {
    intro:
      'The */3 in the month field steps from January, so this runs at 00:00 on 1 January, 1 April, 1 July and 1 October: the first day of each calendar quarter. Write 0 0 1 1,4,7,10 * if you want the months spelled out.',
    uses: [
      'Quarterly reports',
      'Rotating long-lived keys or credentials',
      'Archiving old data each quarter',
    ],
  },
  'once-a-year': {
    intro:
      '0 0 1 1 * runs at 00:00 on 1 January, once a year; @yearly and @annually mean the same. A job that runs this rarely is easy to forget, so alert when it does not run rather than trusting it will.',
    uses: [
      'Yearly archiving and data retention',
      'Resetting annual counters or allowances',
      'Year-end reports',
    ],
  },
};

export function cronPageContent(page: CronExpressionPage): CronPageContent {
  const content = CRON_PAGE_CONTENT[page.slug];
  if (!content) throw new Error(`cron page ${page.slug} has no content`);
  return content;
}

/** Other pages in the same group first, then neighbours, four in all. */
export function relatedCronPages(page: CronExpressionPage): CronExpressionPage[] {
  const index = CRON_PAGES.indexOf(page);
  return [...CRON_PAGES]
    .filter((other) => other !== page)
    .sort(
      (a, b) =>
        Number(b.group === page.group) - Number(a.group === page.group) ||
        Math.abs(CRON_PAGES.indexOf(a) - index) - Math.abs(CRON_PAGES.indexOf(b) - index)
    )
    .slice(0, 4);
}

/**
 * Cron articles worth reading next. Titles are copied rather than imported:
 * the article registry is several hundred kilobytes and the tool must stay
 * light. A test checks they still match.
 */
export const CRON_ARTICLES = [
  {
    slug: 'why-cron-job-did-not-run',
    title: 'Why didn’t my cron job run? Find skipped, late and failed runs',
  },
  {
    slug: 'prevent-overlapping-cron-jobs',
    title: 'How to stop cron jobs from overlapping without Redis',
  },
  {
    slug: 'alert-when-cron-job-stops-running',
    title: 'How to get alerted when a cron job silently stops running',
  },
  {
    slug: 'run-script-on-schedule-cron-hosting-compared',
    title:
      'Cron job hosting in 2026: GitHub Actions vs Cloudflare Workers vs Vercel vs Render vs Railway',
  },
] as const;

/** Questions the tool page answers; the expression pages reuse two of them. */
export const CRON_TOOL_FAQ: readonly FaqEntry[] = [
  {
    question: 'What are the five fields of a cron expression?',
    answer:
      'Minute (0–59), hour (0–23), day of month (1–31), month (1–12 or JAN–DEC) and day of week (0–6 or SUN–SAT, with 0 as Sunday), separated by spaces. An asterisk matches every value, a comma lists values, a hyphen gives a range, and a slash steps through a range.',
  },
  {
    question: 'What time zone does a cron job run in?',
    answer:
      'Whatever the scheduler says. GitHub Actions, Vercel, Cloudflare, Render, Railway and Netlify read schedules in UTC; GitHub Actions, AWS, Google Cloud Scheduler, Kubernetes and Gregale let you set a zone. Linux cron uses the server’s local time.',
  },
  {
    question: 'What happens when both day of month and day of week are set?',
    answer:
      'The job runs on days that match either field, not only days that match both. 0 9 1 * 1 runs on the 1st of the month and on every Monday. Vercel rejects such schedules, and AWS needs one of the two fields to be ?.',
  },
  {
    question: 'Why does my cron job run at the wrong hour?',
    answer:
      'Usually because the scheduler reads the hour in UTC while you meant local time, or because daylight saving moved your local clock and the UTC schedule stayed put. Set the schedule’s time zone where the platform allows it, and compare the next run times in UTC and in your zone.',
  },
];

function parsedExpression(expression: string) {
  const result = parseCron(expression);
  if (!result.ok) throw new Error(`cron page ${expression}: ${result.error}`);
  return result.cron;
}

/** Expression-specific questions so every cron page carries distinct Q&A. */
export function cronPageFaq(page: CronExpressionPage): FaqEntry[] {
  const cron = parsedExpression(page.expression);
  const daily = runsPerDay(cron);
  const gap = shortestGapMinutes(cron);
  const fields = fieldBreakdown(cron)
    .map((field) => `${field.label.toLowerCase()}: ${field.meaning}`)
    .join('; ');
  const aws = awsCron(cron);
  const cf = cloudflareCron(cron);
  const num = numericCron(cron);

  const cadenceAnswer =
    daily !== undefined
      ? `On days it matches, ${page.expression} fires ${daily} ${daily === 1 ? 'time' : 'times'} per day${gap !== undefined ? ` (shortest interval: ${gap} ${gap === 1 ? 'minute' : 'minutes'})` : ''}. Field breakdown — ${fields}.`
      : `Field breakdown for ${page.expression} — ${fields}.`;

  const awsText =
    'expression' in aws
      ? `AWS EventBridge Scheduler writes it in six fields as ${aws.expression}.`
      : aws.reason;
  const cfText =
    cf === page.expression
      ? `Cloudflare Workers accepts ${cf} directly.`
      : `Cloudflare Workers uses weekday names (${cf}) because its week starts on Sunday = 1.`;
  const numericText = num !== page.expression ? ` Standard numeric five-field form: ${num}.` : '';

  return [
    {
      question: `What does ${page.expression} mean in cron?`,
      answer: `${describeCron(cron)}. ${cronPageContent(page).intro}`,
    },
    {
      question: `How often does ${page.expression} run?`,
      answer: cadenceAnswer,
    },
    {
      question: `How do you write ${page.expression} for AWS EventBridge and Cloudflare Workers?`,
      answer: `${awsText} ${cfText}${numericText}`,
    },
  ];
}
