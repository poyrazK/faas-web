import type { Feature } from './features.ts';

/**
 * Product pages about what happens after an app is live, under
 * `/features/<slug>`: what people do in it, the work behind it, the work that
 * failed, copies of its database and what it costs. Same shape and rules as
 * `product-features.ts`.
 *
 * Every number in `proof` comes from a run we made on the date in `ranOn`.
 * Re-run it before changing a number.
 *
 * Loaded by `scripts/prerender.mjs` with plain Node: no JSX, no `?raw`.
 */
export const WORK_FEATURES: readonly Feature[] = [
  {
    slug: 'product-analytics',
    group: 'product',
    category: 'Your data',
    maturity: 'Beta',
    plans: 'Hobby, Pro, Scale',
    title: 'Product analytics',
    headline: 'See where people stop, and whether they come back',
    summary:
      'Send an event when something happens in your app. Ask how many people finish the sign-up, who returns the next week and what changed since the last release.',
    problem:
      'You shipped the new checkout on Tuesday. On Friday somebody asks if it helped, and the honest answer is a feeling. The numbers are in a second tool that nobody has opened since March, and the events in it have names no one remembers.',
    overview:
      'Your app already runs here, so the events can stay here too. One line in your code records what a person did. After that you ask three kinds of questions: how often, how far, and who came back. The same events answer whether a new version did better than the old one.',
    publishedOn: '2026-12-26',
    updatedOn: '2026-12-26',
    codeTitle: 'One line in the app, one question for each worry',
    codeLanguage: 'bash',
    codeSnippet: `# In your code, where the order is saved
#   flags.track('order_completed', { value: 4200, properties: { plan: 'pro' } })

# How many people get from sign-up to an order within three days?
gregale insight funnel get --project shop --window 72h \\
  signup add_to_cart order_completed

# Do they come back in the weeks after?
gregale insight retention get --project shop --period week --periods 4 \\
  signup order_completed

# Tell the team every Monday, and at once when orders fall under 100 a day
gregale insight saved create orders --project shop --kind events \\
  --event order_completed --days 1 --digest weekly --alert lt:100 \\
  --channel CHANNEL_ID`,
    proof: {
      ranOn: '2026-12-20',
      intro:
        'Lost events make every report wrong, so we checked that first. A test shop on production answered 40,083 checkout requests and recorded an event in each. At the same time a script sent 148,800 events from outside, as fast as its key allows. Then we compared what was sent, what the report said and what the download held.',
      results: [
        { label: 'Sent from outside and accepted', value: '148,800' },
        { label: 'In the report, and in the download', value: '148,800 and 148,800' },
        { label: 'Recorded by the shop’s own code', value: '39,746 of 40,083' },
        {
          label: 'The other 337',
          value: 'Reported as lost by the library, not missing in silence',
        },
        {
          label: 'An account with a limit of 100,000 a month',
          value: 'Kept 100,000, counted the rest as dropped, billed nothing',
        },
      ],
      note: 'This run was about counting. We did not measure how fast a funnel answers over a large number of people.',
    },
    highlights: [
      {
        title: 'Where do people stop?',
        detail:
          'Name the steps in order. You get the number of people at each one, so you know if the problem is the form or the payment page.',
      },
      {
        title: 'Do they come back?',
        detail:
          'Take everyone who signed up in a week and see how many did something again in the weeks after. It is the number that tells you if the product is good.',
      },
      {
        title: 'Did the new version sell more?',
        detail:
          'When a feature is behind a flag, every event remembers which version the person saw. Split any answer by that flag and compare the two.',
      },
      {
        title: 'It tells you, you do not have to look',
        detail:
          'Save a question and get the answer every morning or every Monday. Set a limit, and a message arrives within minutes of the number crossing it.',
      },
      {
        title: 'No names in the reports',
        detail:
          'Only a hash of the user’s ID is stored, and you choose the few properties that go with an event. You can download everything as one file and leave with it.',
      },
    ],
    comparison: [
      {
        capability: 'Setting it up',
        typicalPaas: 'Another account, another script on the page, another bill',
        gregale: 'One line in the app you already deploy',
      },
      {
        capability: 'Linking a number to a release',
        typicalPaas: 'Compare dates by eye',
        gregale: 'Each event carries the flag version the person saw',
      },
      {
        capability: 'Going over the monthly limit',
        typicalPaas: 'A larger bill, or a sales call',
        gregale: 'New events are dropped and counted, and nothing is charged',
      },
    ],
    limits: [
      'Product analytics is in beta and needs Hobby or higher.',
      'There are no charts in the dashboard yet. You read the answers on the command line, over the API, or by asking a coding agent that is connected to your account.',
      'Hobby keeps 100,000 events a month for 30 days, Pro 1 million for 90 days and Scale 5 million for a year.',
      'An event is counted for one of your customers. Tell Gregale who your customers are, or send events with a key made for that, before you expect numbers.',
      'An event from your code is sent once. When that delivery fails it is counted as lost and not sent again, so do not use events for money.',
    ],
    elsewhere: [
      'Pick PostHog, Mixpanel or Amplitude when people who never open a terminal must build their own charts, or when you want to watch recordings of visits.',
      'Pick Plausible or Google Analytics for a marketing site, where the question is which page and which campaign brought the visitor.',
    ],
    docSlugs: [
      { slug: 'flags', label: 'Events, funnels and retention' },
      { slug: 'flags-reference', label: 'Every limit and command' },
      { slug: 'alerts-channels', label: 'Where messages go' },
    ],
    articleSlugs: [
      'built-in-feature-flags-without-launchdarkly',
      'request-analytics-route-country-referrer-no-script',
    ],
    faq: [
      {
        question: 'Does it replace PostHog or Mixpanel?',
        answer:
          'For a small team that wants five honest numbers, it can. For a company with analysts, no. Those tools have charts, dashboards for everyone and recordings of visits. Ours answers questions next to the code that made the change.',
      },
      {
        question: 'Do you store who my users are?',
        answer:
          'The ID you send is turned into a hash before it is stored, so the reports count people without naming them. Keep names and email addresses out of the properties, because those are stored as you send them.',
      },
      {
        question: 'Can I send events from a mobile app or another server?',
        answer:
          'Yes, over HTTPS with a key you create for it. A key for a page or an app can be seen by anyone, so it can send events and nothing more. Use a server key for events you make decisions on.',
      },
      {
        question: 'What is the difference to the metrics page?',
        answer:
          'Metrics are about requests: how many, how fast, how many failed. Analytics is about people: who started, who finished and who came back. You need no code for the first and one line for the second.',
      },
    ],
  },
  {
    slug: 'background-work',
    group: 'product',
    category: 'Background work',
    maturity: 'Beta',
    plans: 'Hobby, Pro, Scale',
    title: 'Background work',
    headline: 'Answer the customer now, make the invoice after',
    summary:
      'Hand slow work to Gregale and answer at once. It calls your app back, tries again when a step fails, and can wait minutes or months before it starts.',
    problem:
      'The customer pressed “Buy” and is watching a spinner, because your app is making a PDF, writing to the accounting tool and sending an email before it answers. When the mail service has a slow minute, the order fails, although the money was already taken.',
    overview:
      'Take the slow part out of the request. Your app hands it over and answers in a moment. Gregale then calls a normal route of the same app with the work, wakes the app if it sleeps, and tries again when something fails. There is no queue to install, no second service to deploy and no worker that waits all day.',
    publishedOn: '2026-12-26',
    updatedOn: '2026-12-26',
    codeTitle: 'Now, later, and how did it go',
    codeLanguage: 'bash',
    codeSnippet: `# Hand over the invoice. The key makes sure it is made only once
gregale invocation run --async shop --path /invoice \\
  --payload '{"order":"A1"}' --idempotency-key invoice-A1

# Ask for a review in three days
gregale delayed-task add --app shop --delay 72h --path /ask-review \\
  --payload '{"order":"A1"}'

# From your own code it is one HTTPS call
#   POST https://api.gregale.dev/v1/apps/shop/invoke/async

# What happened to it?
gregale invocation list shop`,
    proof: {
      ranOn: '2026-12-26',
      intro:
        'We made a shop whose invoice takes 8 seconds, and whose mail service answers with an error the first two times. We ran the same job inside the request and in the background, sent one order twice on purpose, and planned a reminder for twenty minutes later. We measured from a laptop in Turkey.',
      results: [
        { label: 'Waiting for the invoice inside the request', value: '8.5 seconds' },
        { label: 'Waiting when it runs in the background', value: '0.8 seconds' },
        { label: 'The same order sent twice', value: 'One invoice' },
        {
          label: 'The email that failed twice',
          value: 'Sent on the third try, 6 seconds after the first',
        },
        { label: 'The reminder for 18:08:06', value: 'Ran at 18:08:07' },
      ],
      note: 'The 0.8 seconds include starting our command line tool and the way across the Atlantic. A call from your app on Gregale has neither.',
    },
    highlights: [
      {
        title: 'It is your app, not a second one',
        detail:
          'The work arrives as a normal request on a route you choose. The same code, the same database and the same secrets are there, and you test it like any other route.',
      },
      {
        title: 'It tries again by itself',
        detail:
          'An error, a timeout or a restart is not the end. Gregale waits a little, tries again and waits longer each time. A clear “this input is wrong” ends it at once.',
      },
      {
        title: 'Pressed twice, done once',
        detail:
          'Give each piece of work a name. A second request with the same name within a day gets the first answer back and starts nothing.',
      },
      {
        title: 'Later can be a year',
        detail:
          'Plan a reminder, the end of a trial or a follow-up for any moment up to 365 days ahead. Your app can sleep until then.',
      },
      {
        title: 'You can see each one',
        detail:
          'Every piece of work has a state, a number of tries and a result you can read later. What failed for good goes to a list you can run again.',
      },
    ],
    comparison: [
      {
        capability: 'What you have to run',
        typicalPaas: 'A queue, a worker service and a page to watch them',
        gregale: 'Nothing besides your app',
      },
      {
        capability: 'Cost while nothing is waiting',
        typicalPaas: 'The worker and the queue run all day',
        gregale: 'The app sleeps, and planned work wakes it',
      },
      {
        capability: 'When the step fails',
        typicalPaas: 'You write the retries, or the work is gone',
        gregale: 'Tried again with longer waits, then kept on a list',
      },
    ],
    limits: [
      'Background work and planned tasks are in beta and need Hobby or higher.',
      'One try can take 1 minute on Hobby, 5 on Pro and 15 on Scale. Cut longer work into steps.',
      'There are 3 tries on Hobby, 10 on Pro and 25 on Scale.',
      'The same work can arrive twice, for example after a timeout. Check whether the order already has its invoice before you make one.',
      'The message can hold 64 KB on Hobby, 256 KB on Pro and 1 MB on Scale. Put files in storage and send their name.',
    ],
    elsewhere: [
      'Pick Amazon SQS or RabbitMQ when many different programs read from one queue, or when you move thousands of messages a second.',
      'Pick our durable workflows, or Temporal, when a process has many steps that depend on each other and lasts for weeks.',
    ],
    docSlugs: [
      { slug: 'async-invocations', label: 'Run a request in the background' },
      { slug: 'delayed-tasks', label: 'Run it at a later time' },
      { slug: 'crons', label: 'Run it every day' },
      { slug: 'code-workflows', label: 'Many steps in order' },
    ],
    articleSlugs: [
      'return-response-and-finish-work-in-background',
      'delayed-tasks-without-redis-scale-to-zero',
      'nextjs-background-jobs-long-running',
      'fastapi-background-jobs-postgres',
    ],
    faq: [
      {
        question: 'Do I need Redis?',
        answer:
          'No. The work is stored by Gregale until your app has done it. If you already have a queue library that needs Redis, you can keep it, but then you also keep a worker running.',
      },
      {
        question: 'How do I tell the customer that it is ready?',
        answer:
          'Save the result in your database when the work is done and let the page ask for it, or send an email from the last step. You can also have Gregale call a web address of yours when a piece of work succeeds or fails.',
      },
      {
        question: 'What happens during a release?',
        answer:
          'Work that waits stays waiting and is given to the version that is live when its turn comes. Work that is cut off is tried again, so make sure that a second try does no harm.',
      },
      {
        question: 'Can I stop planned work?',
        answer:
          'Yes, as long as it has not started. Keep the number you get when you plan it, for example next to the order, and cancel it when the customer has already paid.',
      },
    ],
  },
  {
    slug: 'failed-work',
    group: 'running',
    category: 'Background work',
    maturity: 'Beta',
    plans: 'Hobby, Pro, Scale',
    title: 'Failed work',
    headline: 'Twelve orders failed. Fix the bug and run those twelve again',
    summary:
      'Work that failed every try is kept with its data and its error. Fix the cause, then run all of it again with one command. Nobody types orders in by hand.',
    problem:
      'A partner changed the format of its orders on a Friday. Your app failed on each of them, tried a few times and gave up. On Monday a customer asks where the parcel is, and you start to look through three days of logs to find out which orders are missing.',
    overview:
      'Nothing that failed is thrown away. Background work, planned tasks and incoming webhooks that failed every try end up on one list for each app. Every entry has the original data and the last error. You read one, fix the bug, release, and put the whole list back to work.',
    publishedOn: '2026-12-26',
    updatedOn: '2026-12-26',
    codeTitle: 'From “orders are missing” to done',
    codeLanguage: 'bash',
    codeSnippet: `# What failed?
gregale dlq list shop

# One of them, with its data and the error
gregale dlq get shop EVENT_ID
#   payload:     {"id":"C18","price":10}
#   retry_count: 3
#   last_error:  Cannot read properties of undefined (reading 'reduce')

# Fix the bug, release, then run them all again
gregale deploy
gregale dlq replay shop --all`,
    proof: {
      ranOn: '2026-12-26',
      intro:
        'We gave a small shop 20 orders. Eight had the format it knew, and twelve came in a new format that made the code fail. We let every order use its three tries, read one entry, fixed one line, released the fix and ran the list again.',
      results: [
        { label: 'Good orders that got stuck behind the bad ones', value: 'None of 8' },
        { label: 'Bad orders on the list', value: '12 of 12' },
        {
          label: 'From the first try to the list',
          value: 'About 6 seconds, with three tries each',
        },
        { label: 'After the fix: from the command to all 12 done', value: 'Under 2 seconds' },
        { label: 'Orders done twice', value: 'None' },
      ],
    },
    highlights: [
      {
        title: 'One list, whatever made the work',
        detail:
          'Background work, planned tasks, incoming webhooks and events all end in the same place. You do not have to know which tool lost it.',
      },
      {
        title: 'The data is still there',
        detail:
          'Each entry has exactly what your app received, so you can see at once what is different about the orders that failed.',
      },
      {
        title: 'The others go on',
        detail:
          'One bad order does not block the orders behind it. In our run eight good orders were done while twelve bad ones were still trying.',
      },
      {
        title: 'Run one, then all',
        detail:
          'Try the fix with a single entry first. When it works, run the rest. An entry that was run again is marked, so it does not run a second time.',
      },
      {
        title: 'If it fails again, you see that too',
        detail:
          'The entry opens again with the new error and the number of times you tried, so you can tell a new problem from the old one.',
      },
    ],
    comparison: [
      {
        capability: 'After the last try',
        typicalPaas: 'The work is gone, unless you set up a second queue for it',
        gregale: 'Kept for 30 days, without any setup',
      },
      {
        capability: 'Finding out what was lost',
        typicalPaas: 'Search the logs for errors and match them with orders',
        gregale: 'A list with the data and the error of each',
      },
      {
        capability: 'Repairing it',
        typicalPaas: 'A script written in a hurry, run on production',
        gregale: 'One command after the fix is live',
      },
    ],
    limits: [
      'The list of failed work is in beta and needs Hobby or higher.',
      'Entries are kept for 30 days. Look at the list at least once a week.',
      'Running work again calls your code again. If the first try already sent the email before it failed, a second email goes out, unless your code checks.',
      'Only work that Gregale delivered is on the list. An error in a normal page visit is an issue, not failed work.',
      'The page for this in the dashboard is a preview. The command line and the API are what we tested.',
    ],
    elsewhere: [
      'Keep Sidekiq, Celery or BullMQ with their own dashboards if your team already runs workers and knows them well.',
      'Pick a tool such as Hookdeck when you only need this for webhooks and your app stays on another host.',
    ],
    docSlugs: [
      { slug: 'dead-letters', label: 'Failed work' },
      { slug: 'async-invocations', label: 'Tries and timeouts' },
      { slug: 'delayed-tasks', label: 'Planned tasks' },
      { slug: 'inbound-webhooks', label: 'Incoming webhooks' },
      { slug: 'alerts', label: 'Get a message when errors rise' },
    ],
    articleSlugs: [
      'why-cron-job-did-not-run',
      'batch-jobs-fan-out-retry-failed-inputs',
      'api-idempotency-key',
    ],
    faq: [
      {
        question: 'Do I have to turn it on?',
        answer:
          'No. Work that Gregale delivers goes to the list when its tries are used up. You do nothing for that, and there is no second queue to create.',
      },
      {
        question: 'What if I do not want to run something again?',
        answer:
          'Delete the entry. You can delete one, or empty the list after you have read it. Nothing on it runs by itself.',
      },
      {
        question: 'Will the orders arrive in the same order as before?',
        answer:
          'Do not count on it. Each one runs on its own, and several run at the same time. If the order matters, check the date inside the data before you overwrite something newer.',
      },
      {
        question: 'Can an AI agent do this for me?',
        answer:
          'Yes. An agent with access to your account can read the list, look at one entry and suggest the fix. Let it ask you before it runs everything again.',
      },
    ],
  },
  {
    slug: 'database-branches',
    group: 'product',
    category: 'Data',
    maturity: 'GA',
    plans: 'Hobby, Pro, Scale',
    title: 'Database branches',
    headline: 'Database branches: rehearse a risky change on a full copy of your data',
    summary:
      'Make a copy of your database in seconds, run the risky change there and look at the result. The copy deletes itself after the time you set.',
    problem:
      'The cleanup script worked on the ten customers in your test database. In the real one there are a hundred thousand, some of them signed up twice, and one sign in the query is wrong. The reviewer did not see it either. You will find out right after you press Enter.',
    overview:
      'A branch is a second database with everything the first one had at that moment. It is made in seconds, because both share the same storage until you change something. Run the change on the branch, count the rows, open your app against it. If it went wrong, throw the branch away and make another.',
    publishedOn: '2026-12-26',
    updatedOn: '2027-01-02',
    lead: {
      facts: [
        { value: '14 s', label: 'until a copy of the whole database was ready' },
        { value: '0 of 100,137', label: 'customers left on the copy after one wrong sign' },
        { value: '100,137', label: 'customers in production, the same as before' },
      ],
      planNote:
        'Pro can have 5 short-lived copies at a time and Scale 20, on top of the databases in the plan.',
    },
    codeTitle: 'Rehearse on a copy that cleans up after itself',
    codeLanguage: 'bash',
    codeSnippet: `# A copy of production that is deleted after two hours
gregale postgres branch shop-db try-cleanup --ttl 2h

# Connect a test app to it and run your change there
gregale postgres attach try-cleanup shop-test --env DATABASE_URL

# Compare the two
gregale postgres query try-cleanup "select count(*) from customers"
gregale postgres query shop-db "select count(*) from customers"

# Or look at yesterday, before the bad import
gregale postgres branch shop-db before-import --from 2026-12-25T09:00:00Z --ttl 1d`,
    proof: {
      ranOn: '2027-01-02',
      intro:
        'We filled a database with 100,137 customers, 137 of whom had signed up twice. Then we wrote a cleanup that should remove the 137, with one wrong sign in it: “greater than or equal” where it had to be “greater than”. We ran it on a branch, corrected it, and ran it on a new branch.',
      results: [
        { label: 'From the command to a working copy, two branches', value: '14 and 17 seconds' },
        { label: 'Customers left on the copy, with the mistake', value: '0 of 100,137' },
        { label: 'Customers in production at that moment', value: '100,137' },
        {
          label: 'Customers left on the second copy, corrected',
          value: '100,000, without the 137 doubles',
        },
      ],
      note: 'Our database was small. The copy shares storage with the original, so a larger one does not have to be copied row by row, but we did not time a large one here.',
    },
    highlights: [
      {
        title: 'Real data finds real mistakes',
        detail:
          'Double sign-ups, empty names and dates from 1970 are never in test data. They are the reason a change works on your laptop and fails at night.',
      },
      {
        title: 'You cannot hit production by accident',
        detail:
          'A branch is its own database with its own address and login. In our run every customer was deleted on the copy, and the real ones were not touched.',
      },
      {
        title: 'It leaves by itself',
        detail:
          'Give the copy a lifetime, from five minutes to thirty days. When it ends, the logins stop working and the data is removed.',
      },
      {
        title: 'Any moment, not only now',
        detail:
          'Make the copy from yesterday at nine, before the bad import, and look up what the rows were. Production goes on while you read.',
      },
      {
        title: 'Made from a script or by an agent',
        detail:
          'One command creates it, so your pipeline can test each change on a fresh copy, and a coding agent can try a migration without access to production.',
      },
    ],
    limits: [
      'A copy holds your customers’ real data. Give it to the same people who may see production, and keep its lifetime short.',
      'Changes do not travel back. When the test is good, run the same change on production yourself.',
      'Hobby can have 2 short-lived copies at a time, Pro 5 and Scale 20, on top of your databases. A copy counts as short-lived up to seven days.',
      'A copy that works uses compute from your database allowance, like any other database.',
      'It is for PostgreSQL databases that Gregale runs. A database at another company cannot be copied this way.',
    ],
    elsewhere: [
      'Use invented rows when nobody but you may see customer data. For most small changes a good set of test rows is enough.',
      'Pick PlanetScale if you want requests to change the database that a colleague approves and that the platform then applies to production.',
    ],
    docSlugs: [
      { slug: 'postgres-branches', label: 'Make a branch' },
      { slug: 'postgres-branch-per-pr', label: 'One for each pull request' },
      { slug: 'postgres-migrations', label: 'Change the real database' },
      { slug: 'postgres-point-in-time-restore', label: 'Go back to a moment' },
    ],
    articleSlugs: [
      'test-migration-postgres-branch-ttl',
      'supabase-vs-neon-pull-request-previews',
      'prisma-p3018-migration-failed',
      'planetscale-vs-supabase-schema-changes',
    ],
    faq: [
      {
        question: 'Does making a copy slow production down?',
        answer:
          'The copy is made from the stored history, not by reading your tables, and queries on it use their own compute. We did not see production change in our test, but it was a small database with no visitors.',
      },
      {
        question: 'Can my app use a branch without new code?',
        answer:
          'Yes. An app finds its database through one setting. Connect the branch to a second copy of the app under the same name, and the code does not know the difference.',
      },
      {
        question: 'Can I keep a branch?',
        answer:
          'Leave out the lifetime and it stays as a normal database, and it then counts toward the number of databases in your plan.',
      },
      {
        question: 'Is a branch a backup?',
        answer:
          'No. It is for trying things. To get data back after a mistake, restore to a moment before it. That uses the same history and does not depend on you having made a copy in time.',
      },
    ],
  },
  {
    slug: 'costs-by-app',
    group: 'running',
    category: 'Cost control',
    maturity: 'GA',
    plans: 'Hobby, Pro, Scale',
    title: 'Costs by app and by person',
    headline: 'Costs by app and by person: find the one app that never sleeps',
    summary:
      'See what each app, each release and each person on the team uses. The app that uses the most is at the top, and you set up no tags for it.',
    problem:
      'The hosting bill went up by a third, and it is one number. Somebody has a test service from the summer. Somebody else left a live page open on the office screen in July. You ask in the team chat whose it is, and nobody answers.',
    overview:
      'Gregale measures the running time of each app, so the report already knows. Look at the whole account and find the app at the top. Open that app and see which release started it. In an organization you can group the same numbers by project, by the person who made the app or by the person who released it.',
    publishedOn: '2026-12-26',
    updatedOn: '2027-01-02',
    lead: {
      facts: [
        { value: '0.131', label: 'GB-hours for an app with one page left open for 15 minutes' },
        { value: '0.002', label: 'GB-hours for the same app with nobody on it' },
        { value: 'None', label: 'of this needed tags or setup' },
      ],
      picture: {
        name: 'costs-by-app',
        width: 932,
        height: 316,
        mobileWidth: 340,
        mobileHeight: 386,
        alt: 'Usage by app in the Gregale console: five apps sorted by GB-hours, from billing-recon with 602 and 29% down to image-resize with 201 and 10%.',
        caption:
          'One month by app in the console, with example data. The app that uses the most comes first.',
      },
      planNote:
        'Pro includes 1,000 GB-hours of running time a month and Scale 3,000. Costs by person need a team organization, which is in beta.',
    },
    codeTitle: 'From one number to one open page',
    codeLanguage: 'bash',
    codeSnippet: `# Every app of this month, and what it used
gregale billing costs

# One app, split by release
gregale app costs shop

# Why does it not sleep? The routes that keep it awake
gregale routes awake shop

# The same, for a team: by project, or by the person who released it
gregale billing costs --org acme --by project
gregale billing costs --org acme --by deployer

# The most the extra usage may cost in a month
gregale billing spend-cap 2500   # $25.00`,
    proof: {
      ranOn: '2027-01-02',
      intro:
        'We released the same small app twice and gave both a few ordinary visits. On one of them we then held a single live connection open for 15 minutes, as a forgotten browser tab does. After that we asked for the costs.',
      results: [
        { label: 'App with the open page', value: '0.131 GB-hours' },
        { label: 'Same app, nobody left on it', value: '0.002 GB-hours' },
        { label: 'Where the report put it', value: 'Under the release that was open' },
        { label: 'Tags and setup needed first', value: 'None' },
      ],
      note: 'A script on our laptop played the browser tab. Gregale ended its connection after 15 minutes, the longest a request may run on Scale. A real tab can connect again at once. An app with 512 MB that stays awake like this for a whole month uses about 370 GB-hours.',
    },
    highlights: [
      {
        title: 'The top of the list is the answer',
        detail:
          'The apps are sorted by what they used. You see the biggest one without tagging anything first.',
      },
      {
        title: 'Down to the release',
        detail:
          'The costs of an app are split by release. If usage doubled on Tuesday, you see which version did it, and you can read what changed in it.',
      },
      {
        title: 'Who, without blame',
        detail:
          'Group by the person who created or released an app. It is the fastest way to find out whom to ask about a test service.',
      },
      {
        title: 'And a ceiling',
        detail:
          'Every paid plan starts with a limit on extra usage. You can lower it to the amount you are happy with, so a mistake has a maximum price.',
      },
      {
        title: 'For the accountant',
        detail:
          'Every report comes as data too, by month, so it fits in the spreadsheet you already use.',
      },
    ],
    limits: [
      'The report covers the running time of apps and the traffic they send out. Databases, file storage and the plan itself are on the invoice.',
      'By person and by project needs an organization that owns its apps. Every member can see projects. Only owners, admins and billing members can see people.',
      'Usage from your plan’s allowance shows as zero in money. Compare the hours to find the app that uses most.',
      'The list of routes that keep an app awake is an estimate. In our run it put most of the time of the open connection on another route, so look at your live connections too.',
      'Months are counted in UTC, and the newest minutes can be missing for a moment. The report says so when they are.',
    ],
    elsewhere: [
      'Use a tool such as Vantage or CloudZero when you have to bring costs from several clouds together.',
      'If you run one app on one server, the invoice of the server is all you need.',
    ],
    docSlugs: [
      { slug: 'billing-costs-by-team', label: 'Costs by app, project and person' },
      { slug: 'cost-controls', label: 'Limits and messages' },
      { slug: 'billing-focus-export', label: 'Export for other tools' },
      { slug: 'plans', label: 'What each plan includes' },
    ],
    articleSlugs: [
      'which-team-or-project-drives-hosting-bill',
      'find-which-app-endpoint-drives-cloud-bill',
      'hard-cloud-spend-caps',
      'team-hosting-cost-api-worker-postgres',
    ],
    faq: [
      {
        question: 'Why does an app that nobody visits use hours?',
        answer:
          'Because something calls it: an uptime check, a robot, or a page that somebody left open with a live connection. An app that only waits for visitors is paused about a second after the last one.',
      },
      {
        question: 'How do I make it sleep?',
        answer:
          'Ask which routes keep it awake. If it is an uptime check, let it call less often or answer it from the cache. If it is a live page, close the connection when nobody looks at the tab.',
      },
      {
        question: 'Can I charge a client for their app?',
        answer:
          'You can read the usage of each app by month and put it on your invoice. If the client pays the hosting directly, give them an organization of their own and move the app there.',
      },
      {
        question: 'Do I get a message before the limit?',
        answer:
          'Create a budget with an amount below the limit and send its message to Slack, PagerDuty or your own email address. You also get an email when the limit is reached and work stops.',
      },
    ],
  },
];
