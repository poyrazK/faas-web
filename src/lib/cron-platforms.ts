import {
  awsCron,
  cloudflareCron,
  numericCron,
  runsPerDay,
  setsBothDayFields,
  shortestGapMinutes,
  type ParsedCron,
} from './cron-explain';

/**
 * How each scheduler takes a cron expression, checked against its own docs on
 * `CRON_PLATFORMS_CHECKED`. Every limit here is quoted from the platform's
 * documentation; a rule we could not find stated there is left out rather
 * than guessed.
 */
export const CRON_PLATFORMS_CHECKED = '2026-12-07';

export interface CronPlatform {
  id: string;
  name: string;
  docs: string;
  /** Time zone a schedule is read in, and how to change it. */
  timeZone: string;
  /** The rule that most often trips people up, in one line. */
  watch: string;
}

export const CRON_PLATFORMS: readonly CronPlatform[] = [
  {
    id: 'gregale',
    name: 'Gregale',
    docs: '/docs/crons',
    timeZone: 'UTC by default; --timezone or timezone: takes an IANA name',
    watch: 'Five fields only, no macros; one-minute granularity.',
  },
  {
    id: 'github',
    name: 'GitHub Actions',
    docs: 'https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows',
    timeZone: 'UTC by default; an optional timezone: key takes an IANA name',
    watch:
      'Runs at most every 5 minutes, can be late or dropped at busy times, and has no @daily-style macros.',
  },
  {
    id: 'kubernetes',
    name: 'Kubernetes CronJob',
    docs: 'https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/',
    timeZone: 'The controller manager’s local zone unless .spec.timeZone is set',
    watch: 'CRON_TZ= or TZ= inside the schedule is rejected; use .spec.timeZone.',
  },
  {
    id: 'vercel',
    name: 'Vercel Cron Jobs',
    docs: 'https://vercel.com/docs/schedules/cron-jobs',
    timeZone: 'Always UTC',
    watch:
      'No MON or JAN names, not both day fields at once, and Hobby plans run once a day within a ±59 minute window.',
  },
  {
    id: 'cloudflare',
    name: 'Cloudflare Workers',
    docs: 'https://developers.cloudflare.com/workers/configuration/cron-triggers/',
    timeZone: 'UTC',
    watch: 'Weekdays count from 1 = Sunday, so 1-5 means Sunday through Thursday.',
  },
  {
    id: 'aws',
    name: 'AWS EventBridge Scheduler',
    docs: 'https://docs.aws.amazon.com/scheduler/latest/UserGuide/schedule-types.html',
    timeZone: 'UTC by default; set a schedule time zone to change it',
    watch: 'Six fields with a year, and one of the two day fields must be ?.',
  },
  {
    id: 'google',
    name: 'Google Cloud Scheduler',
    docs: 'https://docs.cloud.google.com/scheduler/docs/configuring/cron-job-schedules',
    timeZone: 'UTC by default; set the job’s time zone to change it',
    watch: 'Standard five-field unix-cron.',
  },
  {
    id: 'railway',
    name: 'Railway',
    docs: 'https://docs.railway.com/cron-jobs',
    timeZone: 'UTC',
    watch: 'Runs must be at least 5 minutes apart, and a run is skipped while the last is going.',
  },
  {
    id: 'render',
    name: 'Render',
    docs: 'https://render.com/docs/cronjobs',
    timeZone: 'UTC',
    watch: 'One run at a time: the next waits for the current run to finish.',
  },
  {
    id: 'netlify',
    name: 'Netlify scheduled functions',
    docs: 'https://docs.netlify.com/build/functions/scheduled-functions/',
    timeZone: 'UTC',
    watch: 'Runs only on published deploys, with a 30-second execution limit.',
  },
  {
    id: 'heroku',
    name: 'Heroku Scheduler',
    docs: 'https://devcenter.heroku.com/articles/scheduler',
    timeZone: 'UTC',
    watch: 'Takes no cron expression: every 10 minutes, every hour or every day.',
  },
];

export type CronFit = 'ok' | 'rewritten' | 'limited' | 'unsupported';

export interface CronPlatformRow {
  platform: CronPlatform;
  fit: CronFit;
  /** The schedule as this platform takes it, in its own config file. */
  code?: string;
  notes: string[];
}

const byId = (id: string) => CRON_PLATFORMS.find((platform) => platform.id === id)!;

