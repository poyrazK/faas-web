import type { Feature } from './features.ts';

/**
 * Product pages about the parts teams usually build or buy around an app,
 * under `/features/<slug>`: backups that are tested, services without a public
 * address, existing Docker images, events, front-door rules, row history,
 * search by meaning and one-off commands. Same shape and rules as
 * `product-features.ts`.
 *
 * Every number in `proof` comes from a run we made on the date in `ranOn`.
 * Re-run it before changing a number.
 *
 * Loaded by `scripts/prerender.mjs` with plain Node: no JSX, no `?raw`.
 */
export const PLATFORM_FEATURES: readonly Feature[] = [
  {
    slug: 'tested-backups',
    group: 'product',
    category: 'Data',
    maturity: 'GA',
    plans: 'Hobby, Pro, Scale',
    title: 'Tested backups',
    headline: 'Tested backups: a restore every night that checks your rows are there',
    summary:
      'Gregale restores a copy of your database on a schedule, looks for the rows you named and deletes the copy. It can email you when a restore fails.',
    problem:
      'A customer’s security form asks when you last restored a backup. You have backups, and nobody has ever opened one. The day you need it is the day you learn that the job stopped in October, or that the file has the tables and no orders in them.',
    overview:
      'A restore drill does what you would do by hand on a quiet afternoon. It brings back your database as it was at a recent moment, next to the real one. It looks for the rows you named, writes down how long it took and removes the copy.',
    publishedOn: '2026-12-26',
    updatedOn: '2027-01-02',
    lead: {
      facts: [
        { value: '41 s', label: 'until the restored copy had passed both checks' },
        { value: '73 s', label: 'from the start until the copy was deleted again' },
        { value: 'Failed', label: 'is what the drill said about a missing table, as it should' },
      ],
      planNote:
        'Drills work on Hobby, Pro and Scale. While one runs, it uses one of your short-lived copies: 5 on Pro and 20 on Scale.',
    },
    codeTitle: 'Once by hand, then every night, then in CI',
    codeLanguage: 'bash',
    codeSnippet: `# Restore a moment and look for the rows in checks.json
gregale postgres drill run shop-db \\
  --point-in-time 2026-12-22T15:13:25Z --checks ./checks.json --wait

# Do it every night from now on
gregale postgres drill schedule set shop-db --every 24h --checks ./checks.json

# Send an email when a drill fails or the last good one is too old
gregale postgres recovery alerts set shop-db --max-age 7d

# In CI: stop when no restore has passed in the last seven days
gregale postgres drill check shop-db --max-age 7d`,
    proof: {
      ranOn: '2027-01-02',
      intro:
        'We saved one order, wrote down the time four seconds later, and then saved a second order. A good restore to that moment has the first order and not the second. The database held about 120,000 rows. Then we asked for a table that does not exist.',
      results: [
        { label: 'The copy was restored and had passed both checks after', value: '41 seconds' },
        { label: 'The order from before the moment', value: 'There' },
        { label: 'The order from after the moment', value: 'Not there, as it should be' },
        { label: 'From the start until the copy was deleted', value: '73 seconds' },
        { label: 'A drill that looked for a table we never made', value: 'Failed, and said so' },
      ],
      note: 'This database was small. A larger one can take longer, and your own drills tell you how long.',
    },
    highlights: [
      {
        title: 'It checks rows, not files',
        detail:
          'Name up to four facts that must be true in the copy, such as an order that must exist. A table that is there but empty does not count as a pass when you asked for a row.',
      },
      {
        title: 'You know how long a restore takes',
        detail:
          'Each drill records the seconds until the copy answered your checks. When a customer asks how fast you can recover, you read it from a list.',
      },
      {
        title: 'Somebody hears about a failure',
        detail:
          'Turn on alerts, and the owner of the account gets an email when a drill fails or when the last good one is too old. A schedule that stopped does not go unnoticed.',
      },
      {
        title: 'A release can wait for it',
        detail:
          'One command ends with an error when the last good restore is too old. Put it before the migration that worries you.',
      },
      {
        title: 'The real database is not touched',
        detail:
          'The copy is separate and only read. Your app keeps its connection and never sees the drill.',
      },
    ],
    limits: [
      'Drills work for managed PostgreSQL on Hobby and higher. They do not test files in a bucket or a database that you run elsewhere.',
      'You can go back up to 7 days. A drill proves those days and not an archive from last year.',
      'Row checks run with a login that can only read. When every login of your database may write to a table, the check refuses to run and the drill fails, so add a login that can only read first.',
      'Start drills on one database one after the other. Two that we started in the same second in December waited for an hour and then failed. Two that started 20 seconds apart in January both finished.',
      'The copy is billed like any branch for the minutes it exists.',
    ],
    elsewhere: [
      'Use pg_dump to your own storage as well when a rule says you must keep backups for years, or with a second company.',
      'Use AWS Backup restore testing when your databases already run on RDS and an operations team looks after them.',
    ],
    docSlugs: [
      { slug: 'postgres-restore-drills', label: 'Restore drill' },
      { slug: 'postgres-restore-drill-schedules', label: 'Every night, with row checks' },
      { slug: 'postgres-point-in-time-restore', label: 'Restore for real' },
    ],
    articleSlugs: [
      'prove-postgres-backup-restores',
      'undo-bad-delete-postgres-point-in-time-restore',
    ],
    faq: [
      {
        question: 'Is a drill the same as a backup?',
        answer:
          'No. The backup is made all the time by the platform, and you do nothing for it. The drill is the test that the backup can be used.',
      },
      {
        question: 'Can I keep the restored copy and look around?',
        answer:
          'A drill always deletes its copy. When you want to keep one, use a normal restore to a moment. It makes a new database next to the live one, and you compare the two as long as you like.',
      },
      {
        question: 'Which rows should I check?',
        answer:
          'Pick facts that do not change: an old invoice with a known total, or a test order you never delete. Do not check the number of orders, because it is different every day.',
      },
    ],
  },
  {
    slug: 'private-services',
    group: 'product',
    category: 'Networking',
    maturity: 'GA',
    plans: 'Free, Hobby, Pro, Scale',
    title: 'Private services',
    headline: 'Private services: no public address, and only the callers on your list',
    summary:
      'Keep billing, search and admin services off the internet. Your apps call them by name, and you decide which app may call which path.',
    problem:
      'You split the payment code into its own service. Now it has a public address, a shared password in two config files and a line in the README that says never to share the link. When somebody leaves the team, the password has to change in both places.',
    overview:
      'A private service has no public address, so there is nothing to find or attack from outside. Your other apps reach it by a short name. The platform knows which app is calling and checks your rules before the request arrives, so your code has no password to store.',
    publishedOn: '2026-12-26',
    updatedOn: '2027-01-02',
    lead: {
      facts: [
        { value: '403', label: 'for an app that is not on the list' },
        { value: '9.6 ms', label: 'for a typical call from the website to the service' },
        { value: '0.2 s', label: 'for the first call while the service was asleep' },
      ],
      picture: {
        name: 'private-services',
        width: 932,
        height: 234,
        mobileWidth: 412,
        mobileHeight: 234,
        alt: 'The setting “Who can reach it” of an app in the Gregale console, with “Internal service only” selected and a button to review the change.',
        caption:
          'One setting in the console, with example data, takes an app off the internet. You review the change first.',
      },
      planNote:
        'Private services are on every plan. Each one counts as an app, so Pro has room for 25 and Scale for 100.',
    },
    codeTitle: 'One private service, and who may call it',
    codeLanguage: 'yaml',
    codeSnippet: `# compose.yaml
services:
  web:
    build: ./web
    ports: ["8080:8080"]        # open to the internet
    depends_on: [orders]

  orders:
    build: ./orders
    expose: ["8080"]            # only for your own apps
    x-gregale-allow-call-scopes:
      web:
        methods: [GET, POST]
        path_prefixes: [/orders]

# In web, the address is ready as a variable:
#   fetch(process.env.GREGALE_SERVICE_ORDERS_URL + '/orders/42')`,
    proof: {
      ranOn: '2027-01-02',
      intro:
        'We deployed a shop on production with a public web app and two private ones: orders and mail. Only the web app was on the list for orders, and only for one path. Then we called orders from the web app, from mail and from the internet, and once more after it had gone to sleep.',
      results: [
        { label: 'From the web app, typical of 30 calls', value: '9.6 ms' },
        { label: 'From the web app, a path that is not on the list', value: '403' },
        { label: 'From mail, an app that is not on the list', value: '403' },
        { label: 'Refused calls that reached orders', value: 'None' },
        { label: 'From the internet', value: 'No such app' },
        {
          label: 'First call while orders was asleep, five times',
          value: '0.2 seconds, and 0.28 at most',
        },
      ],
      note: 'The times are for one call from the web app to orders and back, measured in the web app. They do not include the way to your visitor. We put orders to sleep by hand for the last row.',
    },
    highlights: [
      {
        title: 'Nothing to find from outside',
        detail:
          'There is no hidden link that somebody can guess. The name works only from inside your own apps.',
      },
      {
        title: 'You say who may call',
        detail:
          'List the apps that may call a service. For each of them, limit it to the methods and paths it needs. Everything else gets a 403.',
      },
      {
        title: 'No shared password',
        detail:
          'The platform knows which app sends the request. There is no key to put in two places and to change when somebody leaves.',
      },
      {
        title: 'It may sleep too',
        detail:
          'A service that is used twice a day does not have to run all day. The first call wakes it and gets its answer, with no error in between.',
      },
      {
        title: 'Slow calls end',
        detail:
          'Set a time limit and a number of tries for each service that you call. One slow service then does not hold up the whole page.',
      },
    ],
    limits: [
      'Calls between your apps use plain HTTP on the private network. HTTPS between them exists but is not open to every account yet.',
      'The rules check apps, not people. Whether this customer may see that order is still a question for your code.',
      'In a Compose file, the app that calls a private service must name it under depends_on. A service with a port that no other service names does not go live.',
      'A list of callers can have up to 100 apps.',
      'A service in another company account or on your own servers cannot use the short name. It needs a public address with a login.',
    ],
    elsewhere: [
      'Pick AWS or Google Cloud when the service must be in the same private network as machines that you already run there.',
      'Keep it as one app when one team changes both parts together. A function call is faster than any network.',
    ],
    docSlugs: [
      { slug: 'internal-services', label: 'Private service' },
      { slug: 'internal-services-allowed-callers', label: 'Who may call it' },
      { slug: 'internal-services-deadlines-retries', label: 'Time limits and tries' },
      { slug: 'internal-services-without-compose', label: 'Without a Compose file' },
    ],
    articleSlugs: [
      'let-only-one-service-call-internal-api',
      'private-microservice-networking-no-vpc',
      'grpc-vs-rest-internal-services',
    ],
    faq: [
      {
        question: 'Do I need a Compose file?',
        answer:
          'No. Compose is the shortest way to write it for several services. For single apps you connect them with one command, and the same rules go into a small JSON file.',
      },
      {
        question: 'Can I open a private service in my browser?',
        answer:
          'No, and that is the point. To look at one, call it from another app or run a one-off command. For a page that your team opens, use an app with a login.',
      },
      {
        question: 'Does a sleeping service lose the first call?',
        answer:
          'No. The call waits while the service wakes and then gets its answer. In our run this took about 0.2 seconds in total, and no call failed.',
      },
    ],
  },
  {
    slug: 'docker-images',
    group: 'product',
    category: 'Deploys',
    maturity: 'GA',
    plans: 'All plans; private registry logins on Hobby+',
    title: 'Docker images',
    headline: 'Docker images: from the image your CI built to a live address in 19 seconds',
    summary:
      'Give Gregale an image from Docker Hub, GHCR or ECR and get a live HTTPS address. An image that cannot start never gets a visitor.',
    problem:
      'Your CI already builds an image, and it works. What is missing is a place to run it. A cluster needs somebody on the team who looks after it. A server needs somebody who types docker pull in the evening and hopes that the new one starts.',
    overview:
      'Point one command at your image. Gregale fetches it, starts it, waits until it answers and gives it an address with HTTPS. Each app gets its own small virtual machine, so another customer’s container is never on the same kernel. Your Dockerfile and your CI stay as they are.',
    publishedOn: '2026-12-26',
    updatedOn: '2027-01-02',
    lead: {
      facts: [
        { value: '19 s', label: 'from the command to a live HTTPS address' },
        { value: '12 s', label: 'to refuse an image that ends as soon as it starts' },
        { value: '36 of 36', label: 'visits answered by the live version during both bad deploys' },
      ],
      picture: {
        name: 'docker-images',
        width: 940,
        height: 468,
        mobileWidth: 420,
        mobileHeight: 524,
        alt: 'The form to deploy an image in the Gregale console: the image address with its digest, a box for a private image, and a button to review the deployment.',
        caption:
          'The form in the console, with example data. The address of the image is the only field you have to fill in.',
      },
      planNote:
        'Logins for private registries start with Hobby. Your part of the image may be up to 1 GB on Pro and 2 GB on Scale.',
    },
    codeTitle: 'Check it, ship it, ship the next one from CI',
    codeLanguage: 'bash',
    codeSnippet: `# Will this image run? Nothing changes yet
gregale deploy check --image ghcr.io/acme/api@sha256:DIGEST

# Put it live
gregale deploy --name api --image ghcr.io/acme/api@sha256:DIGEST

# A private registry: use the login that Docker already has
gregale deploy --name api --image ghcr.io/acme/api@sha256:DIGEST \\
  --docker-config ~/.docker`,
    proof: {
      ranOn: '2027-01-02',
      intro:
        'We took a public image that we did not build, a small HTTP test server, and put it on production. Then we tried to break the live app with two bad images: one that ends as soon as it starts, and one that was built only for Arm. We visited the live version all the time.',
      results: [
        { label: 'From the command to a live HTTPS address', value: '19 seconds' },
        { label: 'Lines of config we wrote', value: '0' },
        { label: 'The image that ends at once', value: '12 seconds, then refused' },
        { label: 'The image built only for Arm', value: 'Refused before it started' },
        { label: 'Visits to the live version during both', value: '36 of 36 answered' },
      ],
      note: 'The image was public. We did not time a private registry in this run.',
    },
    highlights: [
      {
        title: 'The image from your CI, unchanged',
        detail:
          'There is no second build with other versions of your packages. What passed your tests is what runs.',
      },
      {
        title: 'A broken image stays outside',
        detail:
          'The new image must start and answer before it gets a visitor. When it does not, the old version goes on and you see why.',
      },
      {
        title: 'Your registry login, not a copy',
        detail:
          'For one deploy, point to the Docker login on your machine or in your CI. For a team, save a read-only login once and each deploy uses it.',
      },
      {
        title: 'Pinned to one exact image',
        detail:
          'Deploy by digest and you know which image is live. Somebody who moves the latest tag does not change your app.',
      },
      {
        title: 'Everything else comes with it',
        detail:
          'The app gets gradual releases, going back in seconds, logs, a database next to it and sleep when nobody calls. The image does not need to know about any of it.',
      },
    ],
    limits: [
      'The image must be for Linux on amd64. An image built only for Arm, as on a new Mac, is refused.',
      'It must be a web server that listens on the port in the PORT variable or on the port the image declares. A tool that runs once and ends is a one-off command and not an app.',
      'Your part of the image may be up to 256 MB on Free, 512 MB on Hobby, 1 GB on Pro and 2 GB on Scale.',
      'Docker’s official images need their full name, such as library/nginx and not nginx.',
      'Files that the container writes to its disk are gone after a restart. Keep them in a bucket or a database.',
      'Pushing a new image does not deploy it. Your CI runs the deploy command after the push.',
    ],
    elsewhere: [
      'Pick Kubernetes when you need special storage drivers, GPUs or your own network rules, and have people who run it.',
      'Pick Cloud Run when the image is larger than our limits or the rest of your system is on Google Cloud.',
    ],
    docSlugs: [
      { slug: 'container-deploy-image', label: 'Image deploy' },
      { slug: 'container-boot-check', label: 'Test it on your laptop first' },
      { slug: 'container-compatibility', label: 'What an image needs' },
      { slug: 'registry-credentials', label: 'Private registries' },
    ],
    articleSlugs: [
      'deploy-docker-container-scale-to-zero-no-rewrite',
      'deploy-private-docker-image-ghcr-ecr-docker-hub',
      'test-docker-image-boots-before-deploy',
    ],
    faq: [
      {
        question: 'Do I have to change my Dockerfile?',
        answer:
          'In most cases no. The app has to listen on all addresses, on the port in the PORT variable. If your image already does that, deploy it as it is.',
      },
      {
        question: 'I have only a Dockerfile and no registry. What now?',
        answer:
          'Then you do not need a registry. Run the deploy command in the folder with the Dockerfile. Gregale builds the image for you and puts it live.',
      },
      {
        question: 'Can I run several images together?',
        answer:
          'Yes. Put them in a Compose file and deploy the whole project with one command. Each service becomes an app, and they find each other by name.',
      },
    ],
  },
  {
    slug: 'events',
    group: 'product',
    category: 'Background work',
    maturity: 'Beta',
    plans: 'Hobby, Pro, Scale',
    title: 'Events between your apps',
    headline: 'One order is paid, and every app that cares hears it',
    summary:
      'Say once that an order was paid, and stock, email and the CRM each get it. Each has its own tries, so one that is down does not stop the others.',
    problem:
      'Checkout calls the stock service, then the mail service, then the CRM. Today the CRM is slow, so customers watch a spinner after they paid. To add a fourth receiver, somebody has to change checkout again, the one part nobody wants to touch.',
    overview:
      'Turn it around. Checkout says once what happened and goes on. The other apps say in their own config which events they want. Gregale brings the event to each of them, wakes the ones that sleep and tries again when one is down. Checkout does not know who listens, so a new receiver never changes it.',
    publishedOn: '2026-12-26',
    updatedOn: '2026-12-26',
    codeTitle: 'Two lines to listen, one call to tell',
    codeLanguage: 'bash',
    codeSnippet: `# gregale.yaml of the stock app, and the same in any app that cares
#   event_triggers:
#     - source: shop.orders
#       type: order.paid

# Who would get this event? Nothing is sent
gregale event preview --source shop.orders --type order.paid \\
  --data '{"order_id": 1001}'

# Say that it happened. The same ID twice counts once
gregale event publish --id order-1001 --source shop.orders --type order.paid \\
  --data '{"order_id": 1001}'

# Did the stock app get it?
gregale event deliveries stock`,
    proof: {
      ranOn: '2026-12-26',
      intro:
        'We connected three apps on production to one event: stock, email and a CRM. The stock app was broken on purpose and answered every event with an error. Then we published one paid order, repaired the stock app and looked at what each of them had.',
      results: [
        { label: 'Email and CRM had the order after', value: 'About half a second' },
        { label: 'The broken stock app', value: 'Tried again, held up nobody' },
        { label: 'Stock had the order after the repair', value: 'About 3 seconds later' },
        { label: 'The same event sent a second time', value: 'Handled once by each app' },
        { label: 'Receivers the preview named before we sent it', value: '3 of 3' },
      ],
      note: 'This was one order at a time. We did not test thousands of events a second.',
    },
    highlights: [
      {
        title: 'The checkout answers at once',
        detail:
          'It hands over one event and is done. What happens after that does not make the customer wait.',
      },
      {
        title: 'Each receiver on its own',
        detail:
          'One event becomes one delivery for each app, with its own tries. The mail goes out even when stock is down.',
      },
      {
        title: 'Only the events you want',
        detail:
          'Filter by the content, for example paid orders over 100. The other events do not even wake the app.',
      },
      {
        title: 'Nothing is lost in silence',
        detail:
          'A delivery that failed every time waits in a list with the reason. Repair the app and send it again with one command.',
      },
      {
        title: 'The platform speaks too',
        detail:
          'Failed deploys, new errors and bounced emails are events as well. An app of yours can react to them in the same way.',
      },
    ],
    comparison: [
      {
        capability: 'Adding a new receiver',
        typicalPaas: 'Change and release the app that sends',
        gregale: 'Two lines in the app that listens',
      },
      {
        capability: 'One receiver is down',
        typicalPaas: 'You write the tries, or the whole request fails',
        gregale: 'Only its own delivery waits and is tried again',
      },
      {
        capability: 'What you run for it',
        typicalPaas: 'A message broker, or one more service with a bill',
        gregale: 'Nothing. It is part of the platform',
      },
    ],
    limits: [
      'Events are in beta and need Hobby or higher.',
      'An app can listen to 5 kinds of events on Hobby, 20 on Pro and 100 on Scale. An account can have 10, 50 and 500.',
      'A delivery is tried 3 times on Hobby, 10 on Pro and 25 on Scale. After that it waits in the list of failed work.',
      'An event can arrive twice. Use its ID, so that your app does not send the same mail two times.',
      'An event that no app listens to is not kept. An app that you connect tomorrow does not get the events of today.',
    ],
    elsewhere: [
      'Pick Kafka when you need to read months of events again, or send very many each second in strict order.',
      'Pick Amazon EventBridge when the events come from AWS services or go to them.',
    ],
    docSlugs: [
      { slug: 'events', label: 'Events and subscriptions' },
      { slug: 'dead-letters', label: 'Deliveries that failed' },
      { slug: 'async-invocations', label: 'One request in the background' },
      { slug: 'inbound-webhooks', label: 'Events from other companies' },
    ],
    articleSlugs: [
      'api-idempotency-key',
      'redis-streams-vs-pub-sub',
      'scale-to-zero-cron-jobs-event-triggers',
    ],
    faq: [
      {
        question: 'Is this a message queue?',
        answer:
          'It does the part that most web apps want from one: tell several apps, try again, do not lose it. A queue also lets one group of workers share a long list of work. For that, look at background work.',
      },
      {
        question: 'Do events arrive in order?',
        answer:
          'Do not count on it. Two events a moment apart can arrive the other way around, above all when the first one had to be tried again. Put a time or a version number in the event when it matters.',
      },
      {
        question: 'Can a sleeping app miss an event?',
        answer:
          'No. The event wakes it. When the app cannot start, the delivery is tried again like any other failure.',
      },
    ],
  },
  {
    slug: 'front-door-rules',
    group: 'running',
    category: 'Networking',
    maturity: 'Beta',
    plans: 'Free, Hobby, Pro, Scale',
    title: 'Redirects and maintenance pages',
    headline: 'Change what visitors get in a second, without a deploy',
    summary:
      'Send an old link to a new page, close only the checkout for ten minutes, or keep one path for the office. It works in seconds and needs no release.',
    problem:
      'The newsletter went out with a wrong link. The fix is one line in the code, then a review, then a build, then a release. For those twenty minutes everyone who clicks sees a 404. Or the payment company is down, and your only switch turns off the whole site.',
    overview:
      'A rule sits in front of your app and answers before your code runs. You add it with one command and it is active about a second later. Take it away and everything is as before. Your app does not restart and does not even wake up for it.',
    publishedOn: '2026-12-26',
    updatedOn: '2026-12-26',
    codeTitle: 'Repair a link, close the checkout, let the office in',
    codeLanguage: 'bash',
    codeSnippet: `# The newsletter has the wrong link
gregale edge rule create --app shop --kind redirect --match-host @app \\
  --match-path /summer-sale --redirect-status 302 --redirect-to /sale

# Close only the checkout. The rule ends by itself after two hours
gregale edge rule create --app shop --kind maintenance --match-host @app \\
  --match-path '/checkout/**' --maintenance-retry-after-seconds 600 \\
  --maintenance-message "Payments are back in a few minutes." --expires-in 2h

# See every rule, and remove one
gregale edge rule list --app shop
gregale edge rule rm RULE_ID`,
    proof: {
      ranOn: '2026-12-26',
      intro:
        'We added both rules to a live app on production and asked for the pages again and again until the answer changed. We gave the maintenance rule five minutes to live and did not touch it again.',
      results: [
        { label: 'From Enter to a working redirect', value: '1.0 seconds' },
        {
          label: 'Three visits while the app was asleep',
          value: 'Sent on, and the app stayed asleep',
        },
        {
          label: 'Closed pages after 1.0 seconds',
          value: '503 with our message and a time to come back',
        },
        { label: 'Every other page meanwhile', value: '200' },
        { label: 'After the five minutes', value: 'Open again, nobody did anything' },
      ],
    },
    highlights: [
      {
        title: 'Close one part, keep the rest',
        detail:
          'Most of the time only one thing is broken. Close the checkout and let people go on reading, searching and filling the cart.',
      },
      {
        title: 'It opens again by itself',
        detail:
          'Give the rule an end. The site then does not stay closed all night because everyone thought somebody else had opened it.',
      },
      {
        title: 'Search engines get the right answer',
        detail:
          'A closed page answers with 503 and the time to come back, which says that the page is not gone. A moved page answers with 301 or 308.',
      },
      {
        title: 'Move a whole domain',
        detail:
          'One rule sends each page of the old domain to the same page on the new one. You do not write a line for every page.',
      },
      {
        title: 'You can let some people through',
        detail:
          'On paid plans, keep a list of addresses such as your office. Everyone else sees the maintenance message while your team tests the real page.',
      },
    ],
    comparison: [
      {
        capability: 'Repairing a wrong link',
        typicalPaas: 'Change a file and release again',
        gregale: 'One command, active after about a second',
      },
      {
        capability: 'Maintenance',
        typicalPaas: 'The whole app is on or off',
        gregale: 'One path, with an end time',
      },
      {
        capability: 'What a redirect costs in compute',
        typicalPaas: 'Your app has to run to answer it',
        gregale: 'Nothing. The app may stay asleep',
      },
    ],
    limits: [
      'Rules are in beta and work on every plan.',
      'An app can have 5 rules on Free, 25 on Hobby, 100 on Pro and 500 on Scale. For thousands of old links, use a pattern or keep the list in your app.',
      'Lists of addresses need Hobby or higher.',
      'The maintenance answer is a short message of up to 512 bytes and not a page with your logo. For a designed page, redirect to one.',
      'A rule is not in your repository when you add it by hand. Write down why you added it, or give it an end.',
    ],
    elsewhere: [
      'Pick Cloudflare Bulk Redirects when you have tens of thousands of old links, for example after two shops became one.',
      'Keep the redirect in your code when it is part of the product, such as sending people to the login page.',
    ],
    docSlugs: [
      { slug: 'edge-redirects', label: 'Redirect' },
      { slug: 'edge-maintenance', label: 'Maintenance pages' },
      { slug: 'edge-rewrites', label: 'Another path behind the same address' },
      { slug: 'edge-rule-testing', label: 'Try a rule before it is live' },
    ],
    articleSlugs: [
      '301-redirects-without-redeploying',
      'err-too-many-redirects',
      'checkout-maintenance-without-taking-website-offline',
    ],
    faq: [
      {
        question: 'Can I test a rule before visitors see it?',
        answer:
          'Yes. A rule can start in a test mode where it only writes down what it would have done. When that looks right, turn it on. You can also turn a rule off without deleting it.',
      },
      {
        question: 'Should I use 301 or 302?',
        answer:
          'Use 302 while you are not sure or the move is for a short time. Browsers keep a 301 for a long time, so use it when the page has moved for good.',
      },
      {
        question: 'Does a rule survive the next deploy?',
        answer:
          'Yes. Rules belong to the app and not to one version, so a new release does not remove them.',
      },
    ],
  },
  {
    slug: 'row-history',
    group: 'product',
    category: 'Data',
    maturity: 'Beta',
    plans: 'Hobby, Pro, Scale',
    title: 'Row history',
    headline: 'See who changed this order, and put it back',
    summary:
      'Keep a record of who changed which field of a row, and when. Answer the customer in a minute, and undo one bad change without restoring the database.',
    problem:
      'A customer writes that the parcel went to an old address. Support looks at the order and sees the address as it is now. Was it changed? By whom? The answer is in no table, so three people guess for an hour.',
    overview:
      'Turn on history for a table and each change is kept with the old value, the new value, the time and the person. Later you read what happened to one row like a list of messages. When a change was wrong, you undo that one change and everything after it stays.',
    publishedOn: '2026-12-26',
    updatedOn: '2026-12-26',
    codeTitle: 'Turn it on, read it, undo one change',
    codeLanguage: 'bash',
    codeSnippet: `# Keep a year of changes, but never the card number
gregale data-api history add api.orders --exclude card_last4 --keep 365d
gregale data-api deploy shop-data

# Once: choose the user these commands act as
gregale data-api configure shop-data --mcp on --mcp-subject USER_ID

# What happened to order 42?
gregale data-api history show shop-data api.orders id=42

# Show what an undo would do. Add --yes to do it
gregale data-api history restore shop-data 1187

# Undo everything one bad request changed, in one step
gregale data-api history restore shop-data --request REQUEST_ID --yes`,
    proof: {
      ranOn: '2026-12-22',
      intro:
        'We created an order on production, let one user change its address and another change its status. Then we read the history, undid the address, and tried to do things that should not be allowed.',
      results: [
        { label: 'Changes made, and changes in the history', value: '3 and 3' },
        { label: 'Each with the right person and time', value: 'Yes' },
        { label: 'The card digits we left out', value: 'In none of them' },
        {
          label: 'Undo of the address',
          value: 'Address back, the later status change stayed',
        },
        {
          label: 'Undo of an old change that somebody had changed again',
          value: 'Refused, with the reason',
        },
        { label: 'Another user who tried to read or undo it', value: 'Could do neither' },
        {
          label: 'Undo of one request that cancelled 500 orders, on December 26',
          value: 'All 500 back in 1.1 seconds',
        },
        {
          label: 'The same undo when one order had a newer edit',
          value: 'Refused, and none of the 500 changed',
        },
      ],
    },
    highlights: [
      {
        title: 'An answer for the customer',
        detail:
          'You see that the address was changed on Tuesday at 14:02, from what to what, and by which account. The discussion is over in a minute.',
      },
      {
        title: 'Undo one change, keep the rest',
        detail:
          'A database restore takes every order back in time. This takes back one change in one row.',
      },
      {
        title: 'Undo a whole mistake',
        detail:
          'A bad request or a scheduled job may have changed hundreds of rows. Undo all of them together. If one cannot be undone, none is.',
      },
      {
        title: 'It does not overwrite newer work',
        detail:
          'When somebody changed the same field later, the undo stops and tells you. You decide if yours should win.',
      },
      {
        title: 'The same people may read it',
        detail:
          'Whoever can read the order can read its history, and nobody else. Fields that you leave out are never written down.',
      },
    ],
    comparison: [
      {
        capability: 'Who changed this row?',
        typicalPaas: 'A log line, if somebody wrote one',
        gregale: 'A list with the old value, the new value and the person',
      },
      {
        capability: 'Undoing one bad change',
        typicalPaas: 'Restore the database next to it and copy by hand',
        gregale: 'One command, shown to you before it runs',
      },
      {
        capability: 'Setting it up',
        typicalPaas: 'Write triggers and a second table for each table',
        gregale: 'One command for each table',
      },
    ],
    limits: [
      'Row history is part of the Data API, which is in beta and needs Hobby or higher.',
      'It starts when you turn it on. Changes from before are not in it.',
      'A change made with plain SQL is kept too, but with the name of the database login and not of a person.',
      'It takes space in your database. Use the keep option to delete old entries.',
      'The table needs a primary key.',
      'The history commands act as one user that you choose, so they reach only the rows this user may see and change. The same setting lets agents you connected read those rows, and change them when a person approves.',
    ],
    elsewhere: [
      'Use PaperTrail or a similar library when all writes go through one Rails app and you want the history as objects in your code.',
      'Use pgAudit when an auditor wants every SQL command in a log, and nobody needs to undo anything.',
    ],
    docSlugs: [
      { slug: 'data-api-row-history', label: 'Row history' },
      { slug: 'data-api', label: 'The Data API' },
      { slug: 'postgres-point-in-time-restore', label: 'When a whole table is gone' },
    ],
    articleSlugs: [
      'postgres-row-history-who-changed-what',
      'undo-bad-delete-postgres-point-in-time-restore',
    ],
    faq: [
      {
        question: 'Do I have to change my app?',
        answer:
          'For the history, no. It is kept inside the database, in the same step as the change. To see the name of a person, the change has to come through the Data API with that person signed in.',
      },
      {
        question: 'Is this a backup?',
        answer:
          'No. It lives in the same database. For a lost table or a broken migration, go back to a moment in time and get the whole database as it was.',
      },
      {
        question: 'What about privacy?',
        answer:
          'Old values are personal data when the new ones are. Leave out the fields you do not need, set how long entries are kept and treat the history like the table itself.',
      },
    ],
  },
  {
    slug: 'vector-search',
    group: 'product',
    category: 'Data',
    maturity: 'GA',
    plans: 'Hobby, Pro, Scale',
    title: 'Search by meaning',
    headline: 'Customers find the answer without the right word',
    summary:
      'Someone types “stop charging me every month” and finds “Cancel your subscription”. The search runs in the Postgres you already have, with no second database.',
    problem:
      'Your help center has the answer. The customer typed “I want my money back” and the page is called “Get a refund”, so the search shows nothing and you get a ticket. The usual fix is a second database only for search, and code that keeps the two equal for ever.',
    overview:
      'A small model turns each text into numbers that stand for its meaning. Texts that mean the same get numbers that are close. Postgres stores the numbers next to the text and finds the closest ones. Your data stays in one place, and a search can use the same rules as any other query: only this customer, only what is published.',
    publishedOn: '2026-12-26',
    updatedOn: '2026-12-26',
    codeTitle: 'The whole search',
    codeLanguage: 'sql',
    codeSnippet: `-- In a migration
create extension if not exists vector;
alter table articles add column embedding vector(384);
create index on articles using hnsw (embedding vector_cosine_ops);

-- In your app: $1 is the question as numbers, $2 the customer
select title, url
from articles
where account_id = $2
order by embedding <=> $1
limit 3;`,
    proof: {
      ranOn: '2026-12-26',
      intro:
        'We put 60 help articles into a managed Postgres on production and wrote 20 questions the way a customer would type them, without the words of the article. Then we ran each one with search by meaning and with the normal word search of Postgres. The model was small and free, and ran inside the same app.',
      results: [
        { label: 'By meaning: right article in the first three', value: '15 of 20' },
        { label: 'By meaning: right article first', value: '13 of 20' },
        { label: 'By any word: right article in the first three', value: '6 of 20' },
        { label: 'By all words: right article found', value: '0 of 20' },
        { label: 'Time in the database, for each question', value: '31 to 33 ms' },
        { label: 'Another customer’s articles in the results', value: '0' },
      ],
      note: '“My eyes hurt from the white screen” found “Dark mode”. “Who edited this yesterday?” did not find “Read the audit log”. The first question after a start took 3.6 seconds, because the model had to load.',
    },
    highlights: [
      {
        title: 'It understands other words',
        detail:
          'In our run, “my phone buzzes at night” found “Set quiet hours”. People do not have to guess how you named things.',
      },
      {
        title: 'One database',
        detail:
          'Save the article and its numbers in the same step. A deleted article is gone from the search in the same moment.',
      },
      {
        title: 'Your rules still count',
        detail:
          'It is a normal query, so add the filters you always use. One customer never sees the texts of another.',
      },
      {
        title: 'Any model you like',
        detail:
          'Use a small one inside your app, or one from OpenAI or Google. The database only stores numbers.',
      },
      {
        title: 'More than help pages',
        detail:
          'The same query finds similar products, tickets that were asked before, and the right pages for a chatbot to read before it answers.',
      },
    ],
    comparison: [
      {
        capability: 'Where the search data lives',
        typicalPaas: 'In a second database that you keep equal',
        gregale: 'In the same row as the text',
      },
      {
        capability: 'Only this customer’s data',
        typicalPaas: 'A second set of rules in the search service',
        gregale: 'The same where as in every other query',
      },
      {
        capability: 'Another bill',
        typicalPaas: 'A search service with its own plan',
        gregale: 'None. It is an extension of your Postgres',
      },
    ],
    limits: [
      'You bring the model. The one in our run needed an app with 1 GB of memory, which starts with Pro. A model from OpenAI or Google needs no extra memory but costs money for each text.',
      'Every text needs numbers from the same model. When you change the model, you make them again for all texts.',
      'It is weak where the exact word counts, such as order numbers and product codes. Use word search for those, or both together.',
      'For many millions of texts, the index needs a lot of memory. Test with your real number first.',
      'Our test had 60 articles in English, and 5 of 20 questions did not find the right one. Try twenty of your own questions before you trust it.',
    ],
    elsewhere: [
      'Pick Pinecone when you have hundreds of millions of texts and the search is the product.',
      'Pick Algolia when people search in a shop and expect results for each letter they type, with filters and rules for the sales team.',
    ],
    docSlugs: [
      { slug: 'postgres', label: 'Managed PostgreSQL' },
      { slug: 'data-api-vector-search', label: 'Without writing the query' },
      { slug: 'postgres-connect-app', label: 'Connect an app' },
    ],
    articleSlugs: [
      'pgvector-hosting-production',
      'pgvector-vs-pinecone',
      'embedding-models-for-rag-switch',
      'add-search-to-postgres-without-elasticsearch',
    ],
    faq: [
      {
        question: 'Do I need an AI company for this?',
        answer:
          'No. In our run a free model ran inside the app, and no text left it. A paid model can be better, above all in other languages.',
      },
      {
        question: 'Is it a chatbot?',
        answer:
          'It is the part that finds the right pages. A chatbot reads those pages and writes the answer. Many help centers are fine with the first part alone.',
      },
      {
        question: 'Can I use both kinds of search?',
        answer:
          'Yes, and often it is best. Word search finds the order number, and search by meaning finds the rest. Both are in the same database.',
      },
    ],
  },
  {
    slug: 'one-off-commands',
    group: 'running',
    category: 'Operations',
    maturity: 'Preview',
    plans: 'Free, Hobby, Pro, Scale',
    title: 'One-off commands',
    headline: 'Run a script in production without touching production',
    summary:
      'Import a file, repair 40 orders or make one report, with the code and the database of your live app. It runs beside your visitors, not in their way.',
    problem:
      'A customer needs 40 orders repaired today. You have the script. Now you copy the database password to your laptop, hope that the versions match and run it over the hotel Wi-Fi. Or you open a shell in the live server and share its memory with everyone who is shopping.',
    overview:
      'Give Gregale the command. It starts a fresh machine from the version that is live, with the same code, packages and settings. The command runs there and the machine is gone when it ends. You see the output in your terminal, and nobody had to copy a password.',
    publishedOn: '2026-12-26',
    updatedOn: '2026-12-26',
    codeTitle: 'Run it, or start it and close the laptop',
    codeLanguage: 'bash',
    codeSnippet: `# Import a price list with the live code and database
gregale app exec shop -- node scripts/import-products.js

# A long one: start it, close the laptop, look later
gregale app exec shop --detach -- node scripts/rebuild-invoices.js
gregale app tasks list shop
gregale app tasks show shop TASK_ID

# In CI: the deploy happens only when the check is fine
gregale app exec shop -- node scripts/check-data.js && gregale deploy`,
    proof: {
      ranOn: '2026-12-26',
      intro:
        'We imported a large list of products into a live shop on production. While the script was working we opened a page of the same shop eight times, as a customer would. After that we ran a command that fails, and looked at what a command can see.',
      results: [
        { label: 'Products imported', value: '200,000 in 4.7 seconds' },
        { label: 'The script was running after', value: '0.22 seconds' },
        {
          label: 'Page views during the import',
          value: '8 of 8 answered, as fast as before',
        },
        {
          label: 'A script that ends with error 3',
          value: 'The command ends with 3, so CI stops',
        },
        {
          label: 'The login that may change tables',
          value: 'Not visible to the command',
        },
      ],
      note: 'The page and the script used the same database. A script that locks a table can still slow your shop down.',
    },
    highlights: [
      {
        title: 'The same version as your app',
        detail:
          'It starts from what is live now. There is no other Node version and no forgotten package on somebody’s laptop.',
      },
      {
        title: 'Its own memory',
        detail:
          'A script that needs a lot of memory takes it from its own machine. When it crashes, no visitor notices.',
      },
      {
        title: 'No password on a laptop',
        detail:
          'The settings of the app are already there. Nobody has to copy the database address into a chat.',
      },
      {
        title: 'Everyone can see what ran',
        detail:
          'The list shows each command, how it ended and the last lines it wrote. Next month you still know how those orders were repaired.',
      },
      {
        title: 'Good for a coding agent',
        detail:
          'An agent that found the bad rows can run the repair with one command, and you read exactly what it ran.',
      },
    ],
    comparison: [
      {
        capability: 'Where the script runs',
        typicalPaas: 'On your laptop, or inside a live server',
        gregale: 'On a fresh machine with the live version',
      },
      {
        capability: 'A script that uses too much memory',
        typicalPaas: 'Can take the app down with it',
        gregale: 'Ends alone. The app has its own memory',
      },
      {
        capability: 'What is left of it',
        typicalPaas: 'A line in somebody’s terminal',
        gregale: 'A record with the command, the result and the output',
      },
    ],
    limits: [
      'One-off commands are in preview. They work on every plan, and details can still change.',
      'A command may run for up to one hour. Split longer work into parts.',
      'Files that it writes are gone at the end. Print the result, or save it in the database or a bucket.',
      'It cannot create or change tables, because it has the normal login of the app. Migrations run as part of a deploy.',
      'It does not look inside a running copy of your app. Use logs and metrics for that.',
    ],
    elsewhere: [
      'Use a scheduled task when the script runs every night.',
      'Pick a server of your own when somebody has to work in a shell all day and needs the files to stay.',
    ],
    docSlugs: [
      { slug: 'apps', label: 'One-off command' },
      { slug: 'crons', label: 'Run it every day' },
      { slug: 'postgres-migrations', label: 'Change tables with a deploy' },
    ],
    articleSlugs: [
      'run-one-off-command-in-production',
      'undo-bad-delete-postgres-point-in-time-restore',
    ],
    faq: [
      {
        question: 'Is it like heroku run?',
        answer:
          'Yes, the idea is the same: a new machine with your live code, for one command. If your team knows that, there is little to learn.',
      },
      {
        question: 'What does it cost?',
        answer:
          'The same as your app for the seconds that it runs. A script of five seconds costs five seconds of compute, and it counts toward what your plan includes.',
      },
      {
        question: 'Can I run it before each release?',
        answer:
          'For database changes, use the release command. It runs before every new version and stops the release when it fails. One-off commands are for things that happen once.',
      },
    ],
  },
];
