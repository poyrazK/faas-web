import type { Feature } from './features.ts';

/**
 * Product pages under `/features/<slug>`: one per Gregale product, plus two
 * overview pages. Each opens with the problem, shows a dated production run
 * (`proof`), states its limits and says when another tool fits better.
 *
 * Every number in `proof` comes from a run we made on the date in `ranOn`.
 * Re-run it before changing a number.
 *
 * Loaded by `scripts/prerender.mjs` with plain Node: no JSX, no `?raw`.
 */
export const OVERVIEW_FEATURES: readonly Feature[] = [
  {
    slug: 'how-gregale-works',
    group: 'overview',
    category: 'Overview',
    maturity: 'GA',
    plans: 'Free, Hobby, Pro, Scale',
    title: 'How Gregale works',
    headline: 'From a Git push to a live URL, step by step',
    summary:
      'Gregale builds your code, starts it in its own virtual machine, checks it and then sends traffic. No Dockerfile, cluster or pipeline to write.',
    problem:
      'A small team that wants to ship an API first has to learn a build tool, a registry, a cluster, certificates and a deploy script. None of that is the product. Gregale takes the source code and does those steps, in an order you can follow in the terminal.',
    overview:
      'Run one command in your project, or connect the GitHub repository and push. Both take the same path: build, scan, start, check, then traffic.',
    publishedOn: '2026-12-25',
    updatedOn: '2026-12-25',
    codeTitle: 'Two ways to start a deploy',
    codeLanguage: 'bash',
    codeSnippet: `# From your machine
gregale deploy

# Or deploy every push to a branch
gregale github setup my-api --repo OWNER/REPO`,
    proof: {
      ranOn: '2026-12-25',
      intro:
        'We deployed a new Node.js API with one npm dependency and no Dockerfile. This is the stage list the CLI printed.',
      language: 'text',
      output: `✓  Source downloaded      0.3s
·  Dependencies restored  0.0s
✓  Image built            19.7s
✓  Security scan          0.0s
✓  Snapshot prepared      6.4s
✓  Readiness passed       0.0s

Total: 26.4s`,
      results: [
        { label: 'From the command to a checked, live URL', value: '33 seconds' },
        { label: 'Files we wrote for the platform', value: 'None' },
        { label: 'Rolling back a later bad release', value: '14.4 seconds' },
      ],
    },
    highlights: [
      {
        title: '1. Your code becomes an image',
        detail:
          'Gregale detects the language and start command, installs dependencies and builds. The build runs in a temporary virtual machine that is thrown away afterwards. If you have a Dockerfile, it uses that.',
      },
      {
        title: '2. The image is scanned',
        detail:
          'Every deploy gets a vulnerability report. If the scan finds a live credential, such as a Stripe key, the deploy stops.',
      },
      {
        title: '3. The app starts in its own virtual machine',
        detail:
          'Each app runs in a Firecracker microVM with its own kernel, not in a container next to other customers. Gregale checks that it answers before it gets a visitor.',
      },
      {
        title: '4. Traffic moves in steps',
        detail:
          'Under the default policy, a new version of a live app starts with 1% of requests. If it returns more errors than the old one, traffic goes back by itself.',
      },
      {
        title: '5. It sleeps when nobody calls',
        detail:
          'An idle app is saved to disk and stops using memory. The next request brings it back from that snapshot instead of starting from zero.',
      },
      {
        title: '6. The rest attaches by name',
        detail:
          'A database, bucket or cache is one more command. The app gets the address as an environment variable, so your code stays portable.',
      },
    ],
    comparison: [
      {
        capability: 'What you write first',
        typicalPaas: 'A Dockerfile or build settings, often a config file',
        gregale: 'Nothing for common languages; a file when you want control',
      },
      {
        capability: 'How a new version gets traffic',
        typicalPaas: 'Usually all requests move to it once it starts',
        gregale: 'In steps, with automatic return if errors rise',
      },
      {
        capability: 'What separates you from other customers',
        typicalPaas: 'Often a container on a shared kernel',
        gregale: 'A virtual machine with its own kernel for each app',
      },
    ],
    limits: [
      'Apps are stateless. A file written to local disk is gone after a restart, so keep files in a bucket and data in a database.',
      'The first request after an idle period waits for the app to wake. Later requests do not.',
      'Everything runs in one region today. There is no way to place an app close to users on several continents.',
    ],
    elsewhere: [
      'Pick Fly.io when the same app must run in many regions at once.',
      'Pick Vercel when the project is a Next.js site and the backend is a few functions inside it.',
      'Pick your own Kubernetes cluster when you already have people who run one.',
    ],
    docSlugs: [
      { slug: 'getting-started', label: 'Getting started' },
      { slug: 'deploy-from-source', label: 'Deploy from source' },
      { slug: 'deploy-from-github', label: 'Deploy from GitHub' },
      { slug: 'rollouts-automatic-canary', label: 'How the default canary decides' },
      { slug: 'scale-to-zero', label: 'Scale to zero' },
      { slug: 'releases', label: 'Releases & rollbacks' },
    ],
    articleSlugs: [
      'canary-deploys',
      'microvm-isolation',
      'verify-production-deployment',
      'deploy-from-github-actions-without-api-key',
    ],
    faq: [
      {
        question: 'Do I need a Dockerfile?',
        answer:
          'No. Gregale detects Node.js, Python, Go and other common projects and builds them without one. If the project has a Dockerfile, Gregale uses it.',
      },
      {
        question: 'What happens if the new version is broken?',
        answer:
          'If it does not start, it never gets traffic and the old version keeps serving. If it starts and then returns more errors than the old one, the default release policy sends traffic back. You can also run one rollback command.',
      },
      {
        question: 'Can I leave with my code?',
        answer:
          'Yes. Your app is ordinary code that reads environment variables, with a standard PostgreSQL connection string and an S3-compatible bucket. There is no framework to remove.',
      },
    ],
  },
  {
    slug: 'one-platform',
    group: 'overview',
    category: 'Overview',
    maturity: 'GA & Beta',
    plans: 'Free, Hobby, Pro, Scale',
    title: 'One platform for the whole backend',
    headline: 'One platform instead of many vendors',
    summary:
      'Hosting, Postgres, files, cache, previews, errors, flags and AI limits in one account, with one CLI, one bill and one spending cap.',
    problem:
      'A normal backend ends up on six or seven services: a host, a database, a bucket, a cache, an error tracker, a flag tool and a gateway for AI calls. Each has its own login, invoice, keys and outage page. When something breaks, the first job is finding out whose dashboard to open.',
    overview:
      'On Gregale each of these is a command that attaches the product to your app. The app gets the address and credentials as environment variables, so nobody copies a password between dashboards.',
    publishedOn: '2026-12-25',
    updatedOn: '2026-12-25',
    codeTitle: 'A backend in five commands',
    codeLanguage: 'bash',
    codeSnippet: `gregale deploy
gregale add postgres --app my-api
gregale add bucket uploads --app my-api
gregale add redis sessions
gregale flag init new-checkout`,
    proof: {
      ranOn: '2026-12-25',
      intro:
        'We built a small shop API this way in one sitting. The numbers are the time from pressing Enter to the resource being ready to use.',
      results: [
        { label: 'New app live and checked', value: '33 seconds' },
        { label: 'Private bucket created and attached', value: '5 seconds' },
        { label: 'Redis-compatible cache created', value: '12 seconds' },
        { label: 'New PostgreSQL database (December 22 run)', value: '22 seconds' },
        { label: 'Passwords we copied by hand', value: 'None' },
      ],
      note: 'The account already had its full number of databases that day, so the database time comes from our run three days earlier.',
    },
    highlights: [
      {
        title: 'Hosting and releases',
        detail:
          'APIs, workers, crons and containers, each in its own virtual machine. Gradual releases and one-command rollback are included on every plan.',
      },
      {
        title: 'Data',
        detail:
          'Managed Postgres with 7 days of restore history, private S3-compatible buckets, and a Redis-compatible cache in beta.',
      },
      {
        title: 'Finding problems',
        detail:
          'Logs on every plan. Grouped errors, alerts and a list of routes that got worse after a deploy are in beta from Hobby up.',
      },
      {
        title: 'Shipping safely',
        detail:
          'A running copy for each pull request, feature flags in beta, and a scan of every deploy for leaked credentials.',
      },
      {
        title: 'AI calls',
        detail:
          'A gateway in beta that holds your OpenAI or Anthropic key and refuses calls over a limit you set per app or per user.',
      },
      {
        title: 'One bill with a stop',
        detail:
          'Every product counts toward one invoice. Paid plans start with a hard cap on extra charges, so a mistake has a known maximum.',
      },
    ],
    comparison: [
      {
        capability: 'Accounts and invoices',
        typicalPaas: 'One for the host and one for each extra service',
        gregale: 'One account and one invoice',
      },
      {
        capability: 'Credentials between services',
        typicalPaas: 'Copied from one dashboard and pasted into another',
        gregale: 'Delivered to the app when you attach the product',
      },
      {
        capability: 'Finding the cause of an error',
        typicalPaas: 'Match times across the host, the tracker and the database',
        gregale: 'The error names the release and route that caused it',
      },
      {
        capability: 'Limit on surprise charges',
        typicalPaas: 'Set separately in each service, where it exists',
        gregale: 'One hard cap for the account',
      },
    ],
    limits: [
      'Not every product is generally available. The cache, flags, AI gateway, Data API, errors and alerts are in beta, and their pages say so.',
      'Managed Postgres, the cache, error grouping, alerts and the AI gateway need Hobby, $10 a month, or higher.',
      'Payments, email delivery and mobile push are not part of Gregale. Keep Stripe, Resend or whatever you use for those.',
      'A specialist tool usually goes deeper than ours. Each product page says when it is the better choice.',
    ],
    elsewhere: [
      'Stay with separate vendors when one of them does something you depend on, such as session replay in Sentry or databases in many regions.',
      'Pick AWS or Google Cloud when you need hundreds of services and have people to run them.',
    ],
    docSlugs: [
      { slug: 'getting-started', label: 'Getting started' },
      { slug: 'plans', label: 'Plans & limits' },
      { slug: 'postgres', label: 'Managed PostgreSQL' },
      { slug: 'object-storage', label: 'Object storage' },
      { slug: 'cost-controls', label: 'Cost controls' },
    ],
    articleSlugs: [
      'backend-without-devops',
      'team-hosting-cost-api-worker-postgres',
      'nodejs-api-and-worker',
      'leave-gregale-export-data',
    ],
    faq: [
      {
        question: 'Do I have to use all of it?',
        answer:
          'No. Start with one app and keep your current database, bucket or error tracker. Each product is separate and attaches when you ask for it.',
      },
      {
        question: 'Does putting everything in one place lock me in?',
        answer:
          'The parts are standard: PostgreSQL, the S3 API, the Redis protocol and containers. You can dump the database, copy the bucket and run the same code elsewhere. The guide on leaving Gregale lists the commands.',
      },
      {
        question: 'What if one product is down?',
        answer:
          'Having one vendor means one place to look, and it also means one vendor to depend on. Keep your own copy of data you cannot recreate, whoever hosts it.',
      },
    ],
  },
];

