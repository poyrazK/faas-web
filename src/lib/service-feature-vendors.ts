import type { FeatureVendors } from './feature-vendors.ts';

/**
 * Dated vendor sections for the product pages in `service-features.ts`.
 * Same rules as `feature-vendors.ts`: each row restates the vendor's own page
 * as read on `checkedOn`.
 *
 * Loaded by `scripts/prerender.mjs` with plain Node: no JSX, no `?raw`.
 */
const CHECKED_ON = '2026-12-26';

export const SERVICE_FEATURE_VENDORS: Readonly<Record<string, FeatureVendors>> = {
  deployments: {
    heading: 'How Render, Railway, Vercel, Heroku and Fly.io deploy from GitHub',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Render',
        approach:
          'Deploys every push to the linked branch. The old instance keeps answering until the new one is healthy, then all traffic moves.',
      },
      {
        platform: 'Railway',
        approach:
          'Deploys new commits on the connected branch. It can wait until your GitHub checks have passed.',
      },
      {
        platform: 'Vercel',
        approach:
          'Builds each push. The production branch updates production, and other branches get their own preview address.',
      },
      {
        platform: 'Heroku',
        approach:
          'Builds and releases pushes to a branch you choose. An option holds the deploy until the commit’s checks are green.',
      },
      {
        platform: 'Fly.io',
        approach:
          'You add a GitHub Actions workflow that runs its deploy command, and store a deploy token in the repository’s secrets.',
      },
      {
        platform: 'Gregale',
        approach:
          'Deploys each push to the connected branch, after your checks if you want, and moves visitors in steps. A folder deploys with one command, without a repository.',
      },
    ],
    sources: [
      { label: 'Render: GitHub', url: 'https://render.com/docs/github' },
      { label: 'Render deploys', url: 'https://render.com/docs/deploys' },
      {
        label: 'Railway: GitHub autodeploys',
        url: 'https://docs.railway.com/deployments/github-autodeploys',
      },
      { label: 'Vercel: Git', url: 'https://vercel.com/docs/git' },
      {
        label: 'Heroku: GitHub integration',
        url: 'https://devcenter.heroku.com/articles/github-integration',
      },
      {
        label: 'Fly.io: GitHub Actions',
        url: 'https://fly.io/docs/launch/continuous-deployment-with-github-actions/',
      },
    ],
  },
  functions: {
    heading: 'How AWS Lambda, Cloudflare Workers, Vercel and Supabase run a function',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'AWS Lambda',
        approach:
          'A function URL gives one function its own HTTPS address. The code with its libraries can be 250 MB, or larger as a container image.',
      },
      {
        platform: 'Cloudflare Workers',
        approach:
          'Each Worker has 128 MB of memory. A request gets 10 ms of processor time on the free plan and up to 5 minutes on the paid one.',
      },
      {
        platform: 'Vercel Functions',
        approach:
          'A call can last 300 seconds on Hobby and 800 on Pro. Memory goes up to 2 GB on Hobby and 4 GB on Pro.',
      },
      {
        platform: 'Supabase Edge Functions',
        approach:
          'A worker has 256 MB of memory and 2 seconds of processor time, and stays up for 150 seconds on Free or 400 on paid plans.',
      },
      {
        platform: 'Gregale',
        approach:
          'Each function runs in its own virtual machine with the memory of your plan, up to 2 GB, for as long as 15 minutes on Scale. Several can share one address.',
      },
    ],
    sources: [
      {
        label: 'AWS Lambda quotas',
        url: 'https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html',
      },
      {
        label: 'AWS Lambda function URLs',
        url: 'https://docs.aws.amazon.com/lambda/latest/dg/urls-configuration.html',
      },
      {
        label: 'Cloudflare Workers limits',
        url: 'https://developers.cloudflare.com/workers/platform/limits/',
      },
      {
        label: 'Vercel Functions limits',
        url: 'https://vercel.com/docs/functions/limitations',
      },
      {
        label: 'Supabase Edge Functions limits',
        url: 'https://supabase.com/docs/guides/functions/limits',
      },
    ],
  },
  autoscaling: {
    heading: 'How Render, Railway, Heroku, Fly.io and Cloud Run add copies',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Render',
        approach:
          'Scales between a minimum and a maximum on processor or memory use. It needs a Pro workspace, and waits a few minutes before it scales down.',
      },
      {
        platform: 'Railway',
        approach:
          'One copy can grow up to the limits of your plan by itself. You add more copies by hand.',
      },
      {
        platform: 'Heroku',
        approach:
          'Offers autoscaling for its Performance, Private and Shield dynos. For other sizes the docs point to add-ons.',
      },
      {
        platform: 'Fly.io',
        approach:
          'Its proxy starts and stops Machines by the load you allow for each. To scale on another number, you run an autoscaler app next to yours.',
      },
      {
        platform: 'Google Cloud Run',
        approach:
          'Adds instances when processor use or open requests pass a target, 60% by default. You can set a maximum.',
      },
      {
        platform: 'Gregale',
        approach:
          'Adds copies when requests per second for one copy pass your number, from Hobby up, and goes back to none when nobody calls.',
      },
    ],
    sources: [
      { label: 'Render scaling', url: 'https://render.com/docs/scaling' },
      { label: 'Railway scaling', url: 'https://docs.railway.com/deployments/scaling' },
      { label: 'Heroku scaling', url: 'https://devcenter.heroku.com/articles/scaling' },
      {
        label: 'Fly.io autostop and autostart',
        url: 'https://fly.io/docs/launch/autostop-autostart/',
      },
      {
        label: 'Fly.io autoscaling by metric',
        url: 'https://fly.io/docs/launch/autoscale-by-metric/',
      },
      {
        label: 'Cloud Run autoscaling',
        url: 'https://docs.cloud.google.com/run/docs/about-instance-autoscaling',
      },
    ],
  },
  'response-cache': {
    heading: 'How Cloudflare, Vercel, Render, Railway and Netlify cache an answer',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Cloudflare',
        approach:
          'Decides by file type. HTML and JSON are not cached until you add a cache rule for them.',
      },
      {
        platform: 'Vercel',
        approach:
          'Caches a GET answer when its headers allow it. A request with an Authorization header is left out.',
      },
      {
        platform: 'Render',
        approach:
          'You turn on an edge cache for a web service. It starts with common static files, and a successful deploy empties it.',
      },
      {
        platform: 'Railway',
        approach:
          'Has a CDN on every plan that you turn on for each service. A cookie in the request does not stop it from caching.',
      },
      {
        platform: 'Netlify',
        approach:
          'Your function sets the cache headers. One of them keeps the copy in a store that its other locations can use.',
      },
      {
        platform: 'Gregale',
        approach:
          'One command for each route, with no change in the code. The copy answers while the app sleeps, and requests with cookies go to the app.',
      },
    ],
    sources: [
      {
        label: 'Cloudflare default cache behavior',
        url: 'https://developers.cloudflare.com/cache/concepts/default-cache-behavior/',
      },
      { label: 'Vercel CDN cache', url: 'https://vercel.com/docs/caching/cdn-cache' },
      { label: 'Render edge caching', url: 'https://render.com/docs/web-service-caching' },
      { label: 'Railway CDN', url: 'https://docs.railway.com/networking/cdn' },
      {
        label: 'Netlify caching',
        url: 'https://docs.netlify.com/build/caching/caching-overview/',
      },
    ],
  },
  'internal-tools': {
    heading: 'How Vercel, Render, Netlify, Cloudflare and Retool close an app',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Vercel',
        approach:
          'A password costs $20 a month for each project on Pro and is not available on Hobby. The free protection covers previews, not the production domain.',
      },
      {
        platform: 'Render',
        approach:
          'Network rules for a web service need a Scale or Enterprise workspace. Everyone else gets a 403.',
      },
      {
        platform: 'Netlify',
        approach:
          'One shared password for the whole site from Pro. All password and team login options come with Enterprise.',
      },
      {
        platform: 'Cloudflare Access',
        approach:
          'A login page in front of an app on a domain that you run through Cloudflare. People sign in with your identity provider.',
      },
      {
        platform: 'Retool',
        approach:
          'You build the tool in its editor instead of hosting your own code. It charges for each builder and each internal user.',
      },
      {
        platform: 'Gregale',
        approach:
          'New apps on paid plans start closed. A shared password or a list of networks is part of Pro and Scale, for every app, with no extra fee.',
      },
    ],
    sources: [
      {
        label: 'Vercel password protection',
        url: 'https://vercel.com/docs/deployment-protection/methods-to-protect-deployments/password-protection',
      },
      {
        label: 'Vercel deployment protection',
        url: 'https://vercel.com/docs/deployment-protection',
      },
      { label: 'Render inbound IP rules', url: 'https://render.com/docs/inbound-ip-rules' },
      {
        label: 'Netlify password protection',
        url: 'https://docs.netlify.com/manage/security/secure-access-to-sites/password-protection/',
      },
      {
        label: 'Cloudflare Access',
        url: 'https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/',
      },
      { label: 'Retool pricing', url: 'https://retool.com/pricing' },
      {
        label: 'RedAccess study of open AI-built apps, May 2026',
        url: 'https://securityboulevard.com/2026/05/thousands-of-vibe-coded-apps-exposing-corporate-personal-data-redaccess/',
      },
    ],
  },
  'gradual-releases': {
    heading: 'How Cloud Run, Vercel, Cloudflare Workers, Render and Heroku move visitors',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Google Cloud Run',
        approach:
          'A revision can start with no traffic and its own link. You then move traffic between revisions by percentage.',
      },
      {
        platform: 'Vercel',
        approach:
          'Moves visitors to a release in stages. Pro teams can use it for one project, and Enterprise limits are agreed with you.',
      },
      {
        platform: 'Cloudflare Workers',
        approach:
          'Splits traffic between two versions by percentage. Two requests from one person can meet different versions unless you send a key.',
      },
      {
        platform: 'Render',
        approach:
          'The old instance answers until the new one is healthy. After that, the new one gets all incoming traffic.',
      },
      {
        platform: 'Heroku',
        approach:
          'With preboot, new dynos start next to the old ones. All requests move together about three minutes after the deploy.',
      },
      {
        platform: 'Gregale',
        approach:
          'Moves visitors in steps by default on every plan. You can also start at zero, set any percentage and keep each customer on one version.',
      },
    ],
    sources: [
      {
        label: 'Cloud Run: gradual rollouts',
        url: 'https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration',
      },
      { label: 'Vercel Rolling Releases', url: 'https://vercel.com/docs/rolling-releases' },
      {
        label: 'Cloudflare gradual deployments',
        url: 'https://developers.cloudflare.com/workers/configuration/versions-and-deployments/gradual-deployments/',
      },
      { label: 'Render deploys', url: 'https://render.com/docs/deploys' },
      { label: 'Heroku preboot', url: 'https://devcenter.heroku.com/articles/preboot' },
    ],
  },
  environments: {
    heading: 'How Railway, Render, Vercel, Heroku and Fly.io do staging',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Railway',
        approach:
          'Copies an environment with its services, variables and settings. You review the changes before anything is deployed.',
      },
      {
        platform: 'Render',
        approach:
          'A project groups services by environment, and you add each version’s services to it. Hobby workspaces can have two for each project.',
      },
      {
        platform: 'Vercel',
        approach:
          'Every project has production, preview and local. One of your own, such as staging, needs Pro or Enterprise.',
      },
      {
        platform: 'Heroku',
        approach:
          'Staging and production are separate apps in a pipeline. The pipeline passes the build along. Settings and add-ons stay with each app.',
      },
      {
        platform: 'Fly.io',
        approach:
          'The docs suggest a second organization for staging, with its own apps, members and configuration files.',
      },
      {
        platform: 'Gregale',
        approach:
          'One command copies production’s services and settings into staging. A short-lived copy reuses the build and removes itself.',
      },
    ],
    sources: [
      { label: 'Railway environments', url: 'https://docs.railway.com/environments' },
      { label: 'Render projects', url: 'https://render.com/docs/projects' },
      {
        label: 'Vercel environments',
        url: 'https://vercel.com/docs/deployments/environments',
      },
      { label: 'Heroku pipelines', url: 'https://devcenter.heroku.com/articles/pipelines' },
      {
        label: 'Fly.io: staging and production',
        url: 'https://fly.io/docs/blueprints/staging-prod-isolation/',
      },
    ],
  },
  'metrics-and-logs': {
    heading: 'How Render, Railway, Fly.io, Heroku and Vercel show what your app does',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Render',
        approach:
          'Graphs for processor, memory and requests, kept for 7 days on Hobby, 14 on Pro and 30 on Scale. Response times need Pro.',
      },
      {
        platform: 'Railway',
        approach:
          'Graphs for up to 30 days. Logs stay 7 days on Hobby and 30 on Pro. There is no setting to forward them, so you run a log forwarder.',
      },
      {
        platform: 'Fly.io',
        approach:
          'Prometheus and Grafana are included, with about 15 days of data. To send logs elsewhere, you run its log shipper as an app.',
      },
      {
        platform: 'Heroku',
        approach:
          'Response times, requests and memory for each app, but not on Eco dynos. Log drains send lines to a syslog or HTTPS address.',
      },
      {
        platform: 'Vercel',
        approach: 'Drains forward logs from Pro and Enterprise teams, for $0.50 per GB on Pro.',
      },
      {
        platform: 'Gregale',
        approach:
          'Requests, response times and errors from Hobby up, with nothing to install. Logs stay up to 90 days and can be forwarded with the release on each line.',
      },
    ],
    sources: [
      { label: 'Render metrics', url: 'https://render.com/docs/service-metrics' },
      {
        label: 'Railway metrics',
        url: 'https://docs.railway.com/observability/metrics',
      },
      { label: 'Railway logs', url: 'https://docs.railway.com/observability/logs' },
      { label: 'Fly.io metrics', url: 'https://fly.io/docs/monitoring/metrics/' },
      { label: 'Fly.io log export', url: 'https://fly.io/docs/monitoring/exporting-logs/' },
      { label: 'Heroku metrics', url: 'https://devcenter.heroku.com/articles/metrics' },
      { label: 'Heroku log drains', url: 'https://devcenter.heroku.com/articles/log-drains' },
      { label: 'Vercel drains', url: 'https://vercel.com/docs/drains' },
    ],
  },
  'release-debugging': {
    heading: 'How Sentry, New Relic, Cloud Run, Heroku and Railway point at a release',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Sentry',
        approach:
          'Opens an issue when an endpoint’s slowest 5% get slower over time, with an estimate of when it began. Your app sends it the data.',
      },
      {
        platform: 'New Relic',
        approach:
          'Shows deployments and other changes on a timeline, so you can compare performance before and after one.',
      },
      {
        platform: 'Google Cloud Run',
        approach:
          'Records its metrics for each revision in Cloud Monitoring, where you can group and chart them.',
      },
      {
        platform: 'Heroku',
        approach:
          'Alerts when the slowest 5% or the share of failed requests passes a limit you set, on Standard and Performance dynos.',
      },
      {
        platform: 'Railway',
        approach:
          'Marks the start of each deployment on the graphs of a service. You compare the two sides by eye.',
      },
      {
        platform: 'Gregale',
        approach:
          'Compares every route with the release before it, every five minutes, and lists the ones that got slower or fail more. Nothing to install.',
      },
    ],
    sources: [
      {
        label: 'Sentry: endpoint regressions',
        url: 'https://docs.sentry.io/product/issues/issue-details/performance-issues/endpoint-regressions/',
      },
      {
        label: 'New Relic change tracking',
        url: 'https://docs.newrelic.com/docs/change-tracking/change-tracking-introduction/',
      },
      {
        label: 'Cloud Run monitoring',
        url: 'https://docs.cloud.google.com/run/docs/monitoring',
      },
      { label: 'Heroku metrics', url: 'https://devcenter.heroku.com/articles/metrics' },
      {
        label: 'Railway metrics',
        url: 'https://docs.railway.com/observability/metrics',
      },
    ],
  },
};
