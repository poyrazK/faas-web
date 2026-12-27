import type { FeatureVendors } from './feature-vendors.ts';

/**
 * Dated vendor sections for the product pages in `platform-features.ts`.
 * Same rules as `feature-vendors.ts`: each row restates the vendor's own page
 * as read on `checkedOn`.
 *
 * Loaded by `scripts/prerender.mjs` with plain Node: no JSX, no `?raw`.
 */
const CHECKED_ON = '2026-12-26';

export const PLATFORM_FEATURE_VENDORS: Readonly<Record<string, FeatureVendors>> = {
  'tested-backups': {
    heading: 'How Render, Railway, Heroku, Supabase and AWS let you test a backup',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Render',
        approach:
          'A paid database goes back to a moment in the last 3 days, or 7 days on Pro and higher. The restore makes a new database, and you look at it yourself before you use it.',
      },
      {
        platform: 'Railway',
        approach:
          'Backups of a volume run each day, week or month and are kept for 6, 27 or 89 days. You restore one when you need it.',
      },
      {
        platform: 'Heroku',
        approach:
          'You can plan a backup for each day. A command restores one into a database that you name.',
      },
      {
        platform: 'Supabase',
        approach:
          'One backup a day, kept for 7 days on Pro, 14 on Team and up to 30 on Enterprise. Going back to a moment is an add-on.',
      },
      {
        platform: 'AWS Backup',
        approach:
          'Restore testing runs on a schedule and deletes what it restored. A check of the data is optional, and you write it yourself.',
      },
      {
        platform: 'Gregale',
        approach:
          'A drill on a schedule restores a moment, looks for the rows you named, deletes the copy and can send an email when something is wrong.',
      },
    ],
    sources: [
      { label: 'Render Postgres backups', url: 'https://render.com/docs/postgresql-backups' },
      { label: 'Railway backups', url: 'https://docs.railway.com/reference/backups' },
      {
        label: 'Heroku Postgres backups',
        url: 'https://devcenter.heroku.com/articles/heroku-postgres-backups',
      },
      { label: 'Supabase backups', url: 'https://supabase.com/docs/guides/platform/backups' },
      {
        label: 'AWS Backup restore testing',
        url: 'https://docs.aws.amazon.com/aws-backup/latest/devguide/restore-testing.html',
      },
    ],
  },
  'private-services': {
    heading: 'How Render, Railway, Fly.io, Heroku and Cloud Run keep a service private',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Render',
        approach:
          'A private service has no public address. Your other services in the same region reach it over the private network.',
      },
      {
        platform: 'Railway',
        approach:
          'Services in one environment reach each other by an internal name. Each environment has its own network.',
      },
      {
        platform: 'Fly.io',
        approach:
          'All apps of one organization share a private network and find each other by a name that ends in .internal.',
      },
      {
        platform: 'Heroku',
        approach:
          'Internal routing hides an app from the internet. It works only for apps in a Private Space.',
      },
      {
        platform: 'Cloud Run',
        approach:
          'You give the calling service a role on the other one, and its code sends a signed token with each request.',
      },
      {
        platform: 'Gregale',
        approach:
          'A service without a public port is private. Your apps call it by name, and you may limit each of them to methods and paths. The code sends no token.',
      },
    ],
    sources: [
      { label: 'Render private network', url: 'https://render.com/docs/private-network' },
      {
        label: 'Railway private networking',
        url: 'https://docs.railway.com/reference/private-networking',
      },
      {
        label: 'Fly.io private networking',
        url: 'https://fly.io/docs/networking/private-networking/',
      },
      {
        label: 'Heroku internal routing',
        url: 'https://devcenter.heroku.com/articles/internal-routing',
      },
      {
        label: 'Cloud Run service to service',
        url: 'https://docs.cloud.google.com/run/docs/authenticating/service-to-service',
      },
    ],
  },
  'docker-images': {
    heading: 'How Render, Railway, Heroku, Fly.io and Cloud Run run your image',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Render',
        approach:
          'Runs an image by tag or digest, for amd64, up to 10 GB. When a tag moves, the service keeps the old image until you deploy again.',
      },
      {
        platform: 'Railway',
        approach:
          'Runs images from Docker Hub, GitHub, GitLab and Quay. Private registries need the Pro plan. It can update an image by itself on a schedule you set.',
      },
      {
        platform: 'Heroku',
        approach:
          'You push the image to Heroku’s own registry and release it with a second command. Images for amd64 only.',
      },
      {
        platform: 'Fly.io',
        approach:
          'Name the image in fly.toml. There is no build, and it starts as it is on Fly Machines.',
      },
      {
        platform: 'Cloud Run',
        approach:
          'Each revision keeps the exact image that the tag pointed to when you deployed, even when the tag moves later.',
      },
      {
        platform: 'Gregale',
        approach:
          'Fetches the image, starts it and waits for an answer before any visitor reaches it. Each copy runs in its own virtual machine.',
      },
    ],
    sources: [
      { label: 'Render: deploy an image', url: 'https://render.com/docs/deploying-an-image' },
      { label: 'Railway services', url: 'https://docs.railway.com/guides/services' },
      {
        label: 'Heroku container registry',
        url: 'https://devcenter.heroku.com/articles/container-registry-and-runtime',
      },
      {
        label: 'Fly.io configuration',
        url: 'https://fly.io/docs/reference/configuration/',
      },
      { label: 'Cloud Run deploying', url: 'https://docs.cloud.google.com/run/docs/deploying' },
    ],
  },
  events: {
    heading: 'How EventBridge, Inngest, Vercel and Cloudflare tell several apps',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Amazon EventBridge',
        approach:
          'Rules send an event to AWS services and web addresses. It tries for up to 24 hours and 185 times. After that the event is dropped, unless you connected a queue for failed events.',
      },
      {
        platform: 'Inngest',
        approach:
          'Your code sends an event, and each function that listens to it starts its own run. The functions stay in your app, on the host you use.',
      },
      {
        platform: 'Vercel Queues',
        approach:
          'In beta on every plan. A topic can have several groups of consumers, and each group gets every message.',
      },
      {
        platform: 'Cloudflare Queues',
        approach:
          'A queue has one active consumer, so a message goes to one Worker. It can arrive more than once.',
      },
      {
        platform: 'Gregale',
        approach:
          'An app lists the events it wants in its own config. Each app gets its own delivery with its own tries, and the event wakes an app that sleeps.',
      },
    ],
    sources: [
      {
        label: 'EventBridge retry policy',
        url: 'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-rule-retry-policy.html',
      },
      {
        label: 'Inngest event triggers',
        url: 'https://www.inngest.com/docs/features/events-triggers',
      },
      { label: 'Vercel Queues', url: 'https://vercel.com/docs/queues' },
      {
        label: 'How Cloudflare Queues works',
        url: 'https://developers.cloudflare.com/queues/reference/how-queues-works/',
      },
    ],
  },
  'front-door-rules': {
    heading: 'How Render, Vercel, Netlify, Heroku and Cloudflare redirect and close pages',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Render',
        approach:
          'Redirect rules are for static sites. Maintenance mode closes a whole paid web service and answers with 503.',
      },
      {
        platform: 'Vercel',
        approach:
          'Redirects in the config need a new deployment. Bulk redirects, on Pro and Enterprise, and firewall rules can change without one.',
      },
      {
        platform: 'Netlify',
        approach: 'Redirects live in a file of your site. They change when you deploy again.',
      },
      {
        platform: 'Heroku',
        approach:
          'Maintenance mode closes the whole app and can show a page of your own. Redirects are the work of your code.',
      },
      {
        platform: 'Cloudflare',
        approach: 'Bulk redirects hold long lists of old and new links in front of any host.',
      },
      {
        platform: 'Gregale',
        approach:
          'A rule for one path or a whole domain, active after about a second. A maintenance rule can end by itself, and the app does not wake for either.',
      },
    ],
    sources: [
      { label: 'Render redirects', url: 'https://render.com/docs/redirects-rewrites' },
      { label: 'Render maintenance mode', url: 'https://render.com/docs/maintenance-mode' },
      {
        label: 'Vercel bulk redirects',
        url: 'https://vercel.com/docs/redirects/bulk-redirects',
      },
      {
        label: 'Netlify redirects',
        url: 'https://docs.netlify.com/manage/routing/redirects/overview/',
      },
      {
        label: 'Heroku maintenance mode',
        url: 'https://devcenter.heroku.com/articles/maintenance-mode',
      },
      {
        label: 'Cloudflare bulk redirects',
        url: 'https://developers.cloudflare.com/rules/url-forwarding/bulk-redirects/',
      },
    ],
  },
  'row-history': {
    heading: 'How Rails, Django, Supabase and Postgres itself record who changed a row',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'PaperTrail',
        approach:
          'A library for Rails. It keeps a version for each change that goes through a model and can bring an old version back.',
      },
      {
        platform: 'pgAudit',
        approach:
          'A Postgres extension that writes SQL commands to the server log. It is made for auditors. There is no undo.',
      },
      {
        platform: 'django-simple-history',
        approach:
          'A library for Django. It stores each version of a model with the user who changed it, and the admin pages can go back to an older one.',
      },
      {
        platform: 'Supabase',
        approach:
          'A guide with triggers that copy the old and new row into one audit table. You turn it on for each table and read it with SQL.',
      },
      {
        platform: 'Gregale',
        approach:
          'One command for each table. Every change is kept with the person, and a change, a request or a whole job can be undone.',
      },
    ],
    sources: [
      { label: 'PaperTrail', url: 'https://github.com/paper-trail-gem/paper_trail' },
      { label: 'pgAudit', url: 'https://github.com/pgaudit/pgaudit' },
      {
        label: 'django-simple-history',
        url: 'https://django-simple-history.readthedocs.io/en/latest/',
      },
      {
        label: 'Supabase: Postgres auditing with triggers',
        url: 'https://supabase.com/blog/postgres-audit',
      },
    ],
  },
  'vector-search': {
    heading: 'How Pinecone, Algolia, Cloudflare and Supabase search by meaning',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Pinecone',
        approach:
          'A database only for this kind of search. There is a free plan, Builder costs $20 a month and Standard starts at $50 a month. Your texts stay in your own database, and you copy the changes.',
      },
      {
        platform: 'Algolia',
        approach:
          'A search service for shops and sites. The Grow plan has 10,000 searches a month at no charge and costs $0.50 for each 1,000 after that. Search by meaning is part of a larger plan.',
      },
      {
        platform: 'Cloudflare Vectorize',
        approach:
          'A vector index for Workers, with up to 20 million entries. You pay for the numbers that are stored and compared. The text stays in another database.',
      },
      {
        platform: 'Supabase',
        approach:
          'Vector columns in its Postgres, with client libraries for Python and JavaScript.',
      },
      {
        platform: 'Gregale',
        approach:
          'Vector columns in the managed Postgres of your app. The search is a normal query, or one command when you use the Data API.',
      },
    ],
    sources: [
      { label: 'Pinecone pricing', url: 'https://www.pinecone.io/pricing/' },
      { label: 'Algolia pricing', url: 'https://www.algolia.com/pricing' },
      {
        label: 'Cloudflare Vectorize pricing',
        url: 'https://developers.cloudflare.com/vectorize/platform/pricing/',
      },
      {
        label: 'Cloudflare Vectorize limits',
        url: 'https://developers.cloudflare.com/vectorize/platform/limits/',
      },
      { label: 'Supabase AI and vectors', url: 'https://supabase.com/docs/guides/ai' },
    ],
  },
  'one-off-commands': {
    heading: 'How Heroku, Render, Railway, Fly.io and Cloud Run run one command',
    checkedOn: CHECKED_ON,
    rows: [
      {
        platform: 'Heroku',
        approach:
          'heroku run starts a new dyno with your live code. It may work for up to 24 hours.',
      },
      {
        platform: 'Render',
        approach:
          'A one-off job uses the last build and the settings of a service. You start it over the API, and it ends after 30 days at the latest.',
      },
      {
        platform: 'Railway',
        approach: 'railway ssh runs a command inside the container that serves your visitors.',
      },
      {
        platform: 'Fly.io',
        approach: 'fly ssh console runs a command on a Machine that is already started.',
      },
      {
        platform: 'Cloud Run',
        approach:
          'A job is its own thing with an image and settings. One task may run for up to 168 hours.',
      },
      {
        platform: 'Gregale',
        approach:
          'gregale app exec starts a fresh machine from the live version, for up to one hour, and keeps a record of what ran.',
      },
    ],
    sources: [
      {
        label: 'Heroku one-off dynos',
        url: 'https://devcenter.heroku.com/articles/one-off-dynos',
      },
      { label: 'Render one-off jobs', url: 'https://render.com/docs/one-off-jobs' },
      { label: 'Railway ssh', url: 'https://docs.railway.com/cli/ssh' },
      { label: 'Fly.io ssh console', url: 'https://fly.io/docs/flyctl/ssh-console/' },
      { label: 'Cloud Run jobs', url: 'https://docs.cloud.google.com/run/docs/create-jobs' },
    ],
  },
};