export const PRODUCT_FEATURES: readonly Feature[] = [
  {
    slug: 'managed-postgres',
    group: 'product',
    category: 'Data',
    maturity: 'GA',
    plans: 'Hobby, Pro, Scale',
    pricingCta: 'See database plans',
    title: 'Managed Postgres',
    headline: 'Postgres that comes with your app and can go back to any second of the last 7 days',
    summary:
      'Add a PostgreSQL database to your app with one command. Restore it to any second of the last 7 days, or try a migration on a copy first.',
    problem:
      'The database usually lives with a second company. That is another account, another bill and a password you copy into your host by hand. And the day somebody runs a DELETE without a WHERE, you find out what your backup plan really covers.',
    overview:
      'One command creates the database and gives your app its connection string as DATABASE_URL. Add the migration option and the app logs in as a user that cannot change tables, while migrations use a separate login.',
    publishedOn: '2026-12-25',
    updatedOn: '2027-01-01',
    codeTitle: 'Create, restore and copy a database',
    codeLanguage: 'bash',
    codeSnippet: `# Create a database and connect it to the app
gregale add postgres --app my-api --with-migrations

# Get yesterday's data back, as a second database
gregale postgres restore orders --name orders-before --point-in-time 2026-12-24T09:00:00Z

# Try a migration on a copy that deletes itself after 2 hours
gregale postgres branch orders orders-try --ttl 2h`,
    proof: {
      ranOn: '2026-12-22',
      intro:
        'We deployed a Node.js 24 API with a new PostgreSQL 17 database, then ran a bad migration on purpose. It dropped a column that held real values. We restored a copy from 14 seconds before the migration.',
      results: [
        { label: 'First deploy, including the new database', value: '180 seconds' },
        { label: 'Query from the app while the database is awake', value: '15 to 17 ms' },
        { label: 'First query after the database slept', value: '1.19 seconds' },
        { label: 'Copy from before the bad migration, ready', value: '18 seconds' },
        { label: 'Rows and column values recovered', value: 'All of them' },
      ],
    },
    highlights: [
      {
        title: 'Go back to a second, not to last night',
        detail:
          'Pick any moment in the last 7 days. The restore creates a second database and leaves the original alone, so you can compare the two before you change anything.',
      },
      {
        title: 'Try the migration on a real copy',
        detail:
          'A branch has the same tables and rows as production. Run the migration there, look at the result, and let the copy delete itself.',
      },
      {
        title: 'Two logins, so the app cannot drop a table',
        detail:
          'With the migration option, your app reads and writes rows but cannot change the schema. Only the release step can do that.',
      },
      {
        title: 'It sleeps when nobody asks',
        detail:
          'After two quiet minutes the database stops using compute, and the next query wakes it. Only the time awake counts, and each plan includes some of it every month. You can set the wait anywhere from 1 minute to 1 hour.',
      },
      {
        title: 'Plain PostgreSQL',
        detail:
          'Versions 15 to 18, a normal connection string, and any driver or ORM. Leave with a standard dump whenever you like.',
      },
    ],
    comparison: [
      {
        capability: 'Connecting the app',
        typicalPaas: 'Copy a connection string from the database dashboard',
        gregale: 'The app gets DATABASE_URL when you add the database',
      },
      {
        capability: 'After a bad delete',
        typicalPaas:
          'Restore last night’s backup, or pay for a plan with recovery to a point in time',
        gregale: 'Any second of the last 7 days on every plan that has databases',
      },
      {
        capability: 'Testing a migration',
        typicalPaas: 'A staging database with old or invented data',
        gregale: 'A copy of production that deletes itself',
      },
    ],
    limits: [
      'Needs Hobby or higher. Hobby includes 1 database with 1 GiB, Pro 3 databases with 5 GiB, Scale 10 databases with 20 GiB.',
      'Each plan includes time awake, which its databases share. One small database can be awake about 3 hours a day on Hobby, about 10 hours a day on Pro and all day on Scale. At the limit your databases stop until the 1st of the next month or an upgrade, and they keep their data.',
      'Each database runs in one zone with no standby server. If that zone has an outage, the database is unavailable until it recovers.',
      'The restore window is 7 days. For a longer history, export a dump on a schedule.',
      'The first query after a sleep takes about a second. Set a longer wait if that matters to your users.',
    ],
    elsewhere: [
      'Pick Fly.io Managed Postgres or a high-availability setup on Railway when you need a standby server that takes over by itself.',
      'Pick Amazon RDS when you need read replicas in several regions or a restore window of more than a week.',
    ],
    docSlugs: [
      { slug: 'postgres', label: 'Managed PostgreSQL' },
      { slug: 'postgres-point-in-time-restore', label: 'Restore to a point in time' },
      { slug: 'postgres-branches', label: 'Database branches' },
      { slug: 'postgres-migrations', label: 'Run migrations' },
      { slug: 'postgres-usage-limits', label: 'Usage and limits' },
      { slug: 'postgres-import', label: 'Import an existing database' },
    ],
    articleSlugs: [
      'managed-postgres-scale-to-zero-point-in-time-restore',
      'undo-bad-delete-postgres-point-in-time-restore',
      'test-migration-postgres-branch-ttl',
      'prove-postgres-backup-restores',
    ],
    faq: [
      {
        question: 'Which plan does our database need?',
        answer:
          'Look at the hours in which people use your app. Pro, $30 a month, covers a team whose customers work about 10 hours a day. A database in use day and night needs Scale, $99 a month. Hobby, $10 a month, fits about 3 hours a day. These hours are for one database at its smallest size, and a larger one uses them faster.',
      },
      {
        question: 'What happens when the included hours run out?',
        answer:
          'Your databases stop until the 1st of the next month or until you upgrade, and they keep their data. If you turn overage on, they go on to twice the included time, and the extra time is billed at $0.2331 per CU-hour. Overage is off on Hobby and Pro until you turn it on, and on from the start on Scale.',
      },
      {
        question: 'Can I bring my existing Postgres database?',
        answer:
          'Yes. The import guide copies a database with standard PostgreSQL tools. In our test a direct copy of 4 million rows and three indexes, 878 MB in total, took 30 seconds between two databases on Gregale.',
      },
      {
        question: 'Can I keep my current database provider?',
        answer:
          'Yes. Set its connection string as a secret on the app. You then use that provider for backups and restores.',
      },
      {
        question: 'Does a restore overwrite my database?',
        answer:
          'No. It creates another database with the older data. You choose whether to copy rows back or point the app at the copy.',
      },
    ],
  },
  {
    slug: 'object-storage',
    group: 'product',
    category: 'Data',
    maturity: 'GA',
    plans: 'Free, Hobby, Pro, Scale',
    title: 'Object storage',
    headline: 'Private file storage for your app, without an AWS account',
    summary:
      'A private S3-compatible bucket for uploads, reports and images. Connect it with one command and share files through links that expire.',
    problem:
      'Your app needs somewhere to keep invoices and profile pictures. The usual answer is Amazon S3, which starts with an AWS account, an IAM user, a policy file and two keys to keep secret. One wrong line in that policy and the files are public.',
    overview:
      'One command creates a private bucket and connects it to your app. The app gets its own credentials, limited to that bucket. Any S3 library works with them.',
    publishedOn: '2026-12-25',
    updatedOn: '2026-12-25',
    codeTitle: 'Create a bucket and share one file',
    codeLanguage: 'bash',
    codeSnippet: `# Create a private bucket and connect it to the app
gregale add bucket uploads --app my-api

# Upload a file, then make a link that stops working after 15 minutes
gregale bucket upload my-api BUCKET_ID invoices/1042.pdf ./invoice.pdf
gregale bucket sign my-api BUCKET_ID invoices/1042.pdf --expires 15m`,
    proof: {
      ranOn: '2026-12-25',
      intro:
        'We created a bucket, stored a 240 KB PDF and tried to reach it in the ways a stranger would. Then we made an upload link and tried to misuse it.',
      results: [
        { label: 'Bucket created and connected to the app', value: '5 seconds' },
        { label: 'Download with the signed link', value: '200, every byte identical' },
        { label: 'Same file without the signature', value: '403' },
        { label: 'Another file with that signature', value: '403' },
        { label: 'Upload link, a file of the wrong size', value: '403' },
        { label: 'Upload link, a second and different file', value: '409' },
      ],
    },
    highlights: [
      {
        title: 'Private from the first second',
        detail:
          'Nobody can read a new bucket without a signature or credentials. If you want public files, such as images for a site, you create a public bucket on purpose.',
      },
      {
        title: 'Uploads that skip your app',
        detail:
          'Your app creates a link for one file with a fixed size and type, and a mobile app, a server or a script sends the file straight to storage. Web pages on your own domain send files to your app for now: browser access rules (CORS) are in preview.',
      },
      {
        title: 'An upload link writes once',
        detail:
          'If the link leaks after use, a different file sent to it is refused. The first upload stays as it was.',
      },
      {
        title: 'Works with the S3 tools you know',
        detail:
          'boto3, the AWS SDK for JavaScript, the AWS CLI and rclone work after you change the endpoint to s3.gregale.dev.',
      },
      {
        title: 'Run code when a file arrives',
        detail:
          'On Hobby and higher, a new file can call your app, for example to make a thumbnail or read a CSV.',
      },
    ],
    comparison: [
      {
        capability: 'Before the first upload',
        typicalPaas: 'An AWS account, an IAM user, a policy and two keys',
        gregale: 'One command',
      },
      {
        capability: 'App credentials',
        typicalPaas: 'Created by hand and pasted into the host',
        gregale: 'Created for that bucket and delivered to the app',
      },
      {
        capability: 'Downloads',
        typicalPaas: 'Often billed for each GB that leaves',
        gregale: 'Not billed, up to the monthly amount in your plan',
      },
    ],
    limits: [
      'Free includes 1 GiB, Hobby 10 GiB, Pro 50 GiB and Scale 200 GiB. Beyond that, paid plans pay $0.03 per GiB each month up to a ceiling of 20, 250 or 1,000 GiB.',
      'There are no file versions. If your app overwrites or deletes a file, it is gone, so keep a second copy of files you cannot recreate.',
      'Buckets are in one region. Users far away download from there unless you put a CDN in front.',
      'Downloads are not billed, but each plan has a monthly amount: 10 GiB on Free, 100 GiB on Hobby, 500 GiB on Pro and 2,000 GiB on Scale.',
    ],
    elsewhere: [
      'Pick Amazon S3 when you need file versions, legal retention or copies in several regions.',
      'Pick Tigris on Fly.io when users on several continents download the same files.',
    ],
    docSlugs: [
      { slug: 'object-storage', label: 'Object storage' },
      { slug: 'object-storage-signed-urls', label: 'Signed URLs' },
      { slug: 'object-storage-app-access', label: 'Give an app access' },
      { slug: 'object-storage-s3-api', label: 'S3 API' },
      { slug: 'object-storage-upload-triggers', label: 'Run code on upload' },
    ],
    articleSlugs: [
      'direct-browser-uploads-resumable-multipart-storage',
      'serve-images-without-running-your-app',
      'run-code-on-file-upload-bucket-trigger',
    ],
    faq: [
      {
        question: 'Do I have to change my S3 code?',
        answer:
          'You change the endpoint and the credentials. Uploads, downloads, listing, multipart uploads and signed links use the normal S3 calls.',
      },
      {
        question: 'What happens when the storage is full?',
        answer:
          'New uploads are refused with a clear error. Files already there keep working. On Free that point is 1 GiB and nothing is billed.',
      },
      {
        question: 'Can users see each other’s files?',
        answer:
          'Not through storage. Every file is private, and your app decides who gets a link. Check in your code that the signed-in user owns the file before you create it.',
      },
    ],
  },
  {
    slug: 'pull-request-previews',
    group: 'product',
    category: 'Safe releases',
    maturity: 'GA',
    plans: 'Free, Hobby, Pro, Scale',
    title: 'Pull request previews',
    headline: 'Every pull request gets its own running copy and its own URL',
    summary:
      'Open a pull request and Gregale runs that branch at its own address. Click through the change before it is merged. It is removed when you close it.',
    problem:
      'Reviewers read the diff and approve it. Then the change reaches the shared staging server together with three others, one of them breaks the page, and nobody knows which. A diff shows what the code says. It does not show what the app does.',
    overview:
      'Connect the repository once. From then on every pull request against it gets a separate copy of the app, and of the services the app depends on. There is no pipeline file to write.',
    publishedOn: '2026-12-25',
    updatedOn: '2026-12-25',
    codeTitle: 'Connect once, then open pull requests',
    codeLanguage: 'bash',
    codeSnippet: `# Connect the app to its GitHub repository
gregale github setup my-api --repo OWNER/REPO

# Find the copy for pull request 42
gregale preview get --pr 42
# https://pr-42-my-api.gregale.app`,
    proof: {
      ranOn: '2026-12-23',
      intro:
        'We renamed one field in the API of a small Node.js shop and left the page that reads it unchanged. The API tests passed. We then opened a pull request and ran a browser test on the preview.',
      results: [
        { label: 'Preview ready after the push', value: 'About 2 minutes' },
        { label: 'API check on the pull request', value: 'Passed' },
        { label: 'Browser check on the preview', value: 'Failed, and caught the bug' },
        { label: 'Browser job in GitHub Actions', value: '1 minute 37 seconds' },
        { label: 'Same check after the fix', value: 'Passed' },
      ],
    },
    highlights: [
      {
        title: 'A link anyone on the team can open',
        detail:
          'The designer or product manager clicks the address on the pull request. Nobody has to check out the branch or install anything.',
      },
      {
        title: 'The whole app, not only the page',
        detail:
          'Services your app declares as dependencies are copied too. The preview calls its own API, not the one in production.',
      },
      {
        title: 'Production secrets stay in production',
        detail:
          'A preview starts with none of your production values. You set separate test values that only previews receive.',
      },
      {
        title: 'It cleans up after itself',
        detail:
          'Close the pull request and the copy is removed. An open one that nobody touches is removed after 7 days, or a time you choose between 1 hour and 30 days.',
      },
      {
        title: 'Ready for browser tests',
        detail:
          'A CI job can wait for the preview and run Playwright against a real address instead of a mock server.',
      },
    ],
    comparison: [
      {
        capability: 'Where reviewers try a change',
        typicalPaas: 'One shared staging server',
        gregale: 'A separate address for each pull request',
      },
      {
        capability: 'What runs there',
        typicalPaas: 'Often only the frontend',
        gregale: 'The app and the services it depends on',
      },
      {
        capability: 'Setup',
        typicalPaas: 'A pipeline that builds, deploys and deletes',
        gregale: 'One command',
      },
    ],
    limits: [
      'The number of open previews depends on the plan: Free 1, Hobby 2, Pro 5, Scale 20.',
      'A preview needs its own test keys and test database. No production data is copied for you.',
      'Previews start from GitHub pull requests. For another Git host, deploy a separate app from your own pipeline.',
      'Previews sleep when idle, so the first click after a break takes longer.',
    ],
    elsewhere: [
      'Pick Vercel when the project is only a Next.js frontend. Its previews are automatic and work well.',
      'Pick Render when each preview must create fresh databases from the same blueprint file and you are on its Pro workspace or higher.',
    ],
    docSlugs: [
      { slug: 'preview-environments', label: 'PR previews' },
      { slug: 'pr-preview-create', label: 'Create a preview' },
      { slug: 'pr-preview-lifecycle', label: 'Limits and removal' },
      { slug: 'pr-preview-environment-variables', label: 'Test values and secrets' },
    ],
    articleSlugs: [
      'preview-environments',
      'run-playwright-on-every-pull-request-real-backend',
      'connect-vercel-preview-to-backend-pr',
      'docker-compose-pr-preview-environments',
    ],
    faq: [
      {
        question: 'Can a preview change production data?',
        answer:
          'Not unless you give it a production password. A preview starts without your production values, so it cannot reach that database by accident.',
      },
      {
        question: 'My frontend is on Vercel. Can its preview use this backend?',
        answer:
          'Yes. The address follows a fixed pattern with the pull request number, so the Vercel preview can call the matching backend. We have a guide with the full setup.',
      },
      {
        question: 'Does a preview cost extra?',
        answer:
          'It uses the running time included in your plan, like any app. It sleeps when nobody opens it, and a sleeping preview uses no memory.',
      },
    ],
  },
  {
    slug: 'error-tracking-and-logs',
    group: 'product',
    category: 'Observability',
    maturity: 'Logs GA, the rest Beta',
    plans: 'Logs on all plans; errors and alerts from Hobby',
    pricingCta: 'See plans with error tracking',
    title: 'Errors, logs and alerts',
    headline: 'See what broke, which release broke it, and go back',
    summary:
      'Failed requests grouped into one issue with the route and release. Alerts reach Slack or PagerDuty, and one command goes back to the old version.',
    problem:
      'A customer writes that checkout does not work. You open the logs, then the error tracker, then the deploy history, and try to line up the times. Twenty minutes later you know that yesterday’s release did it. The rollback would have taken fifteen seconds.',
    overview:
      'Gregale already sees every request and every release, so it groups failed requests by cause and notes the release they started with. You install nothing for this.',
    publishedOn: '2026-12-25',
    updatedOn: '2026-12-25',
    codeTitle: 'From a complaint to a rollback',
    codeLanguage: 'bash',
    codeSnippet: `# What is failing right now?
gregale issues list --app my-api

# Which routes got worse after the last release?
gregale debug regressions my-api

# Go back to the version that worked
gregale rollback my-api --to v2`,
    proof: {
      ranOn: '2026-12-25',
      intro:
        'We released a version of a shop whose checkout failed for some orders and sent 150 requests. The app had no error SDK. This is what the regression list showed.',
      language: 'text',
      output: `GET /checkout  errors  active  0→40%  60 failed  2026-12-25T18:58:52Z`,
      results: [
        { label: 'Failed requests', value: '60 of 150' },
        { label: 'Issues created', value: '1, with the route and the release' },
        { label: 'Listed as a regression', value: '5 minutes after the last failure' },
        { label: 'Rollback to the version before', value: '14.4 seconds' },
        { label: 'Requests after the rollback', value: '42 of 42 answered' },
      ],
      note: 'The line above is shortened. The real output also has sample counts.',
    },
    highlights: [
      {
        title: 'One issue instead of 60 log lines',
        detail:
          'Failures with the same cause become one issue with a count, the first and last time, the route and the release.',
      },
      {
        title: 'It names the release',
        detail:
          'Every 5 minutes Gregale compares each route before and after a deploy. If errors or slow answers went up, the route appears on a list.',
      },
      {
        title: 'Crashes count too',
        detail:
          'Running out of memory or failing to start creates an issue as well. An error SDK inside the app often cannot report those.',
      },
      {
        title: 'Alerts where you already are',
        detail:
          'Send alerts to Slack, PagerDuty, email or a webhook. Presets cover an app that is down, a high error rate, slow answers, memory and spending.',
      },
      {
        title: 'Logs you can search and forward',
        detail:
          'Search by time, level or request. From Hobby up you can also send logs to your own tool as JSON or OpenTelemetry.',
      },
    ],
    comparison: [
      {
        capability: 'Setup for basic error tracking',
        typicalPaas: 'A second vendor and an SDK in the app',
        gregale: 'None for failed requests and crashes',
      },
      {
        capability: 'Finding the release that did it',
        typicalPaas: 'Compare timestamps between two tools',
        gregale: 'The issue names it',
      },
      {
        capability: 'Going back',
        typicalPaas: 'Find the old build and deploy it again',
        gregale: 'One command, 14 seconds in our run',
      },
    ],
    limits: [
      'Error grouping, regressions, alerts and log forwarding are in beta and need Hobby or higher. Logs work on every plan.',
      'Without an SDK you see the route, status and release, but no stack trace. Add the Node.js, Python or Go SDK, or OpenTelemetry, to get one.',
      'Logs are kept for 1 day on Free, 7 on Hobby, 30 on Pro and 90 on Scale.',
      'A regression needs enough traffic to be sure: at least 50 requests before and after, and at least 10 failures.',
      'There is no tracking of errors in the visitor’s browser and no session replay.',
    ],
    elsewhere: [
      'Keep Sentry for browser errors, mobile apps or session replay. It can run next to Gregale.',
      'Pick Datadog when you need one place for hundreds of services on several clouds. Gregale can send logs there.',
    ],
    docSlugs: [
      { slug: 'issues', label: 'Issues' },
      { slug: 'debug-regressions', label: 'Regressions after a release' },
      { slug: 'logs', label: 'Logs' },
      { slug: 'logs-drains', label: 'Forward logs' },
      { slug: 'alerts', label: 'Alerts' },
      { slug: 'alerts-channels', label: 'Slack, PagerDuty and email' },
    ],
    articleSlugs: [
      'error-tracking-without-sdk-grouped-issues',
      'send-production-errors-to-right-team',
      'find-logs-for-one-failed-request',
      'alert-on-application-error-logs',
    ],
    faq: [
      {
        question: 'Do I have to add an SDK?',
        answer:
          'Not for failed requests, crashes and memory problems. Add one when you want stack traces or want to report errors your code catches itself.',
      },
      {
        question: 'Will Gregale roll back for me?',
        answer:
          'During a gradual release, yes: if the new version returns more errors than the old one, traffic goes back by itself. After the release is complete you decide, with one command.',
      },
      {
        question: 'Does a rollback also restore the database?',
        answer:
          'No. A normal rollback changes the code only. Keep migrations compatible with the version before, or restore the database separately.',
      },
    ],
  },
  {
    slug: 'ai-gateway',
    group: 'product',
    category: 'AI',
    maturity: 'Beta',
    plans: 'Hobby, Pro, Scale',
    pricingCta: 'See plans with the AI gateway',
    title: 'AI gateway',
    headline: 'Let your app call AI models with a limit that holds',
    summary:
      'Your app calls OpenAI, Anthropic or Gemini through a gateway that keeps the key and refuses calls over the limit you set per app or per user.',
    problem:
      'You add a chat feature and put an API key in the app. One user writes a loop, or an agent calls itself, and the bill for the night is bigger than the month before. A budget email from the provider arrives after the money is spent.',
    overview:
      'Store the provider key once. Your app calls a private address instead, and the gateway counts tokens and cost before it passes a call on. The key never enters your app.',
    publishedOn: '2026-12-25',
    updatedOn: '2026-12-25',
    codeTitle: 'Add a provider, then set the limits',
    codeLanguage: 'bash',
    codeSnippet: `# Store the key and connect it to the app
OPENAI_API_KEY=... gregale add ai --app my-api --provider openai

# At most $25 a day for the app and 200,000 tokens a day for one user
gregale ai policy INTEGRATION_ID --daily-cost 25 --user-daily-tokens 200000`,
    proof: {
      ranOn: '2026-12-22',
      intro:
        'We set small limits and tried to break them, first with one user and then with 20 users at the same moment. A test provider of our own stood in for the AI company, so we could count every call that arrived.',
      results: [
        { label: 'One user, limit 250 tokens, three calls of 100', value: '2 answered, 1 refused' },
        { label: 'Time to refuse a call', value: '11 ms' },
        { label: '20 users at once with 700 tokens left', value: '7 answered, 13 refused' },
        { label: 'Tokens used with a limit of 1,000', value: 'Exactly 1,000' },
        { label: 'Time the gateway adds to a call', value: '19 to 25 ms' },
      ],
      note: 'The first call after a quiet period took 189 ms longer. A real model usually needs seconds to answer.',
    },
    highlights: [
      {
        title: 'The limit is checked before the call',
        detail:
          'Each call reserves its longest possible answer first. That is why 20 calls at once could not go over the limit in our test.',
      },
      {
        title: 'A limit for each of your users',
        detail:
          'Send your user’s ID with the call and one person can no longer use up everybody’s budget.',
      },
      {
        title: 'The key stays out of your app',
        detail:
          'A leaked environment, a log line or a bug in a package cannot expose a key the app never had.',
      },
      {
        title: 'Change model or provider in one place',
        detail:
          'Set a backup provider for outages, or send 10% of calls to a new model and compare cost and errors.',
      },
      {
        title: 'You pay the provider directly',
        detail:
          'Use your own account at OpenAI, Anthropic, Google, Azure or Amazon Bedrock. Gregale adds nothing to their price.',
      },
    ],
    comparison: [
      {
        capability: 'Where the API key lives',
        typicalPaas: 'In the app’s environment variables',
        gregale: 'In the gateway; the app never sees it',
      },
      {
        capability: 'When the limit is reached',
        typicalPaas: 'You get an email and calls continue',
        gregale: 'The next call is refused before it costs anything',
      },
      {
        capability: 'Cost of one customer',
        typicalPaas: 'You add up logs yourself',
        gregale: 'Tokens and cost for each user or customer ID',
      },
    ],
    limits: [
      'It is in beta and needs Hobby or higher.',
      'You bring your own provider account. Gregale does not sell model usage.',
      'Pull request previews cannot use the gateway, so a test branch cannot spend your AI budget.',
      'Set a maximum answer length on each call. Without one, the gateway reserves the longest answer the model allows and may refuse a call that would have fit.',
    ],
    elsewhere: [
      'Pick OpenRouter when you want one bill for hundreds of models without an account at each company.',
      'Pick LiteLLM when you want to run the gateway yourself and change its code.',
    ],
    docSlugs: [
      { slug: 'ai-gateway', label: 'AI gateway' },
      { slug: 'ai-gateway-customer-spend', label: 'Limits for each customer' },
      { slug: 'ai-gateway-guardrails', label: 'Allowed models and rate limits' },
      { slug: 'ai-gateway-model-canaries', label: 'Try a new model on some calls' },
    ],
    articleSlugs: [
      'ai-gateway-token-caps-per-user',
      'vercel-ai-gateway-alternatives-customer-spend-limits',
      'try-new-ai-model-on-10-percent-of-traffic',
      'limit-which-ai-models-an-app-can-call',
    ],
    faq: [
      {
        question: 'Do I have to rewrite my AI code?',
        answer:
          'No. Keep the official OpenAI or Anthropic library and change its base address to the one Gregale gives your app.',
      },
      {
        question: 'Does the gateway store prompts?',
        answer:
          'Not by default. It records counts and cost. You can turn on a request log, and storing the text of prompts is a separate setting.',
      },
      {
        question: 'What does my user see when the limit is reached?',
        answer:
          'Your app gets an error it can recognize, so you can show a message such as “You have used today’s AI allowance”.',
      },
    ],
  },
  {
    slug: 'feature-flags',
    group: 'product',
    category: 'Safe releases',
    maturity: 'Beta',
    plans: 'Flags on all plans; analytics from Hobby',
    title: 'Feature flags and analytics',
    headline: 'Release to one customer first, then to everyone, without another deploy',
    summary:
      'Turn a feature on for one customer, then for 10%, then for all. Turn it off on the next request, and see whether people finish what they started.',
    problem:
      'The new checkout is ready, but you do not want all customers on it at noon on a Friday. Without a switch the choice is all or nothing, and turning it off means another deploy while customers wait.',
    overview:
      'Your code asks whether a feature is on for this customer. You change the answer with one command, and no deploy is needed.',
    publishedOn: '2026-12-25',
    updatedOn: '2026-12-25',
    codeTitle: 'From one customer to everyone',
    codeLanguage: 'bash',
    codeSnippet: `# Create the switch. It starts off, and the command prints the code to add.
gregale flag init new-checkout

# 10% of customers, then 50%, then all, one healthy hour at a time
gregale flag rollout set new-checkout 10 --stages 10,50,100 --every 1h

# Something is wrong: everyone gets the old version
gregale flag kill set new-checkout`,
    proof: {
      ranOn: '2026-12-25',
      intro:
        'We ran the example app with two customers, Alice and Bob, and turned the new checkout on for Alice only. The app was never deployed again after that.',
      language: 'json',
      output: `{"customer":"alice","checkout":"one-page","reason":"rule_match"}
{"customer":"bob","checkout":"classic","reason":"default"}`,
      results: [
        { label: 'Alice', value: 'New checkout' },
        { label: 'Bob', value: 'Old checkout' },
        { label: 'After the emergency switch', value: 'Old checkout for Alice too' },
        { label: 'From the command to the old version', value: '1.6 seconds' },
      ],
    },
    highlights: [
      {
        title: 'Choose who gets it',
        detail:
          'Turn a feature on for one customer, a group, a percentage, or everyone who matches a detail such as plan or country.',
      },
      {
        title: 'Grow in steps',
        detail:
          'Set stages such as 10%, 50% and 100%. Each one waits for a healthy hour. If you name a metric and it clearly drops, the rollout goes back.',
      },
      {
        title: 'Off on the next request',
        detail:
          'The emergency switch does not wait for a cache or a deploy. The next request gets the version your code falls back to.',
      },
      {
        title: 'See if it helped',
        detail:
          'On Hobby and higher, record an event such as a finished checkout and split it by flag, or run an A/B test with a control group.',
      },
      {
        title: 'Your app survives without it',
        detail:
          'If the flag service cannot be reached, your code uses the fallback you wrote. Flags cannot take the app down.',
      },
    ],
    comparison: [
      {
        capability: 'Turning a feature off',
        typicalPaas: 'Deploy again or roll back everything',
        gregale: 'One command, on the next request',
      },
      {
        capability: 'Adding flags',
        typicalPaas: 'A second vendor with its own bill and keys',
        gregale: 'Already connected to the app you deployed',
      },
      {
        capability: 'Measuring the result',
        typicalPaas: 'A third tool for events',
        gregale: 'Events split by flag in the same place',
      },
    ],
    limits: [
      'Flags are in beta. They work on every plan. Analytics and A/B tests need Hobby or higher.',
      'Hobby includes 100,000 events a month, Pro 1 million and Scale 5 million. Events above that are dropped, never billed.',
      'A normal change can take up to 15 seconds to arrive. Only the emergency switch works on the next request.',
      'A flag is not a permission check. Do not use one to protect paid features or private data.',
      'SDKs exist for Node.js, Python and Go.',
    ],
    elsewhere: [
      'Pick LaunchDarkly when you need approval steps for each change, mobile SDKs or dozens of teams.',
      'Pick PostHog when you want session replay and product analytics for the website, with flags included.',
    ],
    docSlugs: [
      { slug: 'flags', label: 'Flags' },
      { slug: 'flags-reference', label: 'Flags reference' },
      { slug: 'rollouts', label: 'Gradual releases' },
    ],
    articleSlugs: [
      'built-in-feature-flags-without-launchdarkly',
      'test-new-version-in-production-before-users',
      'canary-deploys',
      'change-ai-prompt-without-redeploying',
    ],
    faq: [
      {
        question: 'What is the difference between a flag and a gradual release?',
        answer:
          'A gradual release moves a share of requests to a new version of the whole app. A flag turns on one feature for chosen customers inside the same version. Many teams release first and turn the flag on later.',
      },
      {
        question: 'Does the same customer always see the same version?',
        answer:
          'Yes. A customer stays in the same group while the percentage grows, so nobody jumps between the old and the new checkout.',
      },
    ],
  },
  {
    slug: 'redis-compatible-cache',
    group: 'product',
    category: 'Data',
    maturity: 'Beta',
    plans: 'Hobby, Pro, Scale',
    pricingCta: 'See plans with a cache',
    title: 'Redis-compatible cache (Valkey)',
    headline: 'A private Redis-compatible cache that sleeps when your app does',
    summary:
      'Add a cache for sessions, counters and rate limits with one command. It has no public address, works with every Redis library and keeps its keys while asleep.',
    problem:
      'You need a place for sessions or a rate limit counter. A hosted Redis is another account and another password. Many of them also run all night for an app that nobody opens after six.',
    overview:
      'Gregale runs Valkey, the open fork of Redis, in its own virtual machine. Your app gets the address as REDIS_URL. Your Redis library does not need to change.',
    publishedOn: '2026-12-25',
    updatedOn: '2026-12-25',
    codeTitle: 'Add a cache to an app',
    codeLanguage: 'bash',
    codeSnippet: `# Create it and connect it to the app in this folder
gregale add redis sessions

# Or create one by itself and choose the size
gregale redis create sessions --memory 128`,
    proof: {
      ranOn: '2026-12-25',
      intro:
        'We added a 64 MB cache to a Node.js app and used it as a visit counter. We released a new version of the app, then left both alone until they slept, and kept counting.',
      results: [
        { label: 'Cache created', value: '12 seconds' },
        { label: 'One counter update, measured inside the app', value: '0.54 to 0.89 ms' },
        { label: 'Counter after a new release of the app', value: 'Continued at 5' },
        { label: 'First command after the cache slept', value: '227 ms' },
        { label: 'Counter after the sleep', value: 'Continued from 8 to 9' },
        { label: 'Address reachable from the internet', value: 'None' },
      ],
    },
    highlights: [
      {
        title: 'Your Redis code works',
        detail:
          'Use the Redis library you already have, in any language, and redis-cli. The commands and the protocol are the same.',
      },
      {
        title: 'Not on the internet',
        detail:
          'The cache has a private name that only your own apps can reach. There is no public port for a scanner to find.',
      },
      {
        title: 'It sleeps with its data',
        detail:
          'After 15 quiet minutes the cache is saved to disk and stops using memory. The next command wakes it and the keys are still there.',
      },
      {
        title: 'You know the size before you pay',
        detail:
          'When you create a cache, the CLI prints the memory it will be billed for and what a full month would use.',
      },
    ],
    comparison: [
      {
        capability: 'Connecting the app',
        typicalPaas: 'Copy a URL with a password',
        gregale: 'The app gets REDIS_URL when you add the cache',
      },
      {
        capability: 'When nobody uses it',
        typicalPaas: 'It keeps running and keeps costing',
        gregale: 'It sleeps, and costs only its saved copy',
      },
      {
        capability: 'Public address',
        typicalPaas: 'Available on many hosted caches, protected by a password',
        gregale: 'None',
      },
    ],
    limits: [
      'It is in beta and needs Hobby or higher: 1 cache on Hobby, 3 on Pro, 10 on Scale.',
      'The size is 32 to 512 MB, and up to 384 MB on Hobby.',
      'It is a cache, not a database. If it crashes or its machine fails while running, the keys are lost. Keep anything you cannot rebuild in Postgres.',
      'There is no password. Any app in your account can reach it, unless you place apps in projects to separate them.',
      'A worker that polls the cache all day keeps it awake, so it will not sleep.',
    ],
    elsewhere: [
      'Pick Render Key Value or Heroku Key-Value Store Premium when the data must survive a crash.',
      'Pick Upstash when you call Redis from edge functions over HTTP or want to pay for each command.',
    ],
    docSlugs: [
      { slug: 'redis', label: 'Redis-compatible caches' },
      { slug: 'scale-to-zero', label: 'Scale to zero' },
      { slug: 'plans', label: 'Plans & limits' },
    ],
    articleSlugs: [
      'redis-compatible-cache-scale-to-zero',
      'postgres-vs-redis-cache',
      'cache-api-responses-while-app-sleeps',
      'per-tenant-api-rate-limiting-without-redis',
    ],
    faq: [
      {
        question: 'Is this Redis?',
        answer:
          'It is Valkey, a fork of Redis kept by the Linux Foundation. It speaks the same protocol, so Redis libraries and redis-cli work without changes.',
      },
      {
        question: 'How much does it cost?',
        answer:
          'It uses the running hours in your plan, like an app. A 128 MB cache counts as 208 MB while it runs, about 154 GB-hours in a month if it never sleeps. Hobby includes 200.',
      },
    ],
  },
  {
    slug: 'custom-domains',
    group: 'product',
    category: 'Networking',
    maturity: 'GA',
    plans: 'All plans; wildcards on Pro and Scale',
    title: 'Custom domains',
    headline: 'Your domain, two DNS records, HTTPS included',
    summary:
      'Point your domain at your app with two DNS records. The certificate is issued and renewed for you, with no fee for each domain.',
    problem:
      'Customers should see your name, not a platform address. Then come the questions: which record goes where, who renews the certificate, and why does the browser still show a warning after an hour?',
    overview:
      'Add the domain and Gregale prints the exact records to create. One proves the domain is yours, the other sends visitors to your app. The certificate follows by itself.',
    publishedOn: '2026-12-25',
    updatedOn: '2026-12-25',
    codeTitle: 'Add a domain and check it',
    codeLanguage: 'bash',
    codeSnippet: `# Prints the two records to add at your DNS provider
gregale domain create --app my-api --domain api.example.com

# Checks them and says what is missing
gregale domain verify api.example.com`,
    proof: {
      ranOn: '2026-12-25',
      intro:
        'We added a name that we do not own, to see what happens when somebody claims a domain without proof. The CLI printed these two records and then waited for them. The token is shortened here.',
      language: 'text',
      output: `_faas-verify.shop.pp-demo.example.com  TXT    72ac309c…
shop.pp-demo.example.com               CNAME  edge.gregale.dev`,
      results: [
        { label: 'Records to create', value: '2' },
        { label: 'State without the proof record', value: 'Waiting for ownership' },
        { label: 'Traffic sent to the app', value: 'None' },
        { label: 'Certificate issued', value: 'None' },
        { label: 'The claim ends by itself after', value: '7 days' },
      ],
    },
    highlights: [
      {
        title: 'The certificate is not your job',
        detail:
          'It is usually ready within a minute after the records are right, and it is renewed before it ends. HTTPS has no extra fee.',
      },
      {
        title: 'It says which record is wrong',
        detail:
          'Ownership, routing and certificate are three separate states. You see the one that is missing instead of one long “pending”.',
      },
      {
        title: 'A subdomain for each customer',
        detail:
          'On Pro and Scale, one wildcard record serves acme.example.com, globex.example.com and the next customer you sign.',
      },
      {
        title: 'Your customer’s own domain',
        detail:
          'Your product can add domains through the API, show the two records to your customer and check when they are ready.',
      },
      {
        title: 'Move a domain to another app',
        detail:
          'Switch a verified domain from one app to another with one command. You keep the DNS records and the certificate.',
      },
    ],
    comparison: [
      {
        capability: 'Price for each domain',
        typicalPaas: 'A few included, then a monthly fee for each',
        gregale: 'No fee for each domain',
      },
      {
        capability: 'Finding a wrong record',
        typicalPaas: 'One “pending” state',
        gregale: 'Ownership, routing and certificate shown separately',
      },
      {
        capability: 'Wildcard domains',
        typicalPaas: 'May require moving your DNS to the platform',
        gregale: 'Two records at the DNS provider you have',
      },
    ],
    limits: [
      'Wildcard domains need Pro or Scale.',
      'One wildcard can get certificates for up to 40 new subdomains in 7 days. Add customer names in stages if you move many at once.',
      'If a CDN proxy such as Cloudflare’s orange cloud answers for the domain, the certificate cannot be issued. Set the record to DNS only.',
      'Gregale does not sell domains. Buy the name at any registrar and keep its DNS there.',
    ],
    elsewhere: [
      'Pick Cloudflare for SaaS when you need thousands of customer domains with your own firewall rules in front.',
      'Pick Vercel when you want to buy the domain and host the site in the same place.',
    ],
    docSlugs: [
      { slug: 'custom-domains', label: 'Custom domains' },
      { slug: 'plans', label: 'Plans & limits' },
      { slug: 'edge-rules', label: 'Redirects and edge rules' },
    ],
    articleSlugs: [
      'custom-domains-for-saas-customers',
      'custom-domain-stuck-pending-dns-ssl',
      'host-frontend-and-api-on-same-domain',
      'multi-tenant-saas-customer-onboarding-and-offboarding',
    ],
    faq: [
      {
        question: 'How long does it take?',
        answer:
          'The certificate usually arrives within a minute after both records can be seen. The wait before that is your DNS provider, from a few minutes to a few hours.',
      },
      {
        question: 'Can I use the bare domain, such as example.com?',
        answer:
          'DNS does not allow a CNAME record on the bare name, so a subdomain such as www or api is the simple choice. Redirect the bare name to it at your DNS provider or registrar.',
      },
      {
        question: 'Can somebody else claim my domain?',
        answer:
          'Not without the proof record in your DNS. A claim without it gets no traffic and no certificate, and it ends after 7 days.',
      },
    ],
  },
  {
    slug: 'data-api',
    group: 'product',
    category: 'Data',
    maturity: 'Beta',
    plans: 'Hobby, Pro, Scale',
    pricingCta: 'See database plans',
    title: 'Data API',
    headline:
      'Read and write your Postgres tables from the browser, with rules the database enforces',
    summary:
      'Turn a Postgres database into an HTTP API that works with supabase-js. The database decides which rows each user may read or change.',
    problem:
      'Half of a new backend is the same four routes for every table: list, read, create, update. You write them, test them, and in one of them forget to check that the order belongs to the person asking.',
    overview:
      'Point a Data API at your database and each table gets HTTP endpoints. Who may see which row is a rule inside PostgreSQL, so a missing check in the frontend cannot show somebody else’s data.',
    publishedOn: '2026-12-25',
    updatedOn: '2026-12-25',
    codeTitle: 'One rule, then a normal query',
    codeLanguage: 'sql',
    codeSnippet: `-- In a migration: customers see only their own orders
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY own_orders ON orders FOR ALL
  USING (subject = (current_setting('request.jwt.claims', true)::jsonb ->> 'sub'))
  WITH CHECK (subject = (current_setting('request.jwt.claims', true)::jsonb ->> 'sub'));

-- In the browser, with supabase-js:
-- const { data } = await supabase.from('orders').select()`,
    proof: {
      ranOn: '2026-12-22',
      intro:
        'We put a small shop database behind a Data API and called it with supabase-js as a visitor, as Alice and as Bob. Bob then tried to create an order in Alice’s name.',
      results: [
        { label: 'Visitor reads the products', value: '200' },
        { label: 'Visitor reads the orders', value: '401' },
        { label: 'Alice creates her order', value: '201' },
        { label: 'Bob lists orders', value: 'Empty list' },
        { label: 'Bob creates an order as Alice', value: '403, refused by the database' },
        { label: 'Read while awake, then after sleeping', value: '0.31 and 1.57 seconds' },
      ],
    },
    highlights: [
      {
        title: 'No route for every table',
        detail:
          'List, filter, sort, join, create and update work as soon as the table exists. Write code only for the parts with real logic.',
      },
      {
        title: 'The rules are next to the data',
        detail:
          'A signed-in request to a table without row security gets a 403. You cannot publish such a table by accident, only by listing it as shared.',
      },
      {
        title: 'Works with supabase-js',
        detail:
          'Change the address and the key. Code you wrote for Supabase, or that an AI tool wrote for it, keeps working for the parts the docs list.',
      },
      {
        title: 'Bring your own sign-in',
        detail:
          'Use any sign-in service that issues signed tokens and publishes its public keys. The user’s ID reaches your row rules.',
      },
      {
        title: 'Types from the real tables',
        detail:
          'Generate a typed client from the schema, so a renamed column fails in the editor and not in front of a customer.',
      },
    ],
    comparison: [
      {
        capability: 'Routes to list and edit rows',
        typicalPaas: 'You write and test each one',
        gregale: 'Created from the tables',
      },
      {
        capability: 'Who may see a row',
        typicalPaas: 'A check in every route',
        gregale: 'One rule in the database for all of them',
      },
      {
        capability: 'A table with no rules',
        typicalPaas: 'Depends on the tool; it may be readable by all',
        gregale: 'Refused with a 403 until you add rules or share it on purpose',
      },
    ],
    limits: [
      'It is in beta and needs Hobby or higher, plus a managed Postgres database.',
      'You need to be comfortable with row-level security. A wrong rule is still a wrong rule, so test it with two users.',
      'It is not a full copy of Supabase. The compatibility page lists what works and what does not.',
      'Creating the API took about 4 minutes in our run. After that it behaves like any app.',
    ],
    elsewhere: [
      'Pick Supabase when you want sign-in screens, a table editor and storage from one vendor with a large community.',
      'Pick PostgREST when you want to run only the API server on your own machine.',
    ],
    docSlugs: [
      { slug: 'data-api', label: 'Data API' },
      { slug: 'data-api-authorization', label: 'Row rules' },
      { slug: 'data-api-querying', label: 'Queries' },
      { slug: 'data-api-compatibility', label: 'supabase-js compatibility' },
    ],
    articleSlugs: [
      'postgres-rest-api-row-level-security',
      'firestore-rules-to-postgres-row-level-security',
      'managed-postgres-scale-to-zero-point-in-time-restore',
    ],
    faq: [
      {
        question: 'Is it safe to call a database from the browser?',
        answer:
          'The browser calls an API, not the database. That API has limited rights, and PostgreSQL checks every row against your rules. The key in the browser is meant to be public.',
      },
      {
        question: 'Can I still write normal backend code?',
        answer:
          'Yes. Most apps use both: the Data API for simple reads and writes, and your own service for payments, email and anything with several steps.',
      },
    ],
  },
  {
    slug: 'scenario-tests',
    group: 'product',
    category: 'Safe releases',
    maturity: 'Beta',
    plans: 'Free, Hobby, Pro, Scale',
    title: 'Scenario tests',
    headline: 'Find out what your app does when something it needs is down',
    summary:
      'Run your app and its services as a temporary copy, break one of them on purpose and check the answer. Everything is removed when the test ends.',
    problem:
      'Tests replace the stock service with a mock that always answers. In production it times out during a sale, and your checkout waits for twenty seconds or saves an order for something you do not have.',
    overview:
      'Describe the situation in a file: which services run, which one fails, and what a customer should see. Gregale starts real copies, creates the failure between them and checks your app through its public address.',
    publishedOn: '2026-12-25',
    updatedOn: '2026-12-25',
    codeTitle: 'The stock service is down',
    codeLanguage: 'yaml',
    codeSnippet: `# gregale-test.yaml, run with: gregale test --scenario inventory-down
version: 1
scenarios:
  inventory-down:
    project: shop
    source: ./app
    services:
      inventory:
        source: ./inventory
    secrets:
      INVENTORY_URL: \${service.inventory.url}
    steps:
      - name: inventory-down
        chaos:
          duration: 2m
          rules:
            - { to: inventory, kind: http_status, status_code: 503, percent: 100 }
        checks:
          - name: order-is-refused
            method: POST
            path: /orders
            json: { sku: mug, qty: 1 }
            expect: { status: 503, json: { '/error': stock_unknown } }`,
    proof: {
      ranOn: '2026-12-25',
      intro:
        'We ran a longer version of this file on a shop API and its stock service. It checked that the order was refused, that nothing was saved, and that orders worked again when the service came back.',
      language: 'text',
      output: `inventory-down: passed (warm)
inventory-down: passed (cold)
inventory-down: passed (restored)
summary: 3 passed, 0 failed, 0 skipped`,
      results: [
        { label: 'Runs, each with new copies', value: '3: warm, cold and woken from sleep' },
        { label: 'Total time', value: '2 minutes 23 seconds' },
        { label: 'Copies left afterwards', value: 'None' },
      ],
      note: 'In an earlier run on December 22, a simple version of the shop kept the customer waiting for 20.2 seconds. The careful version answered in 1.2 seconds.',
    },
    highlights: [
      {
        title: 'Real services, not mocks',
        detail:
          'Your app and the services it calls run as they do in production, on a private network that cannot reach your real apps.',
      },
      {
        title: 'Break it in the way that worries you',
        detail:
          'Return an error, answer slowly, send half a response, lose the answer after the work was done, or fail the name lookup.',
      },
      {
        title: 'Three starting points',
        detail:
          'The same test runs on a warm app, a fresh start and an app that was asleep. Bugs like to hide in the last one.',
      },
      {
        title: 'Runs in CI',
        detail:
          'One command writes the GitHub Actions workflow, so every pull request answers the same question.',
      },
      {
        title: 'It cleans up',
        detail: 'Copies and their databases are removed when the test ends, also when it fails.',
      },
    ],
    comparison: [
      {
        capability: 'What answers in the test',
        typicalPaas: 'A mock you wrote',
        gregale: 'A running copy of the real service',
      },
      {
        capability: 'Creating a failure',
        typicalPaas: 'Change the code, or stop a container by hand',
        gregale: 'Three lines in the test file',
      },
      {
        capability: 'After the test',
        typicalPaas: 'You remember to delete it',
        gregale: 'Removed by itself, with a time limit as a backup',
      },
    ],
    limits: [
      'It is in beta on every plan.',
      'Each app and service in a test uses one temporary slot: Free 1, Hobby 2, Pro 5, Scale 10. The example above needs Hobby.',
      'A run takes minutes, because it builds and starts real copies. Keep fast unit tests for logic.',
      'To break a call to an outside company, you add a relay for it or a small stand-in service to the test file. Calls that go straight to the internet are not changed.',
    ],
    elsewhere: [
      'Pick Testcontainers when you only need a real Postgres or Kafka next to your unit tests on a laptop.',
      'Pick AWS Fault Injection Service or Gremlin when you want to break production servers on purpose, with a team that watches.',
    ],
    docSlugs: [
      { slug: 'scenario-tests', label: 'Scenario tests' },
      { slug: 'scenario-tests-dependency-faults', label: 'Break a dependency' },
      { slug: 'scenario-tests-suites', label: 'Suites and CI' },
    ],
    articleSlugs: [
      'test-app-when-dependency-fails',
      'test-real-deployed-copy-with-own-database',
      'test-app-survives-sleep-and-wake',
      'load-test-ci-compare-with-baseline',
    ],
    faq: [
      {
        question: 'Does the test touch production?',
        answer:
          'No. Each run has its own copies and a private network. A name that is not part of the test does not resolve to a production app.',
      },
      {
        question: 'Can a test use a database?',
        answer:
          'Yes. A run can create its own PostgreSQL database, run your migrations and remove it afterwards. That needs a plan with databases.',
      },
    ],
  },
  {
    slug: 'deploy-scans',
    group: 'product',
    category: 'Security',
    maturity: 'Beta',
    plans: 'Free, Hobby, Pro, Scale',
    title: 'Deploy scans',
    headline: 'Stop a leaked key before it goes live',
    summary:
      'Every deploy is checked for live credentials and known vulnerabilities. A Stripe key in the code stops the upload. Nothing to install.',
    problem:
      'Someone tests a payment and leaves the live key in a config file. The build passes, the deploy passes, and the key is now in an image, a Git history and maybe a public repository. You hear about it from your bank.',
    overview:
      'Gregale checks the source when you upload it and the finished image after the build. A live credential stops the deploy. Vulnerabilities are reported, and you choose whether they stop it too.',
    publishedOn: '2026-12-25',
    updatedOn: '2026-12-25',
    codeTitle: 'Read a scan, then make it strict',
    codeLanguage: 'bash',
    codeSnippet: `# What did the scan find in this release?
gregale deployment DEPLOYMENT_ID --show-scan --show-secret-scan

# Refuse releases with high or critical vulnerabilities
gregale app security my-api --security-policy=enforce`,
    proof: {
      ranOn: '2026-12-25',
      intro:
        'We put a made-up live Stripe key in a config file and ran a normal deploy. This is the answer. The key is shortened by the scanner, not by us.',
      language: 'text',
      output: `Secret-shaped values found in uploaded source
  config.js:1  [stripe_live]  sk_liv…a2rb
hint: The server rejected this submission; nothing was deployed.`,
      results: [
        { label: 'Time until the upload was refused', value: '2.5 seconds' },
        { label: 'Version that went live', value: 'None' },
        { label: 'Vulnerabilities in our clean Node.js app', value: '0' },
        { label: 'The same key in an object, as name: value', value: 'Not found, see limits' },
      ],
    },
    highlights: [
      {
        title: 'It shows the file and the line',
        detail:
          'You get the place, the kind of credential and a shortened value. The full key is never printed or stored in the report.',
      },
      {
        title: 'Live keys stop the deploy, test keys do not',
        detail:
          'Stripe live keys, GitHub tokens, AWS keys, OpenAI, Anthropic and Google keys and private keys block it. Stripe test keys are only noted.',
      },
      {
        title: 'Known vulnerabilities in the finished image',
        detail:
          'The scan reads the exact image that will run, including system packages, and says which version fixes each finding.',
      },
      {
        title: 'You choose how strict it is',
        detail:
          'Start with a report. When the list is short, switch to the strict policy. Then a release with high, critical or unrated findings does not go live.',
      },
    ],
    comparison: [
      {
        capability: 'Scanning a deploy',
        typicalPaas: 'You add a tool to your pipeline',
        gregale: 'Runs on every deploy',
      },
      {
        capability: 'A live key in the source',
        typicalPaas: 'Goes live unless another tool catches it',
        gregale: 'Upload refused with file and line, for the forms listed under limits',
      },
      {
        capability: 'Deploys from a laptop',
        typicalPaas: 'Skip the checks in CI',
        gregale: 'The same scan',
      },
    ],
    limits: [
      'It is in beta and does not find every key. It finds lines in the form NAME = value when the name mentions the provider, such as STRIPE_SECRET_KEY. A key written as name: value in JSON, YAML or a JavaScript object was missed in our test.',
      'It does not search your Git history. A key that was committed once must be replaced at the provider.',
      'Functions get the check on upload but not the check of the finished image.',
      'The scan covers packages with known problems. It does not find bugs in your own code.',
    ],
    elsewhere: [
      'Add GitHub push protection as well. It stops the key at the push, which is earlier than any deploy.',
      'Pick Trivy or Docker Scout when you want to scan images that run somewhere else too.',
    ],
    docSlugs: [
      { slug: 'deploy-scans', label: 'Deploy scans' },
      { slug: 'security', label: 'Security policy' },
      { slug: 'secrets', label: 'Secrets' },
    ],
    articleSlugs: [
      'keep-npm-token-out-of-docker-image',
      'fail-ci-when-production-secret-is-missing',
      'microvm-isolation',
      'deploy-freezes-release-approvals-schedules',
    ],
    faq: [
      {
        question: 'Where should the key go instead?',
        answer:
          'Store it as a secret on the app. It is encrypted, reaches the app as an environment variable and never becomes part of the image.',
      },
      {
        question: 'The scan found my key. Is it safe to remove the line and continue?',
        answer:
          'Replace the key at the provider too. The refused upload did not go live, but the file may be in your Git history or on another computer.',
      },
      {
        question: 'Will a new vulnerability suddenly block my release?',
        answer:
          'Only if you chose the strict policy. By default vulnerabilities are a report and never stop a deploy.',
      },
    ],
  },
  {
    slug: 'teams',
    group: 'product',
    category: 'Teams',
    maturity: 'Teams Beta, audit log GA',
    plans: 'Teams from Hobby; audit log on all plans',
    pricingCta: 'See plans with seats',
    title: 'Teams and audit log',
    headline: 'Give everyone the access they need, and see what changed',
    summary:
      'Invite your team with one of five roles, keep deploy keys when someone leaves, and look up every change from the last 90 days.',
    problem:
      'The whole team shares one login because that was easy in the first week. Now a contractor has left, nobody wants to change the password, and somebody deleted a domain on Tuesday. Nobody knows who.',
    overview:
      'Create an organization, invite people by email and give each one a role. Apps, databases and the bill belong to the organization and not to one person.',
    publishedOn: '2026-12-25',
    updatedOn: '2026-12-25',
    codeTitle: 'Create a team and look back',
    codeLanguage: 'bash',
    codeSnippet: `# Create the organization and invite a developer
gregale org create --name "Acme" acme
gregale --org acme billing plan hobby
gregale org members invite --org acme --email ada@example.com --role developer

# A deploy key that belongs to the team, not to a person
gregale org key create ci-deploy --org acme --scopes deploy:write

# What happened in the last day?
gregale audit list --since 24h`,
    proof: {
      ranOn: '2026-12-25',
      intro:
        'We built a test shop with a coding agent, then read the audit log for that app. These are five of its lines, without the ID columns.',
      language: 'text',
      output: `2026-12-25T18:47:33Z  app.created
2026-12-25T18:48:09Z  app.authn_disabled
2026-12-25T18:48:14Z  object_bucket.created
2026-12-25T18:48:22Z  domain.added
2026-12-25T19:00:02Z  app.rollback_requested`,
      results: [
        { label: 'Setup needed for the log', value: 'None' },
        { label: 'Details of the first line', value: 'Name the coding agent that created the app' },
        { label: 'Details of the rollback', value: 'The version before and after' },
        {
          label: 'Inviting a second person on Free',
          value: 'Refused, with the plan that allows it',
        },
      ],
    },
    highlights: [
      {
        title: 'Five roles that match real jobs',
        detail:
          'Owner, admin, developer, viewer and billing. A developer can deploy and manage secrets but not delete an app. Billing sees invoices and no apps.',
      },
      {
        title: 'Nothing breaks when someone leaves',
        detail:
          'Apps and deploy keys belong to the organization. Remove the person and the pipeline still deploys on Monday.',
      },
      {
        title: 'Every change is written down',
        detail:
          'Apps, deploys, secrets, domains, members and billing. Events are kept for 90 days and nobody can edit them, on every plan.',
      },
      {
        title: 'Changes by coding agents too',
        detail:
          'Give an agent its own key, see what it did, and ask for your approval before it deletes something or deploys to production.',
      },
      {
        title: 'More than one owner',
        detail:
          'Add a second owner before the first one goes on holiday. The last owner cannot be removed by mistake.',
      },
    ],
    comparison: [
      {
        capability: 'Audit log',
        typicalPaas: 'Often only on a higher or enterprise plan',
        gregale: '90 days on every plan',
      },
      {
        capability: 'Adding a teammate',
        typicalPaas: 'Sometimes a monthly price for each person',
        gregale: 'Seats included: 10 on Hobby, 50 on Pro, 200 on Scale',
      },
      {
        capability: 'Deploy keys',
        typicalPaas: 'Often belong to the person who made them',
        gregale: 'Can belong to the organization',
      },
    ],
    limits: [
      'Organizations are in beta. An organization has its own plan, and it needs Hobby or higher for more than one person.',
      'The five roles are fixed. You cannot build your own.',
      'A role applies to the whole organization. Use a second organization to keep a contractor away from some apps.',
      'An organization key keeps working after its creator leaves. Replace it if that person had a copy.',
      'The log goes back 90 days. Save the events you need elsewhere if you must keep them longer.',
    ],
    elsewhere: [
      'Pick AWS when you need your own rules for each resource and person.',
      'Pick a vendor with finished SOC 2 paperwork if your customer asks for it today. Ours is in progress and we do not promise a date.',
    ],
    docSlugs: [
      { slug: 'account', label: 'Account and organizations' },
      { slug: 'account-invite-members', label: 'Invite members' },
      { slug: 'account-member-roles', label: 'Roles' },
      { slug: 'account-org-api-keys', label: 'Organization keys' },
      { slug: 'audit-log', label: 'Audit log' },
    ],
    articleSlugs: [
      'immutable-paas-audit-log-ai-coding-agents',
      'which-team-or-project-drives-hosting-bill',
      'deploy-freezes-release-approvals-schedules',
      'ai-agent-production-approval',
    ],
    faq: [
      {
        question: 'Do I pay for each person?',
        answer:
          'No. Each paid plan includes a number of seats: 10 on Hobby, 50 on Pro and 200 on Scale.',
      },
      {
        question: 'Can I move my existing apps into an organization?',
        answer:
          'Yes. One command moves an app, or a project with all its apps. It opens a page in the browser where an owner or admin of both sides confirms the move.',
      },
    ],
  },
];
