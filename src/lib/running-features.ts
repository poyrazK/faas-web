import type { Feature } from './features.ts';

/**
 * Product pages about running an app in production, under `/features/<slug>`:
 * undoing deletes, secrets, reliability, leaving, alerts, Compose, workflows
 * and schedules. Same shape and rules as `product-features.ts`.
 *
 * Every number in `proof` comes from a run we made on the date in `ranOn`.
 * Re-run it before changing a number.
 *
 * Loaded by `scripts/prerender.mjs` with plain Node: no JSX, no `?raw`.
 */
export const RUNNING_FEATURES: readonly Feature[] = [
  {
    slug: 'recover-deleted-data',
    group: 'running',
    category: 'Safety',
    maturity: 'GA',
    plans: 'Apps on all plans; databases from Hobby',
    title: 'Undo a delete',
    headline: 'Undo a delete: the app was back in 1.6 seconds, the database in 1.7',
    summary:
      'Bring back a deleted app or database for 7 days. The app returns with its secrets, schedules and alerts, and the database with every row.',
    problem:
      'Somebody cleans up old test projects, and one of them was not a test. Or a coding agent runs a delete with the wrong name. Now one person looks for a backup, another writes to support, and the rest of the team waits.',
    overview:
      'Deleting on Gregale starts a 7-day wait. Until it ends, one command puts the app or the database back. For rows that a bad query removed, you restore a copy from the second before and take out what is missing.',
    publishedOn: '2026-12-25',
    updatedOn: '2027-01-02',
    lead: {
      facts: [
        { value: '1.6 s', label: 'until the deleted app answered again' },
        { value: '1.7 s', label: 'until the deleted database was ready again' },
        { value: '120,139', label: 'rows before the delete, and as many after' },
      ],
      picture: {
        name: 'recover-deleted-data',
        width: 932,
        height: 416,
        mobileWidth: 412,
        mobileHeight: 626,
        alt: 'Recently deleted apps in the Gregale console: three can be restored, with the date and the days left next to a restore button, and two are past their 7 days.',
        caption:
          'Deleted apps in the console, with example data. Each row says until when you can bring it back.',
      },
      planNote:
        'A deleted app can come back on every plan. Databases start with Hobby. Pro includes 3 and Scale 10, and a deleted one counts until its 7 days are over.',
    },
    codeTitle: 'Four mistakes and how to take them back',
    codeLanguage: 'bash',
    codeSnippet: `# The wrong app was deleted
gregale app restore my-api

# The wrong database was deleted
gregale postgres recover orders

# The right database, but the wrong rows: get a copy from before
gregale postgres restore orders --name orders-before --point-in-time 2026-12-24T09:00:00Z

# A secret was replaced with a bad value
gregale env rotate --undo STRIPE_KEY --app my-api --restart`,
    proof: {
      ranOn: '2027-01-02',
      intro:
        'We deleted a running app that had a secret, two schedules and two alert rules. Its address answered 404. We ran the restore command and kept asking the address until it answered again. Then we did the same with its database.',
      results: [
        { label: 'First correct answer after starting the restore', value: '1.6 seconds' },
        { label: 'Secret, both schedules, both alert rules', value: 'All back' },
        { label: 'Deleted database ready after the recover command', value: '1.7 seconds' },
        { label: 'First correct answer from the app that reads it', value: '5.7 seconds' },
        { label: 'Customers and orders in it, before and after', value: '120,139 both times' },
      ],
      note: 'Part of the 5.7 seconds was connecting the app to the database again. Gregale does not delete a database while an app is connected, so we had to disconnect it first.',
    },
    highlights: [
      {
        title: 'The app comes back whole',
        detail:
          'You do not only get the code back. The secrets, the schedules and the alert rules return with it, on the same address.',
      },
      {
        title: 'A database in use refuses to be deleted',
        detail:
          'While an app is connected, the delete command stops and says so. You also have to type the name. That alone catches the wrong terminal window.',
      },
      {
        title: 'Rows, not only databases',
        detail:
          'Pick any second in the last 7 days and get a second database from that moment. The original stays as it is, so you can compare and copy back only what is missing.',
      },
      {
        title: 'A bad secret is one command away from the old one',
        detail:
          'Earlier values stay encrypted for 30 days, up to 10 for each name. In our run the old value was live again about 2 seconds after the command.',
      },
      {
        title: 'Your account waits too',
        detail:
          'If you delete the whole account, nothing happens for 30 days. You can change your mind until then.',
      },
    ],
    limits: [
      'After 7 days, or after you purge something on purpose, it is gone. We cannot bring it back.',
      'Files are different. A deleted or overwritten object in a bucket cannot be undone, so keep a second copy of files you cannot make again.',
      'An app that uses a database is disconnected from it when you delete the app. After the restore, connect the two again with one command.',
      'A deleted app or database keeps its name during the 7 days, and a database still counts toward the number your plan includes.',
      'Our test app used its gregale.app address. If yours has its own domain, check after a restore that the domain answers too.',
    ],
    elsewhere: [
      'Pick Amazon RDS when you must keep backups for longer than a week. It keeps a snapshot you made by hand until you delete it.',
      'Add a dump to storage at another company when one account should never be able to remove the last copy. That is worth doing on Gregale too.',
    ],
    docSlugs: [
      { slug: 'postgres-delete-recover', label: 'Delete and recover a database' },
      { slug: 'postgres-point-in-time-restore', label: 'Restore to a point in time' },
      { slug: 'apps', label: 'Manage and restore apps' },
      { slug: 'secrets-rotate', label: 'Undo a secret change' },
      { slug: 'account-export-delete', label: 'Export or delete your account' },
    ],
    articleSlugs: [
      'recover-deleted-postgres-database',
      'undo-bad-delete-postgres-point-in-time-restore',
      'prove-postgres-backup-restores',
    ],
    faq: [
      {
        question: 'Does the restored app use the same URL?',
        answer:
          'Yes. The name is reserved for the 7 days, so nobody else can take it, and the app answers on the same address again.',
      },
      {
        question: 'Can I free the name before the 7 days are over?',
        answer:
          'Yes. Purge the app or the database. That removes it at once and cannot be undone, so Gregale asks you to confirm.',
      },
      {
        question: 'Can a coding agent still delete everything?',
        answer:
          'It can delete what its key allows. Give it a deploy token for one app: that token can deploy, but it cannot delete the app. And what it does delete with a wider key can be brought back for 7 days, unless it also purges it.',
      },
    ],
  },
  {
    slug: 'secrets-and-keys',
    group: 'running',
    category: 'Security',
    maturity: 'GA',
    plans: 'Free, Hobby, Pro, Scale',
    title: 'Secrets and keys',
    headline: 'Secrets and keys: replace a leaked key in 2.7 seconds, and undo it in two',
    summary:
      'Change a leaked key without a build or a deploy, and take it back if the new one is wrong. Values are encrypted, and nobody can read them back.',
    problem:
      'A payment key ends up in a public repository at four in the afternoon. Three services use it. Somebody has to find out who may change it, start three deploys and hope that nobody pasted a space at the end. Until that is done, the old key works for whoever found it.',
    overview:
      'A secret belongs to an app and is stored encrypted. One command replaces it. Gregale starts a copy of the app with the new value first and stops the old copy after. The code stays the same, so there is no build and no release to review.',
    publishedOn: '2026-12-25',
    updatedOn: '2027-01-02',
    lead: {
      facts: [
        { value: '2.7 s', label: 'until the app answered with the new key' },
        { value: '2.0 s', label: 'to go back to the old key' },
        { value: '172 of 172', label: 'requests were answered during both changes' },
      ],
      picture: {
        name: 'secrets-and-keys',
        width: 932,
        height: 276,
        mobileWidth: 412,
        mobileHeight: 352,
        alt: 'The secrets of one app in the Gregale console: four names, such as DATABASE_URL and STRIPE_SECRET_KEY, each in use and with the time of its last change.',
        caption:
          'The secrets of one app in the console, with example data. You see names and dates, and never a value.',
      },
      planNote:
        'Secrets work the same on every plan. Pro has room for 50 account keys and Scale for 200, so each person and each pipeline can have its own.',
    },
    codeTitle: 'Change a key, check it, take it back',
    codeLanguage: 'bash',
    codeSnippet: `# Put the new value in, without leaving it in your shell history
printf 'STRIPE_KEY=%s\\n' "$NEW_KEY" | gregale env rotate --app my-api --from-stdin --restart

# Did the app get it?
gregale env list --app my-api

# The new key was wrong: go back
gregale env rotate --undo STRIPE_KEY --app my-api --restart

# After a leak: destroy the old values
gregale env version purge STRIPE_KEY --app my-api`,
    proof: {
      ranOn: '2027-01-02',
      intro:
        'We sent five requests a second to an app and replaced one of its secrets while they came in. Some seconds later we took the change back. The app reported which value it was using.',
      results: [
        { label: 'First answer with the new key, after the command', value: '2.7 seconds' },
        { label: 'First answer with the old key again', value: '2.0 seconds' },
        { label: 'Requests answered during both changes', value: '172 of 172' },
        { label: 'The slowest of them', value: '0.4 seconds' },
        { label: 'Builds and deploys needed', value: 'None' },
        {
          label: 'A wrong value that broke another app, put back by Gregale',
          value: 'After 12 seconds',
        },
      ],
      note: 'For the last row we gave a second app a wrong value after 13 minutes of normal visits. Until the old value was back, 25 requests failed.',
    },
    highlights: [
      {
        title: 'Nobody reads it back',
        detail:
          'After you save a secret, the dashboard, the command line and the API show its name and its age, never the value. The app is the only reader.',
      },
      {
        title: 'A wrong value goes back by itself',
        detail:
          'After you set a new value, Gregale watches the first answers for 10 minutes. If at least half of them fail and the app was fine before, it puts the old value back and restarts the app. A key that you rotated or deleted stays changed, because you may have done that after a leak.',
      },
      {
        title: 'One value for many apps',
        detail:
          'Put a key that five services share into a group. Change it once, and the command restarts every app that still runs the old value.',
      },
      {
        title: 'GitHub deploys without a stored key',
        detail:
          'GitHub Actions proves who it is with a short-lived identity. There is no Gregale key in the repository settings, so there is none to leak.',
      },
      {
        title: 'A token that can only deploy one app',
        detail:
          'Other build systems get a deploy token. It works for one app, runs out after 90 days unless you choose another date, and cannot delete or rename the app.',
      },
      {
        title: 'Keys that end by themselves',
        detail:
          'Account keys stop working after a year, keys for agents after 90 days, and the keys from a login after 30 days. Creating one sends you an email.',
      },
    ],
    limits: [
      'Gregale cannot show you a secret again. Keep your own copy in a password manager.',
      'A process that is already running keeps the value it started with. Use the restart option to change it now; otherwise the app gets it at its next start.',
      'Two changes shortly after each other count as one. If the second is bad, Gregale goes back to the state before both. If the app was already failing in the hour before, the new value stays.',
      'Anyone who can change the code of an app can make that code print a secret. Limit who may deploy to production.',
      'Running a command on your laptop with the app’s secrets works for test environments only, and needs a code from your authenticator app. Production values never leave the platform.',
      'Free has 3 account keys, Hobby 10, Pro 50 and Scale 200.',
    ],
    elsewhere: [
      'Pick HashiCorp Vault when every connection needs its own short-lived password, or when systems outside Gregale read the same secrets.',
      'Pick Doppler or Infisical when your apps run on several platforms and you want one place for all their secrets.',
    ],
    docSlugs: [
      { slug: 'secrets-set', label: 'Add and change secrets' },
      { slug: 'secrets-rotate', label: 'Rotate and undo' },
      { slug: 'secret-groups', label: 'Share one secret' },
      { slug: 'github-deploy-tokens', label: 'Deploy tokens' },
      { slug: 'api-keys', label: 'API keys and scopes' },
      { slug: 'secrets-rotation-reminders', label: 'Rotation reminders' },
    ],
    articleSlugs: [
      'zero-restart-secret-rotation',
      'share-one-secret-across-apps',
      'deploy-from-github-actions-without-api-key',
      'fail-ci-when-production-secret-is-missing',
      'let-coding-agent-set-up-app-without-seeing-secrets',
    ],
    faq: [
      {
        question: 'How does my app read a secret?',
        answer:
          'As an environment variable, like on every other host. You do not need a library or a call to a secrets service.',
      },
      {
        question: 'Can I import my .env file?',
        answer:
          'Yes. One command reads the file and stores every value encrypted. You can then delete the file.',
      },
      {
        question: 'Can Gregale remind us to change a key?',
        answer:
          'Yes. Say how often a key should change, for example every 90 days. Gregale marks the ones that are due, and your build can fail when one is overdue.',
      },
      {
        question: 'Does Gregale find secrets in my code?',
        answer:
          'Every deploy is scanned for known kinds of keys before it goes live. It is a safety net and does not find everything, so do not rely on it alone.',
      },
    ],
  },
  {
    slug: 'reliability',
    group: 'running',
    category: 'Operations',
    maturity: 'GA',
    plans: 'Free, Hobby, Pro, Scale',
    title: 'How Gregale stays up',
    headline: 'How Gregale stays up: we broke an app four ways and counted the failed requests',
    summary:
      'A release that cannot start never gets a visitor, and a crashed app is back within 2 seconds. With the cases that Gregale does not cover well yet.',
    problem:
      'You are about to put paying customers on a platform your team does not know. Every home page says reliable. You want to know what happens at 3 a.m. when the process dies, and who tells you.',
    overview:
      'We killed the process of a small app, made one copy hang, released a version that cannot start and made a normal release. Requests kept coming the whole time. Below is what failed, how each case is handled, and where you need more than we offer today.',
    publishedOn: '2026-12-25',
    updatedOn: '2027-01-01',
    lead: {
      facts: [
        {
          value: '0 of 152',
          label: 'requests failed while we released a version that cannot start',
        },
        {
          value: '9 of 152',
          label: 'failed when we killed the process four times, with two copies',
        },
        { value: '43 to 52 s', label: 'until a copy that hangs was replaced, our weakest result' },
      ],
      picture: {
        name: 'reliability',
        width: 908,
        height: 298,
        mobileWidth: 388,
        mobileHeight: 568,
        alt: 'The health card of an app in the Gregale console: healthy, a release is serving, 2 of 2 copies are ready and 0 of 1,240 requests failed.',
        caption: 'The health of one app in the console, with example data. This card is in beta.',
      },
      planNote:
        'For customers who pay you, keep two copies running. That needs Pro or Scale. Two copies with 512 MB use about 731 of the 1,000 GB-RAM-hours that Pro includes each month.',
    },
    codeTitle: 'The settings that matter most',
    codeLanguage: 'yaml',
    codeSnippet: `# gregale.yaml
hosting:
  port: 8080
  health: /healthz        # a new version must answer here before it gets visitors
  readiness_probe:
    path: /readyz         # a copy that loses its database stops getting requests

lifecycle:
  restart_policy: on-failure
  stop_grace_period_s: 15 # time to finish open requests before a stop

# Then keep two copies running:
#   gregale app scale shop --min 2 --max-concurrency 3`,
    proof: {
      ranOn: '2027-01-01',
      intro:
        'We sent about 4 requests a second to a small Node.js app from outside. This is what the command line said about the version that could not start.',
      language: 'text',
      output: `last output from your app:
  missing setting: refusing to start
Failed stage: snapshot prepare
Serving now: v1 (100% traffic)`,
      results: [
        { label: 'Process killed 4 times, one copy: failed requests', value: '14 of 151' },
        { label: 'Process killed 4 times, two copies: failed requests', value: '9 of 152' },
        { label: 'Longest wait for the next good answer after a kill', value: '1.9 seconds' },
        { label: 'Release that cannot start: failed requests', value: '0 of 152' },
        { label: 'Normal release: failed requests', value: '0 of 164' },
        { label: 'One of two copies hangs: replaced after', value: '43 to 52 seconds' },
        { label: 'All five parts on our status page, last 30 days', value: '100% uptime' },
      ],
      note: 'The output is shortened. Until the hanging copy was replaced, it kept getting about half of the requests, and those failed. We tried it twice. The second time Gregale also took the release back to the version before.',
    },
    highlights: [
      {
        title: 'A release is broken',
        detail:
          'A version that does not start never gets a visitor. One that starts but returns more errors gets 1% of requests first, and then goes back by itself.',
      },
      {
        title: 'Your process crashes',
        detail:
          'Gregale starts it again inside the same virtual machine. If it keeps crashing, the machine is replaced. An app that fails again and again is stopped, so it does not run up a bill all night.',
      },
      {
        title: 'Your app hangs',
        detail:
          'Gregale checks every few seconds that each copy still answers, and replaces one that does not. Count on up to a minute for that.',
      },
      {
        title: 'Another customer has a bad day',
        detail:
          'Each app runs in its own virtual machine with its own memory. A neighbor that runs out of memory takes down its own machine and not yours.',
      },
      {
        title: 'We have a bad day',
        detail:
          'The status page is public. It shows five parts of the platform, 30 days of history and three targets, and it shows the ones we miss. Your own monitoring can read it without a key.',
      },
      {
        title: 'Somebody deletes the wrong thing',
        detail:
          'Apps and databases can be brought back for 7 days, and a database can go back to any second in that time.',
      },
    ],
    limits: [
      'Apps run in one region today: Beauharnois in Quebec, Canada, on dedicated servers at OVHcloud. If that site has an outage, your app is down until it is over.',
      'There is no contract with an uptime number yet. We are working on one and have no date for it.',
      'A second copy helps less than it should. After a crash the broken copy still gets requests for about a second, and after a hang for up to a minute.',
      'Each managed database runs without a standby server. If its zone has an outage, it is unavailable until the zone recovers.',
      'We did not test the loss of a whole server for this page, so we give no time for it.',
      'We miss targets too. On January 1, 2027 our status page showed that starting a sleeping app took 1,275 ms at p95, longer than the target shown there. And 97.6% of builds succeeded, with a target of 99%.',
    ],
    elsewhere: [
      'Pick Fly.io when your app must run in several regions at the same time. Its Enterprise plan has a 99.9% uptime commitment.',
      'Pick AWS or Google Cloud when a customer contract demands failover between data centers for the app and the database.',
    ],
    docSlugs: [
      { slug: 'health-checks', label: 'Health checks and restarts' },
      { slug: 'rollouts-automatic-canary', label: 'How the default canary decides' },
      { slug: 'platform-status', label: 'Read the platform status' },
      { slug: 'scale-to-zero-keep-warm', label: 'Keep copies running' },
      { slug: 'subprocessors', label: 'Companies we use' },
      { slug: 'compliance', label: 'Compliance' },
    ],
    articleSlugs: [
      'deployment-health-checks',
      'canary-deploys',
      'sli-slo-sla-intermittent-traffic',
      'synthetic-uptime-checks-scale-to-zero',
    ],
    faq: [
      {
        question: 'Do you offer an uptime contract?',
        answer:
          'Not yet. We are working on it and have no date. Until then the public status page shows what we measure, including the misses.',
      },
      {
        question: 'Will you tell us when you have an outage?',
        answer:
          'The status page shows it, with updates. It does not send email. Point your own monitoring at the public status API to get a message.',
      },
      {
        question: 'Is a sleeping app a risk?',
        answer:
          'The first request after a quiet time takes longer while the app wakes up. If that is a problem, keep one copy running. You then pay for its memory all the time.',
      },
    ],
  },
  {
    slug: 'portability',
    group: 'running',
    category: 'Your data',
    maturity: 'GA',
    plans: 'Free, Hobby, Pro, Scale',
    title: 'Take your app with you',
    headline: 'Leave whenever you want, with your code, data, files and settings',
    summary:
      'Your app stays a normal app, your database is plain PostgreSQL and your files speak S3. We left our own platform to check, and here is what came out.',
    problem:
      'Every platform is easy to join. The question comes a year later, when prices change or a customer wants to host it themselves. Then you learn that the queue, the login and half of the code only work in one place.',
    overview:
      'Nothing on Gregale asks you to write your app for Gregale. It listens on a port and reads environment variables. For the rest, there is one command for each thing you would want to take along.',
    publishedOn: '2026-12-25',
    updatedOn: '2026-12-25',
    codeTitle: 'Everything you would pack',
    codeLanguage: 'bash',
    codeSnippet: `# The database, as a normal SQL dump
gregale app exec my-api --interactive --shell -- \\
  'pg_dump --no-owner --no-privileges "$DATABASE_URL"' > dump.sql

# All files, with any S3 tool
aws s3 sync s3://my-bucket ./files --endpoint-url https://s3.gregale.dev

# The services of a project, as a Docker Compose file
gregale project export shop --out compose.yaml

# Apps, releases, schedules and audit records, as JSON
gregale account export --no-secrets -o export.json`,
    proof: {
      ranOn: '2026-12-05',
      intro:
        'We built a small shop on Gregale with a database and a bucket. Then we moved it to a laptop, using only the commands above, and compared both sides.',
      results: [
        { label: 'Database dump to the laptop', value: '4.1 seconds' },
        { label: 'Restored into PostgreSQL 16 on the laptop', value: '9.7 seconds' },
        { label: 'Rows, totals and order numbers', value: 'All equal' },
        { label: 'Files, compared by checksum', value: 'Equal' },
        { label: 'Project as a Compose file', value: '2.3 seconds' },
        { label: 'Account records', value: '30 MB in 11.8 seconds' },
      ],
      note: 'The database was small: 5,000 orders and 1,000 customers. A large one takes longer.',
    },
    highlights: [
      {
        title: 'Your code has nothing of ours in it',
        detail:
          'If you have a Dockerfile, the same file builds anywhere. If you do not, you do not need one here, and you can add one on the day you leave. The SDKs are optional.',
      },
      {
        title: 'The database is PostgreSQL',
        detail:
          'Not something that looks like it. The dump restores into any PostgreSQL server, and any driver or ORM works before and after.',
      },
      {
        title: 'Files over the S3 API',
        detail:
          'Copy a whole bucket with the AWS command line or rclone. The same code can talk to another S3 provider after you change the address and the keys.',
      },
      {
        title: 'Settings as a Compose file',
        detail:
          'The export lists each service, its memory and its variables by name. Docker Compose reads it on any machine with Docker.',
      },
      {
        title: 'Your domain stays yours',
        detail:
          'You own the DNS record. Point it at the new place and the move is done, with no transfer to ask for.',
      },
    ],
    comparison: [
      {
        capability: 'How the app is written',
        typicalPaas: 'Often against functions, queues or storage of that platform',
        gregale: 'A server that listens on a port',
      },
      {
        capability: 'Getting the data out',
        typicalPaas: 'Depends on which database is behind it',
        gregale: 'A dump on every plan that has a database',
      },
      {
        capability: 'Getting the settings out',
        typicalPaas: 'Copy them from the dashboard',
        gregale: 'A Compose file and a JSON file',
      },
    ],
    limits: [
      'Secret values do not come out. Gregale never shows them again, so keep your own copy.',
      'The images Gregale built stay here. You build again from your source.',
      'Workflows, feature flags and the Data API use Gregale’s own code. If you build on them, plan time to replace them.',
      'The dump needs the PostgreSQL client in your app’s image, at the version of the database or newer.',
      'The build folders in an exported Compose file are a guess. Check them before you run it.',
    ],
    elsewhere: [
      'Pick Coolify or Dokku on your own server when you want to own the machine as well, and have the time to update and back it up.',
      'Pick Kubernetes when you must be able to move between clouds without changing how you deploy.',
    ],
    docSlugs: [
      { slug: 'account-export-delete', label: 'Export your account' },
      { slug: 'object-storage-s3-api', label: 'S3 API' },
      { slug: 'postgres', label: 'Managed PostgreSQL' },
      { slug: 'compose-deploy', label: 'Compose projects' },
    ],
    articleSlugs: ['leave-gregale-export-data', 'prove-postgres-backup-restores'],
    faq: [
      {
        question: 'Is there a fee for leaving?',
        answer:
          'No. The traffic for the copy counts toward your plan like any other traffic. You can move first and cancel later.',
      },
      {
        question: 'What happens to my data after I cancel?',
        answer:
          'When you delete the account, it waits for 30 days and is then removed. Until then you can export everything or change your mind.',
      },
      {
        question: 'Can I run Gregale myself?',
        answer:
          'Gregale is a hosted service. What you can run yourself is your app: a Dockerfile, a PostgreSQL dump and a folder of files.',
      },
    ],
  },
  {
    slug: 'alerts',
    group: 'running',
    category: 'Observability',
    maturity: 'Beta',
    plans: 'Hobby, Pro, Scale',
    title: 'Alerts',
    headline: 'Alerts: the team hears about rising errors a minute or two after they start',
    summary:
      'Slack, PagerDuty or email tells the team when errors rise, the app is down or a nightly task fails. One command sets it up, with no change to the app.',
    problem:
      'A customer calls support, support asks in the team chat, and that is how the team learns about the outage. The tools exist, but somebody has to install an agent, build a dashboard and pick numbers. So the alerts get set up in the week after.',
    overview:
      'Gregale already counts every request, every error and every scheduled run. An alert is one command on top of that, with a ready-made rule if you do not know which number to pick.',
    publishedOn: '2026-12-25',
    updatedOn: '2027-01-02',
    lead: {
      facts: [
        { value: '68 and 93 s', label: 'from the first error to the message, in two rounds' },
        { value: '1 message', label: 'for each problem, not one for each failed request' },
        { value: 'None', label: 'of the setup changed the code of the app' },
      ],
      picture: {
        name: 'alerts',
        width: 932,
        height: 424,
        mobileWidth: 420,
        mobileHeight: 824,
        alt: 'Four alert rules in the Gregale console, such as an error rate above 5% and slow answers above 500 milliseconds, each with its destination, state and switch.',
        caption:
          'The rules of one app in the console, with example data. Each row says what happens and who hears about it.',
      },
      planNote:
        'Alerts are in beta on Hobby, Pro and Scale. Slack and PagerDuty reach the whole team, and a webhook can start your own code.',
    },
    codeTitle: 'Three alerts worth having on day one',
    codeLanguage: 'bash',
    codeSnippet: `# The app is down (CHANNEL_ID is your Slack, PagerDuty or email channel)
gregale alert preset enable availability --app my-api --channel CHANNEL_ID

# More than 5% of requests fail within 5 minutes
gregale alert create --app my-api --name "checkout errors" \\
  --metric error_rate_pct --comparison gt --threshold 5 --window-spec 5m \\
  --channel CHANNEL_ID

# A scheduled task has stopped running
gregale alert preset enable cron_missed --app my-api --channel CHANNEL_ID`,
    proof: {
      ranOn: '2027-01-01',
      intro:
        'We set one rule on a test app, more than 5% errors within 5 minutes, and sent its messages to a webhook. Then we made one page fail for a minute, twice. This is the second round.',
      language: 'text',
      output: `21:36:19  first request fails
21:37:34  we stop the errors
21:37:51  alert "Checkout errors": 13.9% errors, limit 5%
21:41:51  "Checkout errors" resolved: 4.4% errors`,
      results: [
        { label: 'From the first error to the alert, two rounds', value: '68 and 93 seconds' },
        { label: 'Messages about the start of each problem', value: '1 message' },
        { label: 'Message when the problem was over', value: 'Yes, 4 minutes after the alert' },
        { label: 'Message signed, so the receiver can check it', value: 'Yes, each one' },
        { label: 'Code added to the app', value: 'None' },
      ],
      note: 'Times are in UTC. Slack, PagerDuty and email get the closing message by default. A webhook gets it after you add --notify-resolved, which we did for the second round.',
    },
    highlights: [
      {
        title: 'Start with a ready-made rule',
        detail:
          'Presets cover an app that is down, slow answers, a high error rate, running out of memory, failed starts, failed tasks, spending and more. Change the numbers later.',
      },
      {
        title: 'It says when it is over',
        detail:
          'Slack, PagerDuty and email get a second message when the number is back to normal. Nobody has to stay up to find out.',
      },
      {
        title: 'One problem, one message',
        detail:
          'While a problem lasts, the same rule waits 15 minutes before it speaks again. You can set that anywhere from 5 minutes to a day.',
      },
      {
        title: 'Silence is also a signal',
        detail:
          'A backup that stopped running produces no error. The missed-run alert counts the times it should have run, and speaks up 15 minutes after a missed time.',
      },
      {
        title: 'Compared with your own normal',
        detail:
          'Instead of a fixed number, a rule can compare with the last seven days. Three times the usual error rate is a problem for one app and an ordinary day for another.',
      },
      {
        title: 'Error lines count too',
        detail:
          'Some problems never fail a request. A rule can count the error lines in your logs, for example more than 50 in 5 minutes.',
      },
    ],
    limits: [
      'Alerts are in beta and need Hobby or higher.',
      'Rules are checked once a minute, so do not expect a message in the first seconds.',
      'A rule on errors or slow answers needs at least 10 requests in its window. A very quiet app stays silent after one failed request.',
      'Email goes to your own account address. For a team, use Slack or PagerDuty.',
      'There are no phone calls and no on-call plan. PagerDuty does that part.',
      'If all of Gregale is down, its alerts may be down too. Keep one check from outside for your most important page.',
    ],
    elsewhere: [
      'Pick Datadog or Grafana Cloud when you want to combine numbers from many systems in one rule.',
      'Pick Better Stack or UptimeRobot for the check from outside. Both can call a page on Gregale.',
    ],
    docSlugs: [
      { slug: 'alerts', label: 'Alerts' },
      { slug: 'alerts-presets', label: 'Ready-made rules' },
      { slug: 'alerts-channels', label: 'Slack, PagerDuty and email' },
      { slug: 'alerts-job-cron-failures', label: 'Failed tasks' },
      { slug: 'alerts-out-of-memory', label: 'Out of memory' },
      { slug: 'alerts-webhooks', label: 'Webhooks' },
    ],
    articleSlugs: [
      'alert-on-application-error-logs',
      'alert-when-cron-job-stops-running',
      'send-production-errors-to-right-team',
    ],
    faq: [
      {
        question: 'Do I need Prometheus or an agent?',
        answer:
          'No. The requests go through Gregale, so it counts them without help from your app.',
      },
      {
        question: 'Can an alert start something by itself?',
        answer:
          'Yes. Send it to a webhook and run your own code. Every message is signed, so the receiver can check that it came from Gregale.',
      },
      {
        question: 'Will it wake me for one failed request?',
        answer:
          'Not with the error rate rules, because they need at least 10 requests. A rule that counts single events, such as a failed task, does.',
      },
    ],
  },
  {
    slug: 'docker-compose-projects',
    group: 'running',
    category: 'Deploy',
    maturity: 'GA',
    plans: 'Several services from Hobby',
    title: 'Docker Compose projects',
    headline: 'Docker Compose projects: every service live with one command, and back with one',
    summary:
      'Deploy all services of a Compose file with one command. The API stays private, the website is public, and one more command takes a bad release back.',
    problem:
      'On a laptop, one file starts the website, the API and the database. In production the same thing becomes three services in a dashboard, with addresses copied from one into the other. Each new engineer has to be told how it fits together.',
    overview:
      'Gregale reads the Compose file you already have. Each service becomes an app in its own virtual machine, and services find each other by the names in the file. You see the plan before anything is created.',
    publishedOn: '2026-12-25',
    updatedOn: '2027-01-02',
    lead: {
      facts: [
        { value: '26 s', label: 'for the first deploy of a website and its API' },
        { value: '25 s', label: 'to take both services back to the version before' },
        { value: '1.5 ms', label: 'for a typical call from the website to the API' },
      ],
      picture: {
        name: 'docker-compose-projects',
        width: 932,
        height: 356,
        mobileWidth: 412,
        mobileHeight: 468,
        alt: 'The apps of one project in the Gregale console: an API gateway that calls two other services, each with its state, language, memory and last deploy.',
        caption:
          'The services of one project in the console, with example data. The first card says which services it calls.',
      },
      planNote:
        'Each service counts as one app, so Pro has room for 25 services and Scale for 100, in as many projects as you like.',
    },
    codeTitle: 'The file, the plan and the way back',
    codeLanguage: 'yaml',
    codeSnippet: `# docker-compose.yml
services:
  web:
    build: ./web
    ports: ["8080:8080"]          # published, so it gets a public address
    environment:
      API_URL: http://api:8080    # still works in production
    x-gregale-access: public

  api:
    build: ./api
    expose: ["8080"]              # not published, so it stays private

# gregale deploy --project --diff              show the plan, create nothing
# gregale deploy --project                     deploy all services
# gregale project rollback shop --yes          take all of them back`,
    proof: {
      ranOn: '2027-01-01',
      intro:
        'We deployed a project with a public website and a private API, released a second version and took both services back. The website calls the API by its name in the file.',
      language: 'text',
      output: `harbor-stack-web: image_build (0s)
harbor-stack-api: image_build (0s)
harbor-stack-web: live after 23s
harbor-stack-api: live after 23s`,
      results: [
        { label: 'First deploy of both services', value: '26 seconds' },
        {
          label: 'Second version of both, until every visitor had it',
          value: '8 minutes 1 second, in steps',
        },
        { label: 'Both services back on version 1', value: '25 seconds' },
        { label: 'Website calls the API, typical', value: '1.5 ms' },
        { label: 'The same call after a quiet period', value: 'Up to 120 ms' },
        { label: 'Opening the API from the internet', value: '404, it has no address' },
      ],
      note: 'The output is shortened. A second version starts with a few visitors and grows while it stays healthy. For some of those minutes the new website talked to the old API.',
    },
    highlights: [
      {
        title: 'Private by default',
        detail:
          'A service gets a public address only when the file publishes a port. Everything else can be reached by the other services of the project and by nobody else.',
      },
      {
        title: 'The plan comes first',
        detail:
          'You see which services will be created, which one is public, how much memory each has and which lines of the file Gregale does not support. Nothing is created until you deploy.',
      },
      {
        title: 'Postgres in the file becomes a managed database',
        detail:
          'A postgres service is not started as a container. You get a managed database of the same version, connected to the services that use it, with 7 days of recovery.',
      },
      {
        title: 'Services sleep one by one',
        detail:
          'An admin page that nobody opens stops using memory while the website keeps running.',
      },
      {
        title: 'Out again with a Compose file',
        detail:
          'The export writes your project back as a Compose file, so the file stays the description of your system.',
      },
    ],
    limits: [
      'Volumes are not kept. Each start gets a fresh disk, so data belongs in a database or a bucket.',
      'Redis, MySQL and MongoDB containers are not started. Point the services at a managed one instead.',
      'Every service counts as an app. Free allows one service in a project; several need Hobby or higher.',
      'A project does not switch at one single moment. Each service moves its visitors over in steps, about 8 minutes in our test. Until then a new API should still accept calls from the old website, and the other way round.',
      'Without a memory value in the file a service gets 128 MB, which is too little for many Node.js and Python apps. The plan tells you.',
      'A background worker does not sleep. It runs, and is billed, all the time.',
      'A GitHub push does not create the managed database. Run the first deploy from the terminal or the dashboard.',
    ],
    elsewhere: [
      'Pick Coolify or Dokploy on your own server when the services need their volumes.',
      'Pick Fly.io when you want several containers together inside one machine.',
    ],
    docSlugs: [
      { slug: 'compose-deploy', label: 'Deploy a Compose project' },
      { slug: 'compose-services', label: 'How services are found' },
      { slug: 'compose-public-internal', label: 'Public and private services' },
      { slug: 'compose-databases', label: 'Databases' },
      { slug: 'compose-rollback', label: 'Roll back a project' },
      { slug: 'compose-keys', label: 'Supported keys' },
    ],
    articleSlugs: [
      'deploy-docker-compose-app-to-production',
      'docker-compose-pr-preview-environments',
      'docker-compose-vs-kubernetes-single-host',
    ],
    faq: [
      {
        question: 'Do I have to change my Compose file?',
        answer:
          'Often not. The settings only Gregale understands start with x-gregale, and Docker Compose ignores them on your laptop.',
      },
      {
        question: 'Can I deploy one service only?',
        answer: 'Yes. Name the service in the deploy command, and the others stay as they are.',
      },
      {
        question: 'Does it work without a Compose file?',
        answer:
          'Yes. Gregale also finds the apps in a repository with several folders. The Compose file wins when there is one.',
      },
    ],
  },
  {
    slug: 'durable-workflows',
    group: 'running',
    category: 'Background work',
    maturity: 'Beta',
    plans: 'Hobby, Pro, Scale',
    pricingCta: 'See plans with workflows',
    title: 'Workflows that survive a crash',
    headline: 'An order that gets finished, even if the server dies in the middle',
    summary:
      'Write a process of several steps as one function. After a crash it continues where it stopped, and it can wait for days without a running server.',
    problem:
      'An order is a card payment, a shipping label, a three-day wait and an email. If the server stops after the payment, somebody has to find out which orders are half done. So you add a status column, then a queue, then a script that repairs what the queue missed.',
    overview:
      'You write the steps one after the other, in normal code. Gregale saves the result of each step. When something breaks, it runs your function again, hands back the saved results and continues with the step that is missing.',
    publishedOn: '2026-12-25',
    updatedOn: '2026-12-25',
    codeTitle: 'An order, from payment to thank-you email',
    codeLanguage: 'js',
    codeSnippet: `import { defineWorkflow } from '@gregale/sdk-node/workflows';

export const order = defineWorkflow('order', async (input, wf) => {
  const charge = await wf.step('charge_card', ({ idempotencyKey }) =>
    payments.charge(input.id, { idempotencyKey }));

  await wf.step('create_label', () => shipping.createLabel(input.id));

  // No server runs during these three days
  await wf.sleep('wait_for_delivery', '3d');

  const reply = await wf.waitForEvent('confirm', { event: 'confirmed', timeout: '7d' });
  if (reply) await wf.step('send_receipt', () => mail.receipt(charge.id));
});`,
    proof: {
      ranOn: '2026-12-25',
      intro:
        'We ran a workflow like the one above and stopped the server on purpose while it was creating the label. Every step wrote to a log outside the app, so we could count.',
      language: 'text',
      output: `19:52:30  charge_card
19:52:30  create_label    the server stops here
19:52:36  create_label    runs again, on a new start
          (sleeps for a minute, then waits for the customer)
19:56:03  send_receipt`,
      results: [
        { label: 'Times the card was charged', value: '1' },
        { label: 'From the crash to the next step', value: '6 seconds' },
        { label: 'Times the interrupted step ran', value: '2' },
        { label: 'From the customer’s answer to the last step', value: 'The same second' },
        { label: 'Queues, tables or workers we set up', value: 'None' },
      ],
      note: 'We shortened the sleep to one minute for the test. The step that was interrupted ran twice. That is how it works, and it is why each step gets a key you can pass on to the payment provider.',
    },
    highlights: [
      {
        title: 'It is one function',
        detail:
          'The order of the steps is the order of the lines. No diagram, no message names, no second service to deploy. Node.js, Python and Go.',
      },
      {
        title: 'Wait for days at no cost for memory',
        detail:
          'A sleep or a wait for an answer does not keep a server running. Waits can last 30 days on Hobby, 90 on Pro and 365 on Scale.',
      },
      {
        title: 'Wait for a person',
        detail:
          'A refund over a limit can stop until somebody approves it. Your app sends an event, and the workflow goes on in the same second.',
      },
      {
        title: 'Repeats what failed, not everything',
        detail:
          'A step that fails is tried three times by default, with a longer pause each time. Finished steps are not run again.',
      },
      {
        title: 'A release does not disturb it',
        detail:
          'An order that started on the old version finishes on the old version. New orders use the new one.',
      },
      {
        title: 'See where each one is',
        detail:
          'List the runs and look at one: which steps are done, how many tries each needed and what the error was.',
      },
    ],
    comparison: [
      {
        capability: 'After a crash in the middle',
        typicalPaas: 'A status column and a repair script you write',
        gregale: 'Continues with the step that was interrupted',
      },
      {
        capability: 'Waiting three days',
        typicalPaas: 'A nightly task that looks for rows that are due',
        gregale: 'One line of code, and nothing runs meanwhile',
      },
      {
        capability: 'What you have to operate',
        typicalPaas: 'A queue, a worker and often a second vendor',
        gregale: 'Nothing besides your app',
      },
    ],
    limits: [
      'Workflows are in beta and need Hobby or higher.',
      'A step can run more than once if the server stops before its result is saved. Pass the key you get to the payment provider, so that the second call does nothing.',
      'A run has at most 1,000 steps and waits, and 1.5 MiB of saved results. Keep files in a bucket and save the name.',
      'An app holds 100 waiting runs on Hobby, 1,000 on Pro and 10,000 on Scale.',
      'Code outside the steps must give the same result each time. Read the clock and call other services inside a step.',
      'A run that has failed for good cannot be continued. Fix the code and start a new one.',
    ],
    elsewhere: [
      'Pick Temporal when workflows are the core of your company, run for years or need Java or .NET.',
      'Pick Inngest or Trigger.dev when your app stays on another host and you only need the workflows.',
    ],
    docSlugs: [
      { slug: 'code-workflows', label: 'Write a workflow' },
      { slug: 'cli-workflows', label: 'Follow runs from the terminal' },
      { slug: 'functions-durable-workflow', label: 'A workflow in a function' },
      { slug: 'delayed-tasks', label: 'Run one request later' },
    ],
    articleSlugs: [
      'durable-code-workflows-scale-to-zero',
      'durable-workflows-nodejs',
      'durable-workflows-python-fastapi',
      'workflow-human-approval-step',
      'workflow-sleep-days-without-idle-server',
      'change-workflow-code-while-runs-in-flight',
    ],
    faq: [
      {
        question: 'How is this different from a queue?',
        answer:
          'A queue delivers one message to one piece of code. A workflow remembers how far a whole process has come, including the waits in between.',
      },
      {
        question: 'Can I test it on my laptop?',
        answer:
          'Yes. The SDK runs the workflow in your test, finishes every sleep at once and lets you hand in the events it waits for.',
      },
      {
        question: 'What do I pay for?',
        answer:
          'For the memory of your app while a step runs, as with any other request. A run that sleeps uses none.',
      },
    ],
  },
  {
    slug: 'scheduled-tasks',
    group: 'running',
    category: 'Background work',
    maturity: 'GA',
    plans: 'Free, Hobby, Pro, Scale',
    title: 'Scheduled tasks',
    headline: 'Scheduled tasks: nightly work that speaks up when it fails or never runs',
    summary:
      'Call a path of your app every minute, hour or night. Each run keeps its result and its error, and an alert tells the team when one fails or never starts.',
    problem:
      'The export has not run since March. The server was replaced, the crontab was not, and the person who wrote it has left. A task that does not run makes no noise, so the first to find out was the accountant.',
    overview:
      'A scheduled task on Gregale is a request to your own app. You write a normal route and give it a time. The app may be asleep: it is woken for the run and goes back to sleep.',
    publishedOn: '2026-12-25',
    updatedOn: '2027-01-02',
    lead: {
      facts: [
        { value: '52 of 52', label: 'runs started within two seconds of their minute' },
        { value: '50 s', label: 'from the first failed run to the alert' },
        { value: '18 min', label: 'until a task that never succeeded was reported as stopped' },
      ],
      picture: {
        name: 'scheduled-tasks',
        width: 932,
        height: 348,
        mobileWidth: 412,
        mobileHeight: 540,
        alt: 'Four scheduled requests in the Gregale console, such as one every 15 minutes and one daily at 02:00, each with its app, path, switch, next time and last run.',
        caption:
          'The schedules of a team in the console, with example data. You see the next time and the last run of each.',
      },
      planNote:
        'Pro has room for 50 schedules, 20 of them in one app, and Scale for 500. They can run every minute, and alerts are included, in beta.',
    },
    codeTitle: 'A nightly export, and an alert when it stops',
    codeLanguage: 'bash',
    codeSnippet: `# Every night at 3, in your own time zone
gregale cron create --app my-api --schedule "0 3 * * *" \\
  --path /jobs/export --timezone Europe/Istanbul

# What happened in the last runs?
gregale cron runs CRON_ID

# Try it now and wait for the result
gregale cron run CRON_ID --wait

# Speak up when a run was missed (from Hobby)
gregale alert preset enable cron_missed --app my-api --channel CHANNEL_ID`,
    proof: {
      ranOn: '2027-01-02',
      intro:
        'We gave one app two tasks that ran every minute. One worked, the other could not reach the place it exports to. This is the history of the second one.',
      language: 'text',
      output: `2027-01-02T13:55:01Z  failed   40ms  HTTP 500: {"error":"export target unreachable"}
2027-01-02T13:56:01Z  failed   92ms  HTTP 500: {"error":"export target unreachable"}
2027-01-02T13:57:01Z  failed   36ms  HTTP 500: {"error":"export target unreachable"}`,
      results: [
        { label: 'Runs that started within two seconds of the minute', value: '52 of 52' },
        { label: 'Time one run took', value: '36 to 139 ms' },
        { label: 'Alert after the first failed run', value: '50 seconds' },
        {
          label: 'Alert that the task has stopped working',
          value: '18 minutes after its first failed run',
        },
      ],
      note: 'The run ID and part of the error text are left out. The last alert is the ready-made rule for three missed runs in a row. A time counts as missed when 15 minutes have passed without a good run.',
    },
    highlights: [
      {
        title: 'The error is in the history',
        detail:
          'Each run shows when it started, how long it took and what your app answered. You do not have to match log lines with times.',
      },
      {
        title: 'Two kinds of alert',
        detail:
          'One for a run that failed, one for a run that did not happen. The second one also covers a schedule that was paused or an app that has no working release.',
      },
      {
        title: 'Your time zone, summer and winter',
        detail:
          'Set a time zone, and 3 a.m. stays 3 a.m. when the clocks change. It does not run twice and it is not left out.',
      },
      {
        title: 'No second copy of the same task',
        detail: 'If last night’s export is still running, you can have the next one skipped.',
      },
      {
        title: 'It stops failing on your bill',
        detail:
          'A task that has failed at least 10 times in a row for more than a day is paused, and you get an email. It starts again after you fix it.',
      },
      {
        title: 'Once, at a time you choose',
        detail:
          'A reminder in three days is not a schedule. From Hobby you can send a single request later, up to 365 days ahead.',
      },
    ],
    limits: [
      'Free has one schedule, and it runs once an hour at most. Hobby has 5 for each app and 10 in total, Pro 20 and 50, Scale 100 and 500. From Hobby they can run every minute.',
      'Your app has 30 seconds to answer, or longer if you raise its request limit. Cut longer work into parts, or start a workflow from the task.',
      'A failed run is not repeated by default. The next one comes at the next time, unless you set rules for another try.',
      'The path is a normal address that anyone can call. Check the header Gregale adds before you do something that costs money.',
      'Alerts need Hobby or higher.',
    ],
    elsewhere: [
      'Pick GitHub Actions for tasks around the repository itself, such as closing old issues, if a delay of some minutes is fine.',
      'Pick Airflow or Dagster when many tasks depend on each other and people need to see the whole chain.',
    ],
    docSlugs: [
      { slug: 'crons', label: 'Schedules' },
      { slug: 'alerts-job-cron-failures', label: 'Alerts for failed tasks' },
      { slug: 'alerts', label: 'Alerts for missed runs' },
      { slug: 'delayed-tasks', label: 'Run one request later' },
      { slug: 'code-workflows', label: 'Workflows for longer work' },
    ],
    articleSlugs: [
      'alert-when-cron-job-stops-running',
      'why-cron-job-did-not-run',
      'prevent-overlapping-cron-jobs',
      'private-cron-endpoint',
    ],
    faq: [
      {
        question: 'Does my app have to stay awake for this?',
        answer:
          'No. Gregale wakes it for the run. A nightly task costs you the seconds it runs and nothing for the rest of the day.',
      },
      {
        question: 'Can I keep the schedule in Git?',
        answer: 'Yes. Write it in the gregale.yaml file next to your code, and a deploy sets it.',
      },
      {
        question: 'What if Gregale is busy at that minute?',
        answer:
          'The run starts a little later and is not dropped. If a time was missed because of maintenance, the task runs once afterwards.',
      },
    ],
  },
];
