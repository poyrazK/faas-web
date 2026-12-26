import type { FeatureVendors } from './feature-vendors.ts';

/**
 * Dated vendor sections for the product pages in `work-features.ts`.
 * Same rules as `feature-vendors.ts`: each row restates the vendor's own page
 * as read on `checkedOn`.
 *
 * Loaded by `scripts/prerender.mjs` with plain Node: no JSX, no `?raw`.
 */
const CHECKED_ON = '2026-12-26';

export const WORK_FEATURE_VENDORS: Readonly<Record<string, FeatureVendors>> = {
  'product-analytics': {
    heading: 'How PostHog, Mixpanel, Amplitude and Vercel count what people do',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'PostHog',
        approach:
          'Counts 1 million events a month at no charge and bills by use after that. Session recordings, surveys and error tracking are in the same product.',
      },
      {
        platform: 'Mixpanel',
        approach:
          'The free plan has 1 million events a month with funnels and retention, for any number of people in the team. The Growth plan starts with 2 million.',
      },
      {
        platform: 'Amplitude',
        approach:
          'The free plan has 2 million events a month and needs no card. Recordings, experiments and guides are part of it, with limits.',
      },
      {
        platform: 'Vercel Web Analytics',
        approach:
          'Counts visits and pages. Your own events need Pro, where every 1,000 events cost $0.03 and are kept for 12 months.',
      },
      {
        platform: 'Gregale',
        approach:
          'Events come from the code of the app you host here, with the feature version each person saw. Funnels, retention and alerts are commands, without charts.',
      },
    ],
    sources: [
      { label: 'PostHog pricing', url: 'https://posthog.com/pricing' },
      { label: 'Mixpanel pricing', url: 'https://mixpanel.com/pricing/' },
      { label: 'Amplitude pricing', url: 'https://amplitude.com/pricing' },
      {
        label: 'Vercel Web Analytics limits and pricing',
        url: 'https://vercel.com/docs/analytics/limits-and-pricing',
      },
    ],
  },
  'background-work': {
    heading: 'How Netlify, Supabase, Render, Heroku and Vercel run work in the background',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Netlify',
        approach:
          'A background function answers at once and may run for 15 minutes. When it fails, Netlify tries again after one minute and once more two minutes later.',
      },
      {
        platform: 'Supabase',
        approach:
          'An Edge Function can go on after its answer until the worker reaches its limit: 150 seconds on Free, 400 seconds on paid plans.',
      },
      {
        platform: 'Render',
        approach:
          'A background worker is a service that runs all the time and reads from a queue you add, such as Render Key Value. Workflows run single tasks with retries.',
      },
      {
        platform: 'Heroku',
        approach:
          'A worker process runs next to the web process and takes jobs from a queue that you choose and connect, such as Redis.',
      },
      {
        platform: 'Vercel',
        approach:
          'Queues are in beta on every plan. A route puts a message in a topic, and a function handles it with retries. Repeated messages are possible.',
      },
      {
        platform: 'Gregale',
        approach:
          'Calls a route of your own app with the work, now or up to 365 days later, and wakes the app for it. Up to 25 tries and 15 minutes for each on Scale.',
      },
    ],
    sources: [
      {
        label: 'Netlify Background Functions',
        url: 'https://docs.netlify.com/build/functions/background-functions/',
      },
      {
        label: 'Supabase background tasks',
        url: 'https://supabase.com/docs/guides/functions/background-tasks',
      },
      {
        label: 'Supabase Edge Functions limits',
        url: 'https://supabase.com/docs/guides/functions/limits',
      },
      {
        label: 'Render background workers',
        url: 'https://render.com/docs/background-workers',
      },
      { label: 'Render Workflows', url: 'https://render.com/docs/workflows' },
      {
        label: 'Heroku background jobs',
        url: 'https://devcenter.heroku.com/articles/background-jobs-queueing',
      },
      { label: 'Vercel Queues', url: 'https://vercel.com/docs/queues' },
    ],
  },
  'failed-work': {
    heading: 'How Amazon SQS, Cloudflare, Sidekiq, Netlify and Inngest handle work that failed',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Amazon SQS',
        approach:
          'Moves a message to a second queue after the number of tries you set, once you have created and connected that queue. You can send the messages back later.',
      },
      {
        platform: 'Cloudflare Queues',
        approach:
          'Sends failed messages to a second queue when you name one. Without it, a message that used all its tries is deleted for good.',
      },
      {
        platform: 'Sidekiq',
        approach:
          'Tries a job 25 times over about three weeks, then moves it to a Dead set that holds 10,000 jobs for up to six months. You run them again from its web page.',
      },
      {
        platform: 'Netlify',
        approach:
          'Tries a failed background function twice more, after one minute and then after two. Its page describes no list of what still failed.',
      },
      {
        platform: 'Inngest',
        approach:
          'Runs failed functions again in bulk. You choose the function, the time range and the status, within the history your plan keeps.',
      },
      {
        platform: 'Gregale',
        approach:
          'Keeps every failed piece of work for 30 days with its data and error, without a second queue. One command runs one of them, or all, again.',
      },
    ],
    sources: [
      {
        label: 'Amazon SQS dead-letter queues',
        url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html',
      },
      {
        label: 'Cloudflare dead letter queues',
        url: 'https://developers.cloudflare.com/queues/configuration/dead-letter-queues/',
      },
      {
        label: 'Sidekiq error handling',
        url: 'https://github.com/sidekiq/sidekiq/wiki/Error-Handling',
      },
      {
        label: 'Netlify Background Functions',
        url: 'https://docs.netlify.com/build/functions/background-functions/',
      },
      {
        label: 'Inngest: replay runs in bulk',
        url: 'https://www.inngest.com/docs/platform/replay',
      },
    ],
  },
  'database-branches': {
    heading: 'How Supabase, Netlify, PlanetScale and Amazon Aurora copy a database for testing',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Supabase',
        approach:
          'A branch is a second project with its own database. It starts without your data by default. You add a file with test rows, or choose to include the data in the dashboard.',
      },
      {
        platform: 'Netlify',
        approach:
          'With Netlify Database, each deploy preview gets a branch with a copy of the production data from the moment the preview was created.',
      },
      {
        platform: 'PlanetScale',
        approach:
          'A normal branch of its MySQL product has only the tables. Copying the data too is a setting you turn on for the database first.',
      },
      {
        platform: 'Amazon Aurora',
        approach:
          'Clones a database cluster. Both use the same storage until one of them changes something, so the clone is ready faster than a real copy.',
      },
      {
        platform: 'Gregale',
        approach:
          'A branch has all the data from now or from an earlier moment, on Hobby and above. It was ready in 16 seconds in our run and can delete itself.',
      },
    ],
    sources: [
      {
        label: 'Supabase branching',
        url: 'https://supabase.com/docs/guides/deployment/branching',
      },
      {
        label: 'Netlify Database',
        url: 'https://docs.netlify.com/build/data-and-storage/netlify-database/',
      },
      {
        label: 'PlanetScale Data Branching',
        url: 'https://planetscale.com/docs/vitess/schema-changes/data-branching',
      },
      {
        label: 'Amazon Aurora cloning',
        url: 'https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Aurora.Managing.Clone.html',
      },
    ],
  },
  'costs-by-app': {
    heading: 'How Vercel, Railway, AWS, Heroku and Fly.io show where the money goes',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Vercel',
        approach:
          'The usage page and the command line group usage by project. A budget on Pro sends a message, and it stops the spending only if you turn on pausing.',
      },
      {
        platform: 'Railway',
        approach:
          'Its command line ranks projects by cost and splits one project by service. A hard limit takes all services in the workspace offline.',
      },
      {
        platform: 'AWS',
        approach:
          'You put tags on every resource and turn the tags on for billing. After that the cost report can be grouped by app or team.',
      },
      {
        platform: 'Heroku',
        approach:
          'The billing page shows the usage of the current month. It is updated each night, so it is right as of the day before.',
      },
      {
        platform: 'Fly.io',
        approach:
          'The dashboard shows the bill of the month so far. A spend alert sends an email at 90% and 100% of your amount and stops nothing.',
      },
      {
        platform: 'Gregale',
        approach:
          'Lists every app with its hours, and splits an app by release. An organization can group by project or person. Every paid plan starts with a spend limit.',
      },
    ],
    sources: [
      {
        label: 'Vercel usage',
        url: 'https://vercel.com/docs/pricing/manage-and-optimize-usage',
      },
      { label: 'Vercel Spend Management', url: 'https://vercel.com/docs/spend-management' },
      { label: 'Railway usage command', url: 'https://docs.railway.com/cli/usage' },
      { label: 'Railway cost control', url: 'https://docs.railway.com/pricing/cost-control' },
      {
        label: 'AWS cost allocation tags',
        url: 'https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html',
      },
      {
        label: 'Heroku usage and billing',
        url: 'https://devcenter.heroku.com/articles/usage-and-billing',
      },
      {
        label: 'Fly.io cost management',
        url: 'https://fly.io/docs/about/cost-management/',
      },
    ],
  },
};