/** The schedule written for every platform, with what changes and why. */
export function cronPlatformRows(cron: ParsedCron): CronPlatformRow[] {
  const numeric = numericCron(cron);
  const plain = cron.input === numeric;
  const gap = shortestGapMinutes(cron) ?? Infinity;
  const rows: CronPlatformRow[] = [];

  // robfig/cron reads names but not macros, and day of week only up to 6.
  const has7 = cron.dayOfWeek.parts.some((part) => !part.any && part.end === 7);
  const gregaleExpression = cron.macro || has7 ? numeric : cron.input;
  rows.push({
    platform: byId('gregale'),
    fit: gregaleExpression === cron.input ? 'ok' : 'rewritten',
    code: `gregale cron create --app my-api --schedule "${gregaleExpression}" --path /jobs/run`,
    notes:
      gregaleExpression === cron.input ? [] : ['Written in the five-field form Gregale reads.'],
  });

  const githubNotes = plain ? [] : ['Written in the plain numeric form GitHub documents.'];
  if (gap < 5)
    githubNotes.push('GitHub runs a schedule at most every 5 minutes, so this runs less often.');
  rows.push({
    platform: byId('github'),
    fit: gap < 5 ? 'limited' : plain ? 'ok' : 'rewritten',
    code: `on:\n  schedule:\n    - cron: "${numeric}"`,
    notes: githubNotes,
  });

  // Kubernetes takes macros and names; only day-of-week 7 needs rewriting.
  const kubeExpression = has7 ? numeric : cron.input;
  rows.push({
    platform: byId('kubernetes'),
    fit: kubeExpression === cron.input ? 'ok' : 'rewritten',
    code: `spec:\n  schedule: "${kubeExpression}"\n  timeZone: "Etc/UTC"`,
    notes: [],
  });

  if (setsBothDayFields(cron)) {
    rows.push({
      platform: byId('vercel'),
      fit: 'unsupported',
      notes: ['Vercel rejects a schedule that sets both day of month and day of week.'],
    });
  } else {
    const notes = plain ? [] : ['Vercel takes no names or macros, so this is the numeric form.'];
    if (runsPerDay(cron) > 1) {
      notes.push('Runs more than once a day, so a Hobby plan rejects it at deploy; Pro runs it.');
    }
    rows.push({
      platform: byId('vercel'),
      fit: runsPerDay(cron) > 1 ? 'limited' : plain ? 'ok' : 'rewritten',
      code: `{\n  "crons": [{ "path": "/api/cron", "schedule": "${numeric}" }]\n}`,
      notes,
    });
  }

  const cloudflare = cloudflareCron(cron);
  rows.push({
    platform: byId('cloudflare'),
    fit: cloudflare === cron.input ? 'ok' : 'rewritten',
    code: `[triggers]\ncrons = ["${cloudflare}"]`,
    notes: cron.dayOfWeek.star
      ? []
      : ['Days of the week are written as names, because Cloudflare numbers Sunday as 1.'],
  });

  const aws = awsCron(cron);
  rows.push(
    'expression' in aws
      ? { platform: byId('aws'), fit: 'rewritten', code: aws.expression, notes: [] }
      : { platform: byId('aws'), fit: 'unsupported', notes: [aws.reason] }
  );

  rows.push({
    platform: byId('google'),
    fit: plain ? 'ok' : 'rewritten',
    code: numeric,
    notes: [],
  });

  rows.push(
    gap < 5
      ? {
          platform: byId('railway'),
          fit: 'unsupported',
          notes: [`Railway needs runs at least 5 minutes apart; this one has a ${gap}-minute gap.`],
        }
      : { platform: byId('railway'), fit: plain ? 'ok' : 'rewritten', code: numeric, notes: [] }
  );

  rows.push({
    platform: byId('render'),
    fit: plain ? 'ok' : 'rewritten',
    code: numeric,
    notes: [],
  });

  const netlifyExpression = cron.macro ?? numeric;
  rows.push({
    platform: byId('netlify'),
    fit: netlifyExpression === cron.input ? 'ok' : 'rewritten',
    code: `export const config = { schedule: "${netlifyExpression}" };`,
    notes: [],
  });

  rows.push({ platform: byId('heroku'), fit: 'unsupported', notes: [byId('heroku').watch] });
  return rows;
}
