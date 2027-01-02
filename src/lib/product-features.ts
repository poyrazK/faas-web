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
    headline: 'One platform for the whole backend: app, database, files and cache in 89 seconds',
    summary:
      'Hosting, Postgres, files, cache, previews, errors and AI limits in one account. Your team gets one console, one bill and one spending cap.',
    problem:
      'Your team pays seven vendors: a host, a database, a bucket, a cache, an error tracker, a flag tool and a gateway for AI calls. A new developer needs seven invitations. When something breaks on a Friday, the first job is finding out whose dashboard to open.',
    overview:
      'On Gregale each of these is one command that attaches the product to your app. The app gets the address and the password as environment variables the next time it starts, so nobody copies them between dashboards.',
    publishedOn: '2026-12-25',
    updatedOn: '2027-01-01',
    lead: {
      facts: [
        {
          value: '89 s',
          label: 'for an app, a database, a bucket and a cache, one after the other',
        },
        { value: '0.6 s', label: 'for one request that used the database, the cache and a file' },
        { value: '0', label: 'passwords copied by hand to connect them' },
      ],
      picture: {
        name: 'one-platform',
        width: 1180,
        height: 652,
        mobileWidth: 412,
        mobileHeight: 556,
        alt: 'The Gregale console of one project: requests, error rate and the slowest app over the last 24 hours. On a wide screen the menu beside it lists releases, jobs, storage, Postgres and domains.',
        caption:
          'The console of one project, with example data. Apps, data and releases are on the same account and the same bill.',
      },
      planNote:
        'Pro covers 25 apps, 3 databases and 50 people for one price, and you pay nothing extra for each person.',
    },
    codeTitle: 'The whole backend from one terminal',
    codeLanguage: 'bash',
    codeSnippet: `gregale deploy --name shop
gregale add postgres --app shop
gregale add bucket shop-files --app shop
gregale add redis shop-sessions --app shop

# The app gets the addresses and passwords when it starts again
gregale app restart shop

# A switch for a feature that is not ready for everyone
gregale flag init new-checkout`,
    proof: {
      ranOn: '2027-01-01',
      intro:
        'We built the backend of a small shop this way. The times run from pressing Enter to the command being done. After one restart we sent the app a request that used the database, the cache and the bucket.',
      results: [
        { label: 'All four, one after the other', value: '89 seconds' },
        { label: 'App live at its own address', value: '52 seconds' },
        { label: 'PostgreSQL database', value: '29 seconds' },
        { label: 'Private bucket', value: '6 seconds' },
        { label: 'Redis-compatible cache', value: '2 seconds' },
        { label: 'One request that used all three', value: '0.6 seconds' },
        { label: 'Passwords we copied by hand', value: '0' },
      ],
      note: 'We measured the 0.6 seconds from a laptop in Istanbul, and our servers are in Canada. The very first request took 2.9 seconds, because the app had to open its connections.',
    },
    highlights: [
      {
        title: 'A new colleague needs one invitation',
        detail:
          'One of five roles covers the apps, the databases, the files and the bill. When somebody leaves, there is one place to remove them. Teams are in beta.',
      },
      {
        title: 'An error leads to the release that caused it',
        detail:
          'The platform that runs your app also made the release and saw the failed request. So the error names the version and the route. In beta from Hobby up.',
      },
      {
        title: 'Your data is part of it',
        detail:
          'Managed Postgres with 7 days of restore history, private S3-compatible buckets, and a Redis-compatible cache in beta.',
      },
      {
        title: 'Each change can be tried first',
        detail:
          'A pull request gets its own running copy, a deploy goes out in steps, and one command takes a release back.',
      },
      {
        title: 'AI calls have a limit',
        detail:
          'A gateway in beta holds your OpenAI or Anthropic key and refuses calls over a limit that you set for an app or for one user.',
      },
      {
        title: 'One bill with a stop',
        detail:
          'Every product counts toward one invoice. Paid plans start with a hard cap on extra charges, so you know the most a mistake can cost.',
      },
    ],
    limits: [
      'Not every product is generally available. Teams, the cache, flags, the AI gateway, the Data API, errors and alerts are in beta, and their pages say so.',
      'Managed Postgres, the cache, error grouping, alerts and the AI gateway need Hobby, $10 a month, or higher.',
      'Apps run in one region today: Quebec, Canada.',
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
        question: 'Do we have to move everything at once?',
        answer:
          'No. Start with one app and keep your current database, bucket or error tracker. Each product is separate and attaches when you ask for it.',
      },
      {
        question: 'Does putting everything in one place lock us in?',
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
    title: 'Managed Postgres',
    headline: 'Managed Postgres: go back to the second before a bad release',
    summary:
      'One command gives your app a PostgreSQL database. When a release damages the data, get a copy from any second of the last 7 days.',
    problem:
      'A release went out at five with a migration that removes the wrong column. Nobody notices until a customer calls. Your team needs the rows from 4:59, the last backup is from midnight, and the database lives with another company.',
    overview:
      'The database is created next to your app, and the app gets the connection string as DATABASE_URL. With the migration option the app logs in as a user that cannot change tables. Only the release step can, and if a release goes wrong you still have every second of the last 7 days.',
    publishedOn: '2026-12-25',
    updatedOn: '2027-01-01',
    lead: {
      facts: [
        { value: '15 s', label: 'until a copy from before the bad release was ready' },
        { value: '20,000 of 20,000', label: 'orders were in that copy, with the same total' },
        { value: '29 s', label: 'to create the database and connect it to the app' },
      ],
      picture: {
        name: 'managed-postgres',
        width: 932,
        height: 386,
        mobileWidth: 412,
        mobileHeight: 666,
        alt: 'The Databases page of the Gregale console: the database orders is ready. A second one, analytics-2025, is being deleted and can still be restored for 4 more days.',
        caption:
          'Databases in the console, with example data. A deleted one can come back for 7 days.',
      },
      planNote:
        'Pick the plan by the hours in which people use your app. Pro keeps one small database awake about 10 hours a day, and Scale keeps it awake all day.',
    },
    codeTitle: 'Create, restore and copy a database',
    codeLanguage: 'bash',
    codeSnippet: `# Create a database and connect it to the app
gregale add postgres --app shop --with-migrations

# The orders as they were one minute before the release, as a second database
gregale postgres restore orders --name orders-before --point-in-time 2026-12-31T16:59:00Z

# Try the next migration on a copy that deletes itself after 2 hours
gregale postgres branch orders orders-try --ttl 2h`,
    proof: {
      ranOn: '2027-01-01',
      intro:
        'We gave a small shop a new PostgreSQL 17 database with 20,000 orders. Then we released a version whose migration dropped a column and deleted 5,000 orders. We restored a copy from before that release and counted.',
      results: [
        { label: 'New database, connected to the app', value: '29 seconds' },
        { label: 'The app itself tries to drop the column', value: 'Refused by PostgreSQL' },
        { label: 'Copy from before the bad release, ready', value: '15 seconds' },
        { label: 'Orders in that copy', value: '20,000 of 20,000, with the same total' },
        { label: 'Copy of the live database for a test, ready', value: '14 seconds' },
        {
          label: 'First query after the database slept, five times',
          value: '0.9 to 2.4 seconds',
        },
      ],
      note: 'We measured from a laptop in Istanbul. With the database awake the same request took 0.17 seconds, and a request without a database took 0.16.',
    },
    highlights: [
      {
        title: 'Go back to a second, not to last night',
        detail:
          'Pick any moment in the last 7 days. The restore creates a second database and leaves the original alone, so your team can compare the two before changing anything.',
      },
      {
        title: 'Try the migration on a real copy',
        detail:
          'A branch has the same tables and rows as production. Run the migration there, look at the result, and let the copy delete itself.',
      },
      {
        title: 'A bug in the app cannot drop a table',
        detail:
          'With the migration option there are two logins. The app reads and writes rows, and only the release step can change the schema.',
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
    limits: [
      'Needs Hobby or higher. Hobby includes 1 database with 1 GiB, Pro 3 databases with 5 GiB, Scale 10 databases with 20 GiB.',
      'Each plan includes time awake, which its databases share. One small database can be awake about 3 hours a day on Hobby, about 10 hours a day on Pro and all day on Scale. At the limit your databases stop until the 1st of the next month or an upgrade, and they keep their data.',
      'Each database runs in one zone with no standby server. If that zone has an outage, the database is unavailable until it recovers.',
      'The restore window is 7 days. For a longer history, export a dump on a schedule.',
      'The first query after a sleep is slow, 0.9 to 2.4 seconds in our test. Set a longer wait if that matters to your users.',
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
        question: 'Can we bring our existing Postgres database?',
        answer:
          'Yes. The import guide copies a database with standard PostgreSQL tools. In our test a direct copy of 4 million rows and three indexes, 878 MB in total, took 30 seconds between two databases on Gregale.',
      },
      {
        question: 'Can we keep our current database provider?',
        answer:
          'Yes, on Pro and Scale. Set its connection string as a secret on the app. You then use that provider for backups and restores.',
      },
      {
        question: 'Does a restore overwrite the database?',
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
    headline: 'Object storage: private files for your customers, shared by links that expire',
    summary:
      'A private S3-compatible bucket, connected to your app with one command. Share one file by a link that expires, and take uploads straight into storage.',
    problem:
      'Your product keeps contracts, invoices and exports for other companies. With Amazon S3 that starts with an AWS account, an IAM user, a policy file and two keys to keep secret. One wrong line in the policy and one customer can open another customer’s contract.',
    overview:
      'One command creates a private bucket and connects it to your app. The app gets its own credentials, limited to that bucket, so nobody on the team copies keys around. Any S3 library works with them.',
    publishedOn: '2026-12-25',
    updatedOn: '2027-01-02',
    lead: {
      facts: [
        { value: '5.6 s', label: 'from one command to a private bucket connected to the app' },
        { value: '7 of 7', label: 'attempts to misuse a link were refused' },
        { value: '65 s', label: 'after we made a 60-second link, it no longer worked' },
      ],
      picture: {
        name: 'object-storage',
        width: 652,
        height: 690,
        mobileWidth: 412,
        mobileHeight: 778,
        alt: 'A bucket in the Gregale console: it holds 8 files, is private, and lists the app and the two keys that can read it, above its folders and files.',
        caption:
          'A bucket in the console, with example data. The first lines say who can read the files.',
      },
      planNote:
        'Pro includes 50 GiB of files and 500 GiB of downloads a month. Scale includes 200 GiB and 2,000 GiB. Downloads are never billed.',
    },
    codeTitle: 'Create a bucket and share one file',
    codeLanguage: 'bash',
    codeSnippet: `# Create a private bucket and connect it to the app
gregale add bucket contracts --app my-api

# Upload a file, then make a link that stops working after 15 minutes
gregale bucket upload my-api BUCKET_ID customers/7/contract.pdf ./contract.pdf
gregale bucket sign my-api BUCKET_ID customers/7/contract.pdf --expires 15m

# A link for one upload, with a fixed size and type
gregale bucket sign my-api BUCKET_ID customers/7/scan.pdf --method PUT \\
  --size-bytes 2400000 --content-type application/pdf`,
    proof: {
      ranOn: '2027-01-01',
      intro:
        'We stored a 2.4 MB contract for one customer and made a link that lasts 60 seconds. Then we tried to get around it, and did the same with a link for an upload.',
      results: [
        { label: 'Bucket created and connected to the app', value: '5.6 seconds' },
        { label: 'Download with the link', value: '200, every byte identical' },
        { label: 'Attempts to misuse a link', value: '7 of 7 refused' },
        {
          label: 'The same file without a signature, another customer’s file, a later end time',
          value: '403 each time',
        },
        { label: 'The 60-second link, tried again after', value: '65 seconds: 403' },
        { label: 'Upload link with a wrong size or a wrong type', value: '403 each time' },
        { label: 'Upload link, a second and different file', value: '409' },
      ],
      note: 'The same link still worked after 47 seconds, as it should.',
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
    headline: 'Pull request previews: your team clicks the change before it is merged',
    summary:
      'Each pull request gets its own running copy, with a link about 35 seconds after you open it. Production values stay out of it.',
    problem:
      'Your team shares one staging server. On Thursday three changes land there together, one of them breaks the page, and nobody knows which. Every one of them had been read and approved as a diff.',
    overview:
      'Connect the repository once. From then on each pull request gets a separate copy of the app, and of the services the app depends on. The link arrives as a comment on the pull request, next to a check that passes when the copy is running.',
    publishedOn: '2026-12-25',
    updatedOn: '2027-01-01',
    lead: {
      facts: [
        { value: '35 s', label: 'from opening the pull request to the first answer' },
        { value: '37 s', label: 'until a new push was running at the same link' },
        { value: '0 of 2', label: 'production values reached the preview' },
      ],
      picture: {
        name: 'pull-request-previews',
        width: 932,
        height: 222,
        mobileWidth: 412,
        mobileHeight: 288,
        alt: 'The list of pull request previews in the Gregale console: three open previews of api-gateway, for pull requests 42, 45 and 47, each with the day it expires.',
        caption:
          'Open previews of one app in the console, with example data. Each has its own address and an end date.',
      },
      planNote:
        'Pro keeps 5 previews open at the same time, and Scale 20. They sleep between clicks and use the compute time of your plan while they run.',
    },
    codeTitle: 'Connect once, then open pull requests',
    codeLanguage: 'bash',
    codeSnippet: `# Connect the app to its GitHub repository
gregale github link shop --repo octo/shop --branch main

# A value that only previews receive
gregale env set --app shop --env pr-preview MAIL_MODE=log-only

# Find the copy for pull request 42
gregale preview get --pr 42 --app shop
# https://pr-42-shop.gregale.app`,
    proof: {
      ranOn: '2027-01-01',
      intro:
        'We connected a small Node.js shop to a GitHub repository. Production had two settings, a payment key and a mail mode. Then we opened a pull request, pushed a second commit to it, and asked the preview which settings it could see.',
      results: [
        { label: 'Opening the pull request to the first answer', value: '35 seconds' },
        { label: 'Second push to the new version at the same link', value: '37 seconds' },
        { label: 'Production values that reached the preview', value: '0 of 2' },
        { label: 'The mail mode we had set for previews', value: 'Arrived' },
        { label: 'Production in the meantime', value: 'Same version, same settings' },
      ],
      note: 'The check on the pull request passed, and the comment with the link was there. After we closed the pull request the preview still answered, because it stays for 24 more hours.',
    },
    highlights: [
      {
        title: 'Everyone on the team can open it',
        detail:
          'The designer or product manager clicks the link on the pull request. Nobody has to check out the branch or install anything.',
      },
      {
        title: 'Its services come along',
        detail:
          'Services your app declares as dependencies are copied too. The preview calls its own API, and production does not notice.',
      },
      {
        title: 'Production secrets stay in production',
        detail:
          'A preview starts with none of your production values. You set separate test values that only previews receive.',
      },
      {
        title: 'It cleans up after itself',
        detail:
          'A closed pull request keeps its preview for 24 hours, so a late question still has a link. An open one that nobody touches ends after 7 days, or after a time you choose between 1 hour and 30 days.',
      },
      {
        title: 'Ready for browser tests',
        detail:
          'A CI job can wait for the preview and run Playwright against it. In our December 23 test this found a renamed field that the API tests had let through.',
      },
    ],
    limits: [
      'The number of open previews depends on the plan: Free 1, Hobby 2, Pro 5, Scale 20.',
      'A preview needs its own test keys and test database. No production data is copied for you.',
      'A preview takes over the access rules of the app. If production asks for a login or a token, the preview does too.',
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
        question: 'Our frontend is on Vercel. Can its preview use this backend?',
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
    title: 'Errors, logs and alerts',
    headline: 'Errors, logs and alerts: see which release broke it, then go back',
    summary:
      'Failed requests become one issue with the route and the release. Your team hears about it in Slack or PagerDuty, and one command goes back.',
    problem:
      'A customer writes that checkout does not work. Two of you open the logs, the error tracker and the deploy history, and try to line up the times. Twenty minutes later you know that yesterday’s release did it.',
    overview:
      'Gregale already sees every request and every release. So it groups failed requests by cause, notes the release they came with, and lists the routes that got worse after a deploy. Your team installs nothing for this.',
    publishedOn: '2026-12-25',
    updatedOn: '2027-01-01',
    lead: {
      facts: [
        { value: '13 s', label: 'from the first failed request to an issue in the list' },
        { value: '14.3 s', label: 'until the old version was serving again' },
        { value: '50 of 50', label: 'requests were answered after that' },
      ],
      picture: {
        name: 'error-tracking-and-logs',
        width: 892,
        height: 228,
        mobileWidth: 372,
        mobileHeight: 286,
        alt: 'The debugger in the Gregale console: two routes got worse in the serving release. /orders/{id} is 7 times slower and /webhooks/stripe fails 12% of the time. A button opens the affected requests.',
        caption:
          'The console after a bad release, with example data. This summary card is a preview.',
      },
      planNote:
        'Errors and alerts come with each paid plan. Pro keeps logs for 30 days and Scale for 90, so you can still answer a customer who asks about last week.',
    },
    codeTitle: 'From a complaint to a rollback',
    codeLanguage: 'bash',
    codeSnippet: `# What is failing right now?
gregale issues list --app shop

# Which routes got worse after the last release?
gregale debug regressions shop

# Go back to the version before
gregale rollback shop --wait`,
    proof: {
      ranOn: '2027-01-01',
      intro:
        'We released a version of a shop whose checkout failed for some orders, sent 150 requests and went back. The app had no error SDK. This is what the regression list showed.',
      language: 'text',
      output: `GET /checkout  errors  active  0→40%  60 failed  2027-01-01T18:56:27Z`,
      results: [
        { label: 'Failed requests', value: '60 of 150' },
        { label: 'First failure to an issue in the list', value: '13 seconds' },
        {
          label: 'Listed as a route that got worse',
          value: '4 minutes 41 seconds after the last failure',
        },
        { label: 'Rollback until the old version served again', value: '14.3 seconds' },
        { label: 'Requests after the rollback', value: '50 of 50 answered' },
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
        title: 'Alerts where your team already is',
        detail:
          'Send alerts to Slack, PagerDuty, email or a webhook. Presets cover an app that is down, a high error rate, slow answers, memory and spending.',
      },
      {
        title: 'Logs you can search and forward',
        detail:
          'Search by time, level or request. From Hobby up you can also send logs to your own tool as JSON or OpenTelemetry.',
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
        question: 'Do we have to add an SDK?',
        answer:
          'Not for failed requests, crashes and memory problems. Add one when you want stack traces or want to report errors your code catches itself.',
      },
      {
        question: 'Will Gregale roll back for us?',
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
    title: 'AI gateway',
    headline: 'AI gateway: a limit for each user that holds, and a second provider when one fails',
    summary:
      'Your app calls OpenAI, Anthropic or Gemini through a gateway that keeps the key and refuses calls over the limit you set per app, customer or user.',
    problem:
      'Your product has an AI feature and every customer shares one API key. One of them runs a script over the weekend, or an agent calls itself, and the bill is bigger than the month before. The provider’s budget email arrives after the money is spent.',
    overview:
      'Store the provider key once. Your apps call a private address instead, and the gateway counts tokens and cost before it passes a call on. The key never enters an app or a laptop.',
    publishedOn: '2026-12-25',
    updatedOn: '2027-01-02',
    lead: {
      facts: [
        { value: '9 of 40', label: 'calls at once were answered, and the limit was not passed' },
        { value: '10 of 10', label: 'calls answered while the preferred provider was down' },
        { value: '8 to 12 ms', label: 'to refuse a call from a user over the limit' },
      ],
      picture: {
        name: 'ai-gateway',
        width: 932,
        height: 454,
        mobileWidth: 412,
        mobileHeight: 254,
        alt: 'AI usage for one day in the Gregale console: 1,655,000 tokens and $20.25 against their limits, with requests, errors, tokens and cost for three models.',
        caption:
          'One day of AI usage in the console, with example data. Tokens and cost stand next to their limits.',
      },
      planNote:
        'The gateway is in beta on Hobby, Pro and Scale. You pay the AI provider directly, and Gregale adds nothing to its price.',
    },
    codeTitle: 'Add a provider, then set the limits',
    codeLanguage: 'bash',
    codeSnippet: `# Store the key and connect it to the app
OPENAI_API_KEY=... gregale add ai --app my-api --provider openai

# At most $25 a day for the app and 200,000 tokens a day for one user
gregale ai policy INTEGRATION_ID --daily-cost 25 --user-daily-tokens 200000

# When the first provider fails, the second one answers
gregale ai routes create --name answers --format openai \\
  --target FIRST_ID:MODEL --target SECOND_ID:MODEL`,
    proof: {
      ranOn: '2027-01-01',
      intro:
        'We set small limits and tried to break them, with one user and then with 40 calls at the same moment. Then we made the preferred provider fail. Two test providers of our own stood in for the AI companies, so we could count every call that arrived.',
      results: [
        { label: 'One user, limit 250 tokens, four calls of 100', value: '2 answered, 2 refused' },
        { label: 'Another user right after that', value: 'Answered' },
        {
          label: '40 calls at once with 1,000 tokens left',
          value: '9 of 40 answered, 900 tokens used',
        },
        { label: 'Time to refuse a single call', value: '8 to 12 ms' },
        { label: 'Calls answered while the preferred provider was down', value: '10 of 10' },
        { label: 'A whole call through the gateway', value: '14 to 26 ms' },
      ],
      note: 'The gateway keeps a little room for each answer, so 9 calls fitted and not 10. With 40 calls at once, a refusal took 68 to 136 ms. Our test providers answer at once. A real model usually needs seconds.',
    },
    highlights: [
      {
        title: 'The limit is checked before the call',
        detail:
          'Each call reserves its longest possible answer first. That is why 40 calls at once could not go over the limit in our test.',
      },
      {
        title: 'A limit for each customer and each user',
        detail:
          'Send your user’s ID with the call and one person can no longer use up everybody’s budget. In our test the next user was answered while the first one was refused.',
      },
      {
        title: 'The key stays out of your app',
        detail:
          'A leaked environment, a log line or a bug in a package cannot expose a key the app never had.',
      },
      {
        title: 'A second provider for the bad day',
        detail:
          'List two providers and the second answers when the first fails. You can also send 10% of calls to a new model and compare cost and errors.',
      },
      {
        title: 'You pay the provider directly',
        detail:
          'Use your own account at OpenAI, Anthropic, Google, Azure or Amazon Bedrock. Gregale adds nothing to their price.',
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
    headline: 'Feature flags and analytics: one customer first, and off again in 1.3 seconds',
    summary:
      'Turn a feature on for one customer, then for 10%, then for all, without a release. Turn it off on the next request, and see whether people finish.',
    problem:
      'The new checkout is ready. Sales has promised it to one customer, and nobody wants all customers on it at noon on a Friday. Without a switch the choice is all or nothing, and turning it off means another release while customers wait.',
    overview:
      'Your code asks whether a feature is on for this customer. Anyone on the team with access changes the answer with one command, and no release is needed.',
    publishedOn: '2026-12-25',
    updatedOn: '2027-01-02',
    lead: {
      facts: [
        { value: '1.3 s', label: 'from the emergency command to the old version for everyone' },
        { value: '15 s', label: 'until a feature was on for one chosen customer' },
        { value: '50%', label: 'is where a staged rollout stayed while the new version failed' },
      ],
      planNote:
        'Flags work on every plan. Pro records 1 million events a month for analytics and A/B tests, and Scale 5 million.',
    },
    codeTitle: 'From one customer to everyone',
    codeLanguage: 'bash',
    codeSnippet: `# Create the switch. It starts off, and the command prints the code to add.
gregale flag init new-checkout

# On for one customer
gregale flag rule create new-checkout --id pilot --customer ref:north-shipping

# 10% of customers, then 50%, then all, one healthy hour at a time
gregale flag rollout set new-checkout 10 --stages 10,50,100 --every 1h

# Something is wrong: everyone gets the old version
gregale flag kill set new-checkout`,
    proof: {
      ranOn: '2027-01-01',
      intro:
        'We ran the example app with two customers and turned the new checkout on for one of them. Then we used the emergency switch. In a second round we made the new checkout fail on purpose during a rollout that was set to grow from 50% to 100% after one healthy minute.',
      language: 'text',
      output: `North Shipping   {"checkout":"one-page","reason":"rule_match"}
South Foods      {"checkout":"classic","reason":"default"}`,
      results: [
        { label: 'On for one customer, from the command', value: '15 seconds' },
        { label: 'The other customer at that moment', value: 'Old checkout' },
        { label: 'Emergency switch, from the command', value: '1.3 seconds' },
        { label: 'After the switch', value: 'Old checkout for both' },
        { label: 'Stage while the new checkout failed', value: '50%, it did not move to 100%' },
      ],
      note: 'Errors hold a stage where it is. They do not turn the feature off. That is what the emergency switch is for, or a metric on the rollout that sends it back.',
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
          'Set stages such as 10%, 50% and 100%. Each one waits for a healthy hour, and a stage with too many errors stays where it is. If you name a metric and it clearly drops, the rollout goes back.',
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
          'A gradual release moves a share of requests to a new version of the whole app. A flag turns on one feature for chosen customers inside the same version. You can release first and turn the flag on later.',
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
    title: 'Redis-compatible cache (Valkey)',
    headline:
      'Redis-compatible cache (Valkey): private to your apps, and your keys survive its sleep',
    summary:
      'Add a cache for sessions, counters and rate limits with one command. It has no public address, and every Redis library works with it.',
    problem:
      'Two copies of your API need to share sessions and one rate limit. A hosted Redis is another vendor to approve, another password to rotate and another bill. Many of them run all night for an internal tool that nobody opens after six.',
    overview:
      'Gregale runs Valkey, the open fork of Redis, in its own virtual machine. Your app gets the address as REDIS_URL, so there is no password to pass around the team. Your Redis library does not need to change.',
    publishedOn: '2026-12-25',
    updatedOn: '2027-01-02',
    lead: {
      facts: [
        { value: '0.26 ms', label: 'for a typical counter update, measured inside the app' },
        { value: '10 of 50', label: 'requests passed a shared limit of 10, sent at once' },
        { value: '159 ms', label: 'for the first command after the cache had slept' },
      ],
      planNote:
        'Pro has room for 3 caches and Scale for 10, up to 512 MB each. A cache uses the running hours of the plan and no app slot.',
    },
    codeTitle: 'Add a cache to an app',
    codeLanguage: 'bash',
    codeSnippet: `# Create it and connect it to the app in this folder
gregale add redis sessions

# Or create one by itself, choose the size and connect it
gregale redis create sessions --memory 128
gregale redis bind sessions --app my-api`,
    proof: {
      ranOn: '2027-01-01',
      intro:
        'We connected a 128 MB cache to a Node.js app and used it as a counter and as a rate limit. We released the app again, left the cache alone until it slept, and kept counting.',
      results: [
        { label: 'Cache created', value: '15 seconds' },
        { label: 'Typical counter update, two runs of 500', value: '0.26 ms and 0.23 ms' },
        { label: 'Let through by a limit of 10, 50 requests at once', value: '10 of 50' },
        { label: 'Counter after a new release of the app', value: 'Continued from 1 to 2' },
        { label: 'First command after the cache slept', value: '159 ms, counter from 3 to 4' },
        { label: 'Address reachable from the internet', value: 'None' },
      ],
      note: 'We set the cache to sleep after 5 quiet minutes for this test. The default is 15.',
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
        question: 'How much of our plan does a cache use?',
        answer:
          'It uses the running hours in your plan, like an app. A 128 MB cache counts as 208 MB while it runs, about 154 GB-hours in a month if it never sleeps. Pro includes 1,000 and Scale 3,000.',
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
    headline:
      'Custom domains: two DNS records, HTTPS included, and a report that names what is missing',
    summary:
      'Point your domain at your app with two DNS records. The certificate is issued and renewed for you, with no fee for each domain.',
    problem:
      'A new customer wants the product on their own address by Monday. Then come the questions between you, them and their IT team: which record goes where, who renews the certificate, and why does the browser still show a warning after an hour?',
    overview:
      'Add the domain and Gregale prints the exact records to create. One proves the domain is yours, the other sends visitors to your app. The certificate follows by itself, and one command says which step is still open.',
    publishedOn: '2026-12-25',
    updatedOn: '2027-01-02',
    lead: {
      facts: [
        { value: '2.3 s', label: 'from the command to two records, ready to copy' },
        { value: '5 checks', label: 'in the report, each open one with the record that fixes it' },
        { value: 'None', label: 'is how many certificates a name without proof received' },
      ],
      picture: {
        name: 'custom-domains',
        width: 940,
        height: 744,
        mobileWidth: 420,
        mobileHeight: 988,
        alt: 'The domains of a team in the Gregale console: one waits for a TXT record that is shown with name and value, and two others are live over HTTPS.',
        caption:
          'The domains page in the console, with example data. A domain that is not ready shows the record it waits for.',
      },
      planNote:
        'Domains have no fee on any plan. Pro and Scale add wildcards, so each of your customers can have a subdomain.',
    },
    codeTitle: 'Add a domain and check it',
    codeLanguage: 'bash',
    codeSnippet: `# Prints the two records to add at your DNS provider
gregale domain create --app my-api --domain app.example.com

# Says which of the five checks is open, and how to close it
gregale domain doctor app.example.com`,
    proof: {
      ranOn: '2027-01-01',
      intro:
        'We added a name that we do not own, to see what happens when somebody claims a domain without proof. This is the report twenty minutes later, shortened.',
      language: 'text',
      output: `[fail]    dns_record         no DNS record resolves at app.harbor-demo.example.com
                            fix: Set CNAME app.harbor-demo.example.com → edge.gregale.dev
[pending] tls_certificate    ownership not verified: the _faas-verify TXT record
                            has not been seen, and no certificate is issued until it is
[ok]      caa_permits        CAA permits certificate issuance`,
      results: [
        { label: 'From the command to the two records', value: '2.3 seconds' },
        { label: 'What the report looks at', value: '5 checks, 3 of them open here' },
        { label: 'Certificate without the proof record', value: 'None' },
      ],
      note: 'We did not connect a real domain in this run, so we have no time of our own for the certificate here.',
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
          'The report checks the DNS record, the target, the certificate and two settings that block it. Each open check names the record to add, so you can send it to your customer’s IT team.',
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
    title: 'Teams and audit log',
    headline: 'Teams and audit log: the right access for each person, and who changed what',
    summary:
      'Invite your team with one of five roles, keep deploy keys when someone leaves, and look up who changed what in the last 90 days.',
    problem:
      'The whole team shares one login because that was easy in the first week. Now a contractor has left, nobody wants to change the password, and somebody deleted a domain on Tuesday. Nobody knows who.',
    overview:
      'Create an organization, invite people by email and give each one a role. Apps, databases and the bill belong to the organization and not to one person. Gregale writes down changes from the first day.',
    publishedOn: '2026-12-25',
    updatedOn: '2027-01-01',
    lead: {
      facts: [
        { value: '17 of 17', label: 'deploys and rollbacks we looked up named who asked for them' },
        { value: '55 of 59', label: 'changes we made in that test were in the audit log' },
        { value: '0 steps', label: 'of setup before the log wrote down the first change' },
      ],
      picture: {
        name: 'teams',
        width: 932,
        height: 400,
        mobileWidth: 412,
        mobileHeight: 452,
        alt: 'The People page of an organization in the Gregale console: four members with the roles Owner, Billing, Developer and Admin.',
        caption: 'People and roles in the console, with example data.',
      },
      planNote:
        'Pro covers 50 people and Scale 200, and you pay nothing extra for each person. The organization has a plan of its own.',
    },
    codeTitle: 'Create a team and look back',
    codeLanguage: 'bash',
    codeSnippet: `# Create the organization and invite a developer
gregale org create --name "Acme" acme
gregale --org acme billing plan pro
gregale org members invite --org acme --email ada@example.com --role developer

# A deploy key that belongs to the team
gregale org key create ci-deploy --org acme --scopes deploy:write

# Who deployed, and what else changed in the last day?
gregale org activity --org acme
gregale audit list --since 24h`,
    proof: {
      ranOn: '2027-01-01',
      intro:
        'In one long session we created, changed and released seven test apps, from the command line and from GitHub. Then we compared our own list of commands with the records. These are three lines from the activity list.',
      language: 'text',
      output: `2027-01-01 19:12 UTC  GitHub Actions deployed pr-19-parcel-git
2027-01-01 19:11 UTC  GitHub Actions deployed parcel-git
2027-01-01 19:10 UTC  Deployment of parcel-git failed (requested by GitHub Actions)`,
      results: [
        { label: 'Changes in the audit log', value: '55 of 59' },
        { label: 'Deploys and rollbacks in the activity list', value: '17 of 17, with who asked' },
        { label: 'Setup needed for both', value: '0 steps' },
        { label: 'A new app in the audit log', value: 'Names the coding agent that created it' },
      ],
      note: 'The four changes missing from the audit log were new versions of existing apps, released with the option to skip the steps. The activity list has them.',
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
        title: 'Changes are written down without setup',
        detail:
          'Apps, secrets, domains, members and billing. Events are kept for 90 days and nobody can edit them, on every plan.',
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
    limits: [
      'Organizations are in beta. An organization has its own plan, and it needs Hobby or higher for more than one person.',
      'A new version of an existing app that is released at once, without steps, is missing from the audit log today. Look in the activity list for it.',
      'The activity list leaves out deploys of a whole project with several services. It also shows a rollback that Gregale did by itself under the owner’s name.',
      'The five roles are fixed, and a role applies to the whole organization. Use a second organization to keep a contractor away from some apps.',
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
        question: 'Do we pay for each person?',
        answer:
          'No. Each paid plan includes a number of seats: 10 on Hobby, 50 on Pro and 200 on Scale.',
      },
      {
        question: 'Can we move our existing apps into an organization?',
        answer:
          'Yes. One command moves an app, or a project with all its apps. It opens a page in the browser where an owner or admin of both sides confirms the move.',
      },
    ],
  },
];
