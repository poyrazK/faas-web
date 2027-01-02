import type { Feature } from './features.ts';

/**
 * Product pages about Gregale's hosting services, under `/features/<slug>`:
 * deploys, functions, autoscaling, the response cache, access, environments,
 * metrics and finding what a release broke. Same shape and rules as
 * `product-features.ts`.
 *
 * Every number in `proof` comes from a run we made on the date in `ranOn`.
 * Re-run it before changing a number.
 *
 * Loaded by `scripts/prerender.mjs` with plain Node: no JSX, no `?raw`.
 */
export const SERVICE_FEATURES: readonly Feature[] = [
  {
    slug: 'deployments',
    group: 'product',
    category: 'Deploys',
    maturity: 'GA',
    plans: 'Free, Hobby, Pro, Scale',
    title: 'Deployments',
    headline: 'Deployments: push to GitHub, and 47 seconds later the first visitor has it',
    summary:
      'Connect a repository and every push goes live in steps, or deploy a folder with one command. A push that does not build never reaches your customers.',
    problem:
      'The first deploy script is ten lines long. A year later it is two hundred, it lives in three repositories, and one person knows why the sleep 30 is there. When that person is on holiday, releases wait.',
    overview:
      'Gregale reads the project, finds the language and the start command, builds it, checks that it answers and moves visitors over in steps. Anyone on the team can release with a push, and the same command works on a laptop and in CI.',
    publishedOn: '2026-12-26',
    updatedOn: '2027-01-01',
    lead: {
      facts: [
        { value: '47 s', label: 'from a push to the first visitor on the new version' },
        { value: '11 s', label: 'until a push that cannot be built was reported as failed' },
        { value: '0 of 1,395', label: 'requests failed during both pushes' },
      ],
      picture: {
        name: 'deployments',
        width: 932,
        height: 336,
        mobileWidth: 412,
        mobileHeight: 336,
        alt: 'The activity of an app in the Gregale console: deployments that were requested, completed and failed, each with its time and the words by GitHub Actions.',
        caption:
          'The activity of one app in the console, with example data. Each deploy shows who asked for it.',
      },
      planNote:
        'Deploys work the same on every plan. Pro has room for 25 apps and Scale for 100, and both take uploads up to 250 MB.',
    },
    codeTitle: 'From a folder first, from GitHub later',
    codeLanguage: 'bash',
    codeSnippet: `# Today: deploy the folder you are in
gregale deploy --name shop

# Later: connect the repository. Every push to main now goes live
gregale github link shop --repo octo/shop --branch main

# Push as usual, then watch that push until it is live and checked
git push
gregale release follow --app shop --verify`,
    proof: {
      ranOn: '2027-01-01',
      intro:
        'We deployed a small Node.js shop from a folder, then connected it to a GitHub repository and pushed two commits. The second one asked for a package version that does not exist. A script called the live address about four times a second during both pushes.',
      results: [
        { label: 'Folder to a live address', value: '41 seconds' },
        { label: 'Push to the first visitor on the new version', value: '47 seconds' },
        { label: 'Push to every visitor on the new version', value: '5 minutes 11 seconds' },
        { label: 'Push that cannot be built, reported as failed', value: '11 seconds' },
        { label: 'Requests that failed during both pushes', value: '0 of 1,395' },
      ],
      note: 'Visitors moved over in steps, which is the default. That is why the last one arrived more than four minutes after the first.',
    },
    highlights: [
      {
        title: 'No build file to write',
        detail:
          'Node.js, Python, Go and other common projects are recognized from their own files. If there is a Dockerfile, Gregale uses it.',
      },
      {
        title: 'Your customers never meet a failed build',
        detail:
          'The version that is live keeps answering until the new one is built and has passed its check. If that never happens, nothing changes for them.',
      },
      {
        title: 'A preview for each pull request',
        detail:
          'With the repository connected, eligible pull requests get their own running copy and a link for the reviewer.',
      },
      {
        title: 'No key in your repository settings',
        detail:
          'The connection uses a GitHub App. If you prefer GitHub Actions, the workflow proves who it is with a short-lived identity, so there is no secret to store.',
      },
      {
        title: 'The same command in CI',
        detail:
          'What you run on your laptop also runs in any pipeline, waits for the result and fails the job when the release fails.',
      },
    ],
    limits: [
      'Direct connections are for GitHub. For GitLab or Bitbucket, run the deploy command in their pipelines.',
      'A repository of functions deploys from the command line or a pipeline today, not from a push.',
      'An upload can be up to 100 MB, or 250 MB on Pro and Scale. Keep build results and data out of it.',
      'Moving visitors in steps takes a few minutes. When you want it at once, add the option for an immediate release.',
    ],
    elsewhere: [
      'Pick Vercel for a Next.js site that is mostly pages. The same company makes the framework.',
      'Keep your own pipeline when a release must pass approvals and tools that already live there. It can still call Gregale at the end.',
    ],
    docSlugs: [
      { slug: 'deploy-from-source', label: 'Deploy a folder' },
      { slug: 'github-connect-repository', label: 'Connect a GitHub repository' },
      { slug: 'github-follow-push', label: 'Follow a push to production' },
      { slug: 'github-deploy-after-ci', label: 'Deploy after your tests pass' },
      { slug: 'github-deploy-tokens', label: 'Deploy from GitHub Actions' },
    ],
    articleSlugs: [
      'deploy-from-github-actions-without-api-key',
      'canary-deploys',
      'preview-environments',
    ],
    faq: [
      {
        question: 'Do we need a Dockerfile?',
        answer:
          'No. Our test shop had a package.json and one JavaScript file. Add a Dockerfile when you need system packages or a build of your own, and Gregale will use it.',
      },
      {
        question: 'Can it wait for our tests?',
        answer:
          'Yes. Turn on deploys after CI, and a push goes live only when the GitHub checks you named have passed.',
      },
      {
        question: 'What happens if two of us push in a row?',
        answer:
          'Each push becomes its own release with its own number and log. You can see which commit is live, and go back to an earlier one with one command.',
      },
    ],
  },
  {
    slug: 'functions',
    group: 'product',
    category: 'Compute',
    maturity: 'GA',
    plans: 'Free, Hobby, Pro, Scale',
    title: 'Functions',
    headline: 'Functions: several languages behind one address, released with one command',
    summary:
      'Write handlers in Node.js, Python or Go and deploy them together. They share one URL, sleep between calls and can use the same database as your app.',
    problem:
      'One function is simple. Then the team has six: a gateway in front, a role for each, a pipeline for each, and the Python one is set up differently from the others. The code that does the work is still forty lines long.',
    overview:
      'List your functions in one file. One command deploys all of them, builds only the ones that changed and puts them behind one address. Each runs in its own virtual machine and stops when nobody calls it.',
    publishedOn: '2026-12-26',
    updatedOn: '2027-01-02',
    lead: {
      facts: [
        { value: '1 of 3', label: 'functions was built again after we changed one' },
        {
          value: '1 minute 54 s',
          label: 'for the first deploy of three functions in two languages',
        },
        { value: '0.16 s', label: 'for a call while the function was awake' },
      ],
      picture: {
        name: 'functions',
        width: 932,
        height: 480,
        mobileWidth: 412,
        mobileHeight: 662,
        alt: 'The list of apps in the Gregale console: Python, Go and container apps side by side, each with its state, requests in 24 hours, typical time and errors.',
        caption:
          'Functions and apps in one list in the console, with example data. The runtime column shows Python and Go next to each other.',
      },
      planNote:
        'Each function counts as one app: 25 on Pro and 100 on Scale. A call can run for 5 minutes on Pro and 15 on Scale.',
    },
    codeTitle: 'Three functions, two languages, one URL',
    codeLanguage: 'yaml',
    codeSnippet: `# gregale.yaml, then run: gregale deploy
functions:
  - name: hello
    root: functions/hello        # handler.js, answers at /
    entry: true
  - name: resize
    root: functions/resize       # handler.js
    routes: ["/resize", "/resize/*"]
  - name: invoice
    root: functions/invoice      # handler.py
    routes: ["/invoice", "/invoice/*"]
    runtime: python313`,
    proof: {
      ranOn: '2027-01-01',
      intro:
        'We deployed exactly this project: two Node.js functions and one Python function. Then we changed one of them and deployed the whole project again. Response times were measured from Turkey, so they include the way to the server and back.',
      results: [
        { label: 'First deploy of all three', value: '1 minute 54 seconds' },
        { label: 'Functions built again after one change', value: '1 of 3' },
        {
          label: 'Second deploy, until the new version took its first visitors',
          value: '1 minute 29 seconds',
        },
        {
          label: 'Second deploy, until every visitor had it',
          value: 'About 18 minutes, in steps',
        },
        { label: 'First call after a quiet period', value: '0.73 seconds' },
        { label: 'Typical call while awake', value: '0.16 seconds' },
      ],
      note: 'A new version starts with 1% of visitors and grows in steps while it stays healthy. To skip the steps, add --rollout immediate.',
    },
    highlights: [
      {
        title: 'One address, no gateway to set up',
        detail:
          'The routes are part of the file. Gregale makes the routing rules, and the browser sees one domain.',
      },
      {
        title: 'Mix languages where it helps',
        detail:
          'Keep the web part in Node.js and the PDF part in Python. Both run on versions you choose. Anything that compiles to one Linux program works too.',
      },
      {
        title: 'Long enough for real work',
        detail:
          'A call has 30 seconds by default. You can raise that to 1 minute on Hobby, 5 on Pro and 15 on Scale.',
      },
      {
        title: 'Started by more than a request',
        detail:
          'The same function can run on a schedule or when Stripe, GitHub or Shopify sends an event. Gregale checks the signature first.',
      },
      {
        title: 'The same database as your app',
        detail:
          'A function gets its connection and its secrets as environment variables, like any other app on Gregale. There is no second way of doing things.',
      },
    ],
    limits: [
      'Each function counts as one app in your plan: 1 on Free, 5 on Hobby, 25 on Pro and 100 on Scale.',
      'Go and ready-made programs are in beta. Node.js 22 and 24 and Python 3.12 and 3.13 are generally available.',
      'Timers do not run between calls. Work that must finish after the answer belongs in a workflow or a background job.',
      'A project of functions deploys from the command line or a pipeline, not from a GitHub push yet.',
      'A new version reaches visitors in steps, so for some minutes the old and the new one both answer.',
    ],
    elsewhere: [
      'Pick Cloudflare Workers for tiny functions that must answer close to users everywhere. Gregale runs in one region today.',
      'Pick AWS Lambda when the trigger is another AWS service, such as a file in S3 or a row in DynamoDB.',
    ],
    docSlugs: [
      { slug: 'functions', label: 'Functions and runtimes' },
      { slug: 'functions-several-in-one-project', label: 'Several functions in one project' },
      { slug: 'functions-one-address', label: 'Put them behind one address' },
      { slug: 'functions-triggers', label: 'Schedules and webhooks' },
      { slug: 'functions-config-in-code', label: 'Settings next to the code' },
    ],
    articleSlugs: [
      'several-functions-behind-one-url',
      'call-one-serverless-function-from-another',
      'vercel-function-timeout-limit',
    ],
    faq: [
      {
        question: 'Should I write a function or an app?',
        answer:
          'Write a function when one file answers one kind of request. Use an app when you already have a framework such as Express, FastAPI or Next.js. Both sleep when idle and cost the same.',
      },
      {
        question: 'How slow is the first call?',
        answer:
          'In our run, the first call after a quiet period took 0.73 seconds from Turkey, against 0.16 for the next ones. Part of that is the new connection. A function that loads a large library needs longer.',
      },
      {
        question: 'Can one function call another?',
        answer:
          'Yes. The SDKs have a call for it, and a sleeping function is woken by the call. Another account cannot use that path.',
      },
    ],
  },
  {
    slug: 'autoscaling',
    group: 'running',
    category: 'Scaling',
    maturity: 'GA & Beta',
    plans: 'Hobby, Pro, Scale',
    title: 'Autoscaling',
    headline: 'Autoscaling: more copies when a crowd arrives, and you set the ceiling',
    summary:
      'Say how many requests one copy should handle. Gregale starts more when traffic rises, stops them when it falls and never goes over the number you allow.',
    problem:
      'The launch email goes out at nine and four thousand people click in ten minutes. The app that was fine at eight now takes twelve seconds to answer. The team can keep six servers running all year for that morning, or ask somebody to sit there and press a button.',
    overview:
      'You set two numbers: the load one copy should carry and the most copies you want. The rest happens by itself. New copies start from a saved state of your running app, so they skip the slow part of starting.',
    publishedOn: '2026-12-26',
    updatedOn: '2027-01-02',
    lead: {
      facts: [
        { value: '3,740', label: 'tickets sold in 40 seconds, against 658 with one copy' },
        { value: '0.25 s', label: 'typical wait, against 1.5 seconds with one copy' },
        { value: '16 s', label: 'after the last buyer, one copy was left' },
      ],
      picture: {
        name: 'autoscaling',
        width: 940,
        height: 314,
        mobileWidth: 420,
        mobileHeight: 352,
        alt: 'The instances page in the Gregale console, filtered to one app: three copies of image-resize are running, each with its memory, start time and last request.',
        caption: 'Three running copies of one app in the console, with example data.',
      },
      planNote:
        'One app can run 5 copies on Pro and 20 on Scale. Extra copies use the running hours of the plan for the seconds they run.',
    },
    codeTitle: 'Two numbers, in the file or on the command line',
    codeLanguage: 'bash',
    codeSnippet: `# One copy for every 5 requests a second, six copies at most
gregale app tickets scale --max-concurrency 6 --autoscale-target-rps 5

# Watch the copies come and go
gregale app instances tickets

# Keep one copy awake all day, for an app that must never be cold
gregale app tickets scale --min 1`,
    proof: {
      ranOn: '2027-01-01',
      intro:
        'We built a ticket shop that is slow on purpose: buying takes a quarter of a second, and one copy can serve four buyers at a time. Then 24 buyers clicked without a break for 40 seconds, first against one copy and then with up to six. The buyers ran on Gregale too, so the times leave out the way across the internet.',
      results: [
        { label: 'Tickets sold with one copy', value: '658' },
        { label: 'Tickets sold with up to six copies', value: '3,740' },
        { label: 'Typical wait with one copy', value: '1.5 seconds' },
        { label: 'Typical wait with up to six copies', value: '0.25 seconds' },
        { label: 'Back to one copy after the last buyer', value: '16 seconds or less' },
        { label: 'Requests that failed', value: 'None of 4,398' },
      ],
      note: 'With autoscaling on, a second copy was already running when the crowd came. The other four started within about a second of each other.',
    },
    highlights: [
      {
        title: 'Copies start in about a second',
        detail:
          'In our run, four more copies started within about a second of each other. They are restored from a snapshot of the app after it has started, so your imports and setup do not run again.',
      },
      {
        title: 'You choose what busy means',
        detail:
          'Requests per second suits most web apps. You can also push your own number, such as orders waiting in a table, and scale on that.',
      },
      {
        title: 'There is always a ceiling',
        detail:
          'The highest number of copies is a setting, not a surprise. It protects your bill, and it protects a database that accepts only so many connections.',
      },
      {
        title: 'Down to nothing',
        detail:
          'After the quiet time of your plan, the copies stop. With no minimum set, the last one stops too, and the next visitor wakes it.',
      },
      {
        title: 'A spare for sudden bursts',
        detail:
          'On Pro and Scale you can keep one or more extra copies ready while the app is busy, so the first people in a burst do not wait for a start.',
      },
    ],
    limits: [
      'One app can run up to 2 copies on Hobby, 5 on Pro and 20 on Scale. Free runs one.',
      'Scaling targets in gregale.yaml and your own metrics are in beta.',
      'Copies do not share memory. Keep sessions and counters in a database or a cache.',
      'More copies do not help a slow database. If every request waits for the same query, fix the query first.',
    ],
    elsewhere: [
      'Pick Google Cloud Run when you need hundreds of copies of one service or several regions.',
      'Keep a plain server when the load is the same all day. Autoscaling has nothing to do there.',
    ],
    docSlugs: [
      { slug: 'scaling-policy', label: 'Scaling settings' },
      { slug: 'scale-to-zero', label: 'Scale to zero' },
      { slug: 'plans', label: 'Copies on each plan' },
    ],
    articleSlugs: [
      'autoscale-requests-per-second-cpu-schedule',
      'autoscale-from-zero-kafka-lag-custom-metrics',
    ],
    faq: [
      {
        question: 'How do I pick the number of requests for one copy?',
        answer:
          'Send traffic to one copy until it gets slow, and use about two thirds of that number. Our ticket shop could serve 16 requests a second, and a target between 5 and 10 worked well.',
      },
      {
        question: 'Do I pay for the extra copies?',
        answer:
          'Yes, for the seconds they run and the memory they have. When they stop, the counting stops. A spending limit on the account applies to them too.',
      },
      {
        question: 'Can I be ready before the crowd comes?',
        answer:
          'Yes. Raise the minimum before the newsletter goes out and lower it later. If it happens every day at the same hour, a schedule can do it for you.',
      },
    ],
  },
  {
    slug: 'response-cache',
    group: 'product',
    category: 'Speed',
    maturity: 'Beta',
    plans: 'Hobby, Pro, Scale',
    title: 'Response cache',
    headline: 'Answer the same question once, even while your app sleeps',
    summary:
      'Pick a public route and how long its answer stays good. Visitors get the saved copy from Gregale, and your app and database do the work once.',
    problem:
      'Two thousand people open the price list and your app asks the database for the same forty rows two thousand times. The page is slow, the database is busy, and nothing on it has changed since Tuesday.',
    overview:
      'One command saves the answers of a route for as long as you say. There is no Redis to run and no code to change. When the prices change, you clear the copy and the next visitor gets the new one.',
    publishedOn: '2026-12-26',
    updatedOn: '2026-12-26',
    codeTitle: 'Save a route, then clear it when it changes',
    codeLanguage: 'bash',
    codeSnippet: `# Keep the catalog for a minute. For five minutes more, an old copy
# is fine while the app sleeps
gregale edge cache GET /catalog for 60s --app tickets \\
  --stale-while-revalidate 5m \\
  --stale-if-error 0s \\
  --refresh-only-when-awake

# The prices changed
gregale edge cache purge tickets --path /catalog`,
    proof: {
      ranOn: '2026-12-26',
      intro:
        'Our test app needs 400 milliseconds to make its catalog, and it counts how often it does that. We added the rule above and asked for the catalog 40 times. Then we left the app alone until it was asleep and asked once more. Times are from Turkey, where the network alone takes about 0.45 seconds.',
      results: [
        { label: 'Without the cache', value: '0.87 seconds' },
        { label: 'With the cache', value: '0.47 seconds' },
        { label: 'Times the app made the catalog for 40 visitors', value: '1' },
        { label: 'Answer while the app was asleep', value: '0.52 seconds, app stayed asleep' },
        { label: 'First visitor after clearing the copy', value: 'Got a new catalog' },
      ],
    },
    highlights: [
      {
        title: 'Works while the app is asleep',
        detail:
          'The copy lives at Gregale, not in your app. A price list can answer all night without waking anything.',
      },
      {
        title: 'Private answers stay out',
        detail:
          'Requests with cookies or an Authorization header skip the cache. Nobody sees the page of the person before them.',
      },
      {
        title: 'An old answer beats an error page',
        detail:
          'If you allow it, visitors keep getting the last good copy for a few minutes when the app returns errors.',
      },
      {
        title: 'Clear one thing, not everything',
        detail:
          'Clear one path, a group of routes with a tag, or the whole app. You can do it from your pipeline after you publish.',
      },
      {
        title: 'You can see what it did',
        detail:
          'Each answer says how old it is. The console shows how many came from the cache and why the others did not.',
      },
    ],
    comparison: [
      {
        capability: 'What you change',
        typicalPaas: 'Headers in your code, then a CDN in front with rules of its own',
        gregale: 'One command for each route',
      },
      {
        capability: 'A sleeping app',
        typicalPaas: 'The visitor waits for it to start',
        gregale: 'The copy answers and the app keeps sleeping',
      },
      {
        capability: 'After a new release',
        typicalPaas: 'Old copies can stay until somebody remembers them',
        gregale: 'Copies are kept for each release, so a new version starts with its own',
      },
    ],
    limits: [
      'The response cache is in beta and needs Hobby or higher.',
      'It is for public GET routes. Pages for signed-in people always go to your app.',
      'The copies are kept in the region where your app runs. It makes your app faster, but it is not a worldwide CDN.',
      'A copy can be as old as the time you allow. For stock levels or balances, choose a few seconds or leave the route out.',
    ],
    elsewhere: [
      'Put Cloudflare in front when images and scripts must load fast on every continent.',
      'Use a Redis-compatible cache for values inside your code, such as sessions or the result of one slow query.',
    ],
    docSlugs: [
      { slug: 'cache', label: 'How the cache works' },
      { slug: 'cache-create-rule', label: 'Save a route' },
      { slug: 'cache-keep-app-parked', label: 'Answer without waking the app' },
      { slug: 'cache-purge', label: 'Clear saved answers' },
      { slug: 'cache-after-deploy', label: 'Refresh after a release' },
    ],
    articleSlugs: [
      'cache-api-responses-while-app-sleeps',
      'declarative-edge-response-cache',
      'public-api-cache-origin-503',
    ],
    faq: [
      {
        question: 'Do I have to set headers in my app?',
        answer:
          'No. The rule decides. If your app says that an answer is private or must not be stored, Gregale respects that.',
      },
      {
        question: 'Does a cached answer cost anything?',
        answer:
          'Your app does not run for it, so it uses no compute time. The data that is sent still counts toward the traffic in your plan.',
      },
      {
        question: 'How do I know that a visitor got the copy?',
        answer:
          'Look at the age header in the response. It says how many seconds old the copy is. A fresh answer from the app has none.',
      },
    ],
  },
  {
    slug: 'internal-tools',
    group: 'running',
    category: 'Access',
    maturity: 'GA',
    plans: 'API key from Hobby; password and IP allowlist on Pro and Scale',
    title: 'Internal tools',
    headline: 'Internal tools: a lock on the refund page, and no login to write',
    summary:
      'Close an admin page with a password, your office network or an API key. Gregale checks it before the request reaches the app, so the code stays simple.',
    problem:
      'Someone made the refund page in an afternoon with a coding agent. It works, the whole support team uses it, and it is open to anyone who finds the address. In May 2026, security researchers reported about 5,000 AI-built apps open to anyone, many of them with company data inside.',
    overview:
      'The lock is a setting of the app, not a part of its code. You can add it to a tool that is already live, and change it later. Whoever does not pass is turned away at the gateway.',
    publishedOn: '2026-12-26',
    updatedOn: '2027-01-02',
    lead: {
      facts: [
        { value: '30 of 30', label: 'visits from a network that is not on the list were refused' },
        { value: 'None', label: 'of them reached the app' },
        { value: '10', label: 'wrong passwords in a minute, and that network has to wait' },
      ],
      picture: {
        name: 'internal-tools',
        width: 932,
        height: 256,
        mobileWidth: 412,
        mobileHeight: 344,
        alt: 'The access setting of an app in the Gregale console: who can open the public URL, with “Username and password” selected and a name and a hidden password filled in.',
        caption: 'The lock in the console, with example data. The app itself has no login code.',
      },
      planNote:
        'The password and the network list are on Pro and Scale. An API key works from Hobby.',
    },
    codeTitle: 'Deploy the tool, then choose the lock',
    codeLanguage: 'bash',
    codeSnippet: `# The tool itself has no login code
gregale deploy --name refund-desk

# A user name and password for the team
gregale app update refund-desk --public-auth basic \\
  --basic-user support --basic-pass "$PASS"

# Or: only from the office and the VPN
gregale app update refund-desk --public-auth ip_allowlist \\
  --ip-allowlist 203.0.113.0/24 --ip-allowlist 198.51.100.7/32`,
    proof: {
      ranOn: '2027-01-02',
      intro:
        'We deployed a refund page with no login in it. The page counts every request that reaches it. Then we tried to get in with no password, with wrong passwords and from a network that was not on the list.',
      results: [
        { label: 'Right after the first deploy, no key', value: 'Refused' },
        { label: 'No password, or a wrong one', value: 'Refused' },
        {
          label: 'Wrong passwords in a minute until that network had to wait',
          value: '10',
        },
        { label: 'How long it waited, even with the right password', value: '28 seconds' },
        { label: 'From a network that is not on the list', value: '30 of 30 refused' },
        { label: 'Of those 30, how many reached the app', value: 'None' },
        { label: 'New network list in force after the command ended', value: '0.2 seconds' },
      ],
    },
    highlights: [
      {
        title: 'Closed from the first minute',
        detail:
          'On a paid plan a new app starts private. Nobody can visit it until you open it, so there is no gap between the deploy and the lock.',
      },
      {
        title: 'The app never sees the wrong people',
        detail:
          'A refused request stops at the gateway. It cannot find a bug in your page, because the page never sees it.',
      },
      {
        title: 'Guessing gets slow',
        detail:
          'Ten wrong passwords in a minute and that network has to wait. You do not have to build that yourself.',
      },
      {
        title: 'Closed to everyone',
        detail:
          'A tool that only runs on a schedule needs no visitors. Set it to internal, and only Gregale can call it, for example to start the nightly run.',
      },
      {
        title: 'It sleeps between uses',
        detail:
          'A page that five people open twice a day should not run all day. It stops when nobody uses it and starts again on the next click.',
      },
    ],
    limits: [
      'The password is one for the whole team. There is no personal login, so you cannot see who made a refund.',
      'When somebody leaves the team, change the password. Everyone else needs the new one.',
      'The password and the network list need Pro or Scale. Free and Hobby do not have them.',
      'The list has room for 16 network ranges on Pro and 64 on Scale. People at home with a changing address need a VPN.',
    ],
    elsewhere: [
      'Put Cloudflare Access in front when each person should sign in with their own Google or Okta account.',
      'Pick Retool when nobody on the team wants to own the code of the tool.',
    ],
    docSlugs: [
      { slug: 'app-access-control', label: 'Make an app private' },
      { slug: 'login-rate-limits', label: 'Slow down password guessing' },
      { slug: 'internal-services', label: 'Services without a public address' },
      { slug: 'custom-domains', label: 'Give the tool its own domain' },
    ],
    articleSlugs: ['host-client-backends-for-agency', 'backend-without-devops'],
    faq: [
      {
        question: 'Is a shared password enough?',
        answer:
          'For a page with low risk and a small team, often yes. For salaries, health data or anything you have to audit by person, use personal logins. You can put them in the app or in front of it.',
      },
      {
        question: 'Can I open one page and lock the rest?',
        answer:
          'The lock covers the whole app. Deploy the public page as a second app, or check access inside your code for the parts that need it.',
      },
      {
        question: 'Does the app get the password?',
        answer:
          'Yes, a password that passed is handed on to the app with the request, as any server would do. An API key is removed before your code sees the request.',
      },
    ],
  },
  {
    slug: 'gradual-releases',
    group: 'running',
    category: 'Releases',
    maturity: 'Beta',
    plans: 'Free, Hobby, Pro, Scale',
    title: 'Gradual releases',
    headline: 'Gradual releases: give a new version to 5% of your visitors first',
    summary:
      'The new version runs next to the old one. Try it on its own link, give it 5% of your visitors, then everyone. One command takes it back in about a second.',
    problem:
      'Your team rewrote the checkout and the tests are green. Nobody wants to give it to every customer at four on a Friday. You want to try it on the real servers first, then with a few customers, then with the rest.',
    overview:
      'A normal deploy already goes out in steps: 1%, 10%, 50%, then everyone, and it goes back by itself when errors rise. Use these commands when your team wants to choose the moment and the share. Both versions are running, so each change is a setting and not a new deploy.',
    publishedOn: '2026-12-26',
    updatedOn: '2027-01-01',
    lead: {
      facts: [
        { value: '25 of 400', label: 'customers got the new version when we set it to 5%' },
        { value: '0.7 to 1.5 s', label: 'to put everyone back on the old version, in six tries' },
        { value: '0 of 1,580', label: 'requests failed while we moved the traffic' },
      ],
      picture: {
        name: 'gradual-releases',
        width: 892,
        height: 220,
        mobileWidth: 372,
        mobileHeight: 316,
        alt: 'The Gregale console: a new version is getting 10% of traffic, the rest stays on v42 and the next step is 50%. Buttons send all traffic to it now or roll it back.',
        caption:
          'The console during an automatic release, with example data. Two buttons end it early: all traffic now, or back.',
      },
      planNote:
        'Gradual releases are on every plan. While two versions share the traffic, both use memory from your plan.',
    },
    codeTitle: 'Release, share and take back with four commands',
    codeLanguage: 'bash',
    codeSnippet: `# Live, but with no visitors. Prints a link where you can try it
gregale deploy --no-traffic

# One visitor in twenty
gregale release traffic set --app shop --release v6 --percent 5

# Everybody
gregale release traffic promote --app shop --release v6

# Or take it back: all visitors return to the old version
gregale release traffic rollback --app shop`,
    proof: {
      ranOn: '2027-01-01',
      intro:
        'We deployed a new version of a small shop with no visitors and then gave it 5%. 400 made-up customers sent three requests each. After that we took the new version back while one of its customers asked for the page ten times a second, and did that six times.',
      results: [
        { label: 'Customers on the new version at 5%', value: '25 of 400' },
        { label: 'Customers who saw both versions', value: '0 of 400' },
        {
          label: 'From the command to the last answer of the new version',
          value: '0.7 to 1.5 seconds',
        },
        { label: 'Giving the new version to everyone', value: '1.2 seconds' },
        { label: 'Requests that failed while we moved the traffic', value: '0 of 1,580' },
      ],
      note: 'Each request carried a customer number, and Gregale picks a version for the customer. So a small group can land a little above or below the share you set. Here 5% of 400 would have been 20.',
    },
    highlights: [
      {
        title: 'You test the version your customers get',
        detail:
          'A version with no visitors has its own link. It uses the real database and the real secrets, so your team sees what customers will see.',
      },
      {
        title: 'Each customer stays on one version',
        detail:
          'Send a customer number with the request, or let Gregale set a cookie. Whoever has the new version keeps it while the share grows.',
      },
      {
        title: 'Two colleagues cannot overwrite each other',
        detail:
          'When you go from nobody straight to everybody, name the version you expect to replace. If a colleague released something in between, the command stops and tells you.',
      },
      {
        title: 'Nobody has to watch a normal release',
        detail:
          'Without any option a deploy goes out in steps by itself. You can write your own steps for an app, and use the commands only for the releases you worry about.',
      },
    ],
    limits: [
      'Gradual releases are in beta.',
      'You choose how many people get the new version, not which ones. To turn something on for one named customer, use a feature flag.',
      'Both versions use the same database. A change that the old version cannot read has to wait until the old version is gone.',
    ],
    elsewhere: [
      'Use a feature flag when the change is one button and not a whole version.',
      'Skip all of this for a tool with ten users. Release it and tell them.',
    ],
    docSlugs: [
      { slug: 'rollouts-dark-deploy', label: 'Release without visitors' },
      { slug: 'rollouts-canary-ladders', label: 'Write your own steps' },
      { slug: 'rollouts-sticky-revisions', label: 'Keep a customer on one version' },
      { slug: 'rollouts', label: 'All release options' },
    ],
    articleSlugs: [
      'keep-user-on-one-version-during-canary',
      'canary-deploys',
      'test-new-version-in-production-before-users',
    ],
    faq: [
      {
        question: 'How is this different from the automatic release?',
        answer:
          'The automatic one decides for you: it starts at 1% and moves on when errors stay low. Here you decide when and how far. You can use both in the same app, one release at a time.',
      },
      {
        question: 'How long can two versions run side by side?',
        answer:
          'As long as you want. We would keep it to a few hours, because each day makes database changes harder and support questions more confusing.',
      },
      {
        question: 'Does the version without visitors cost anything?',
        answer:
          'Only while it runs. It sleeps like any other app, uses memory from your plan while you try it, and stops afterwards.',
      },
    ],
  },
  {
    slug: 'environments',
    group: 'running',
    category: 'Releases',
    maturity: 'Beta',
    plans: 'Hobby, Pro, Scale; short-lived copies on Free',
    title: 'Environments',
    headline: 'Environments: a staging copy of production in about a second',
    summary:
      'Make staging from production with one command. Your team tests there with its own address, settings and releases, and production stays as it is.',
    problem:
      'Staging was set up two years ago by somebody who has left. It has the old Node version, half of the variables and test data nobody remembers. So your team tests in production and calls it careful.',
    overview:
      'An environment is a second set of your services with its own web addresses. It starts with the settings production has today, and after that the two are separate. For a quick experiment, make a copy that removes itself.',
    publishedOn: '2026-12-26',
    updatedOn: '2027-01-01',
    lead: {
      facts: [
        { value: '0.9 s', label: 'to make staging from production, with its five settings' },
        { value: '31 s', label: 'to release a new version only to staging' },
        { value: '0 of 76', label: 'requests to production failed or saw the new version' },
      ],
      picture: {
        name: 'environments',
        width: 932,
        height: 282,
        mobileWidth: 412,
        mobileHeight: 382,
        alt: 'Staging compared with production in the Gregale console: one project setting differs, api-gateway runs a different release, and everything else is the same.',
        caption:
          'The console lists what differs between staging and production, here with example data.',
      },
      planNote:
        'A staging that stays comes with each paid plan. A service that runs in production and in staging counts as one app, and staging sleeps when nobody tests.',
    },
    codeTitle: 'Staging that lasts, and a copy that does not',
    codeLanguage: 'bash',
    codeSnippet: `# Staging, with the settings production has now
gregale environment create shop staging --from production

# Stop staging from sending real emails, then release only there
gregale environment env set shop staging MAIL_MODE=log-only --plain
gregale deploy --project --env staging

# What is different now?
gregale environment diff shop --from staging --to production

# A copy for one experiment. It removes itself after an hour
gregale environment branch shop try-it --from staging --ttl 1h`,
    proof: {
      ranOn: '2027-01-01',
      intro:
        'We made staging from a running project with two services and five settings, changed one setting there and released a new version only to staging. Production kept getting requests the whole time. Then we compared the two and made a short-lived copy of staging.',
      results: [
        { label: 'Making staging from production', value: '0.9 seconds' },
        { label: 'New version, released only to staging', value: '31 seconds' },
        { label: 'Production requests that failed or saw that version', value: '0 of 76' },
        {
          label: 'What the comparison listed',
          value: 'The one setting we changed and the two new releases',
        },
        { label: 'Short-lived copy of staging', value: '1.9 seconds' },
      ],
      note: 'The copy was that quick because it reuses the build that staging already had. Its first answer took 0.6 seconds.',
    },
    highlights: [
      {
        title: 'It starts from what is true today',
        detail:
          'Service settings, routes, variables and secrets come from production. There is no old document to follow and no box to forget.',
      },
      {
        title: 'Changes stay where you make them',
        detail:
          'A variable you change in staging does not reach production, and the other way round. The same is true for releases.',
      },
      {
        title: 'You see what differs',
        detail:
          'One command compares two environments and lists what is different, before that difference becomes a bug.',
      },
      {
        title: 'Copies that clean up after themselves',
        detail:
          'Give an experiment its own copy with an end time, from one hour to 30 days. When the time is over, Gregale removes it.',
      },
      {
        title: 'Staging sleeps too',
        detail:
          'Nobody tests at three in the morning. The services stop when they are quiet and start at the next click.',
      },
    ],
    limits: [
      'Environments are in beta. The Free plan has one short-lived copy at a time, for at most 24 hours, and no lasting staging.',
      'On Hobby only one other environment of a service can run at the same time as production. Pro and Scale have room for several.',
      'Secrets are copied from production. Replace the payment key and the mail key before you test, or your test will send real emails.',
      'Schedules, alerts and custom domains are not copied. Staging gets its own addresses.',
      'A copy of a database counts toward the number of databases in your plan. Hobby includes one, so staging cannot have its own there.',
    ],
    elsewhere: [
      'Use a pull request preview when you want to look at one change. It is made and removed for you.',
      'Use a separate account when testers must not be able to see anything about production.',
    ],
    docSlugs: [
      { slug: 'project-environments', label: 'Named environments' },
      { slug: 'environment-branches', label: 'Short-lived copies' },
      { slug: 'multi-service', label: 'Projects with several services' },
      { slug: 'env', label: 'Variables for each environment' },
      { slug: 'preview-environments', label: 'Pull request previews' },
    ],
    articleSlugs: ['staging-shutdown-schedule-vs-auto-sleep', 'preview-environments'],
    faq: [
      {
        question: 'Do staging services count toward our number of apps?',
        answer:
          'A service that exists in production and staging is one app with two environments. A service that exists only in staging takes a place of its own.',
      },
      {
        question: 'Does staging cost extra?',
        answer:
          'Only while it runs. It uses the compute time of the same plan, and it stops when nobody uses it.',
      },
      {
        question: 'What is the difference between staging and a branch?',
        answer:
          'Staging stays until you delete it and gets its own releases. A branch is a copy of an environment with an end date. Use it to try a risky change, then throw it away.',
      },
    ],
  },
  {
    slug: 'metrics-and-logs',
    group: 'running',
    category: 'Observability',
    maturity: 'GA & Beta',
    plans: 'Logs on all plans; metrics and forwarding from Hobby',
    title: 'Metrics and logs',
    headline: 'Metrics and logs: see how fast every app is before you install anything',
    summary:
      'Requests, response times and errors for every app from the first deploy, without an agent. Logs in the terminal, or sent on to the tool your team uses.',
    problem:
      'A customer writes that the product is slow. Slow for whom, since when? Monitoring is on the list for next quarter, so somebody opens the site, it loads fine on their laptop, and support answers that they cannot see a problem.',
    overview:
      'All traffic passes through Gregale on its way to your app, so Gregale can count and time it. There is no library to add. What your app prints becomes its log, and each line knows which release wrote it.',
    publishedOn: '2026-12-26',
    updatedOn: '2027-01-02',
    lead: {
      facts: [
        { value: '300 of 300', label: 'log lines arrived at the other tool' },
        { value: '0.6 s', label: 'after the last request, the last line was there' },
        { value: 'None', label: 'of this needed a package in the app' },
      ],
      picture: {
        name: 'metrics-and-logs',
        width: 940,
        height: 340,
        mobileWidth: 420,
        mobileHeight: 562,
        alt: 'The metrics page of one app in the Gregale console: 441,600 requests in 24 hours, 0.48% errors, and response times of 19, 91 and 424 milliseconds.',
        caption:
          'One day of one app in the console, with example data. The slowest 1% stands next to the typical request.',
      },
      planNote:
        'Logs stay for 30 days on Pro and 90 on Scale. Metrics and log forwarding come with every paid plan.',
    },
    codeTitle: 'Look at the numbers, follow the log, send it on',
    codeLanguage: 'bash',
    codeSnippet: `gregale metrics shop --range 1h
# Requests:   1421
# Latency:    p50=3.9ms p95=17.0ms p99=25.0ms
# Error rate: 4.88%

# Find one order in the log
gregale logs shop --since 30m --grep "order 150"

# Send every line to your logging tool as well
LOG_TOKEN='Bearer ...' gregale logs drain create --app shop \\
  --url https://logs.example.com/ingest --auth-header-env LOG_TOKEN`,
    proof: {
      ranOn: '2027-01-01',
      intro:
        'The numbers above are from a test app with no monitoring code in it, in an hour in which we made one page fail on purpose. For the log, we sent 300 requests that print one line each and counted the lines that arrived at a second app.',
      results: [
        { label: 'Packages we installed for this', value: 'None' },
        { label: 'Requests counted in that hour', value: '1,421, and 4.88% of them failed' },
        { label: 'Log lines sent on', value: '300 of 300' },
        { label: 'Last line there after the last request', value: '0.6 seconds' },
        { label: 'Finding one line in the log', value: '0.6 seconds' },
      ],
      note: 'In a first run 299 lines arrived. The missing one was not in the app’s own log either, and we had not written down whether that request was answered. So we ran it again and checked every answer.',
    },
    highlights: [
      {
        title: 'Typical and slow, side by side',
        detail:
          'You see the time for a normal request and for the slowest 5% and 1%. That is where the customer who wrote to you is.',
      },
      {
        title: 'Every line knows its release',
        detail:
          'A forwarded log line carries the app, the release, the commit and the copy that wrote it. You can filter by release without changing a print statement.',
      },
      {
        title: 'Keep the tool you have',
        detail:
          'Lines leave as JSON or as OpenTelemetry over HTTPS, which most logging services accept. Gregale tells you how many were delivered or dropped.',
      },
      {
        title: 'Your own numbers too',
        detail:
          'Push a value such as orders waiting in a table, and let the number of copies follow it.',
      },
      {
        title: 'All apps in one list',
        detail:
          'One command shows requests, times and errors for every app of the account. The one that is in trouble stands out.',
      },
    ],
    limits: [
      'Metrics need Hobby or higher. Forwarding logs and your own numbers are in beta.',
      'Logs are kept for 1 day on Free, 7 on Hobby, 30 on Pro and 90 on Scale. Forward them if you need them for longer.',
      'The numbers describe requests. They do not show which function in your code is slow. For that, use a profiler or a tracing tool.',
      'Forwarded lines count toward the traffic in your plan.',
    ],
    elsewhere: [
      'Pick Datadog or Grafana when you watch many systems and want them on one screen. Forward the logs there.',
      'Pick Sentry when you need the full error with the values of the variables, or errors from the browser.',
    ],
    docSlugs: [
      { slug: 'logs', label: 'Read and follow logs' },
      { slug: 'logs-drains', label: 'Send logs to another tool' },
      { slug: 'debug-status', label: 'Is my app OK?' },
      { slug: 'alerts', label: 'Get told when a number is wrong' },
    ],
    articleSlugs: [
      'log-drains-forward-app-logs',
      'request-analytics-route-country-referrer-no-script',
      'error-tracking-without-sdk-grouped-issues',
    ],
    faq: [
      {
        question: 'Does measuring slow my app down?',
        answer:
          'No. The gateway that passes the request on also notes how long it took. Nothing runs inside your app for it.',
      },
      {
        question: 'Which tools can receive the logs?',
        answer:
          'Any service that takes JSON or OpenTelemetry over HTTP. You give the address and the token, and the token is stored encrypted.',
      },
      {
        question: 'Can I get a message when something is wrong?',
        answer:
          'Yes. Alerts watch errors, response times and more, and write to Slack, PagerDuty or email. They are in beta and need Hobby or higher.',
      },
    ],
  },
  {
    slug: 'release-debugging',
    group: 'running',
    category: 'Observability',
    maturity: 'Beta',
    plans: 'Hobby, Pro, Scale',
    title: 'Debugging a release',
    headline: 'Debugging a release: the slow route had a name after 57 seconds',
    summary:
      'After each release Gregale compares every route with the version before it and shows both numbers. A clearly worse release is taken back by itself.',
    problem:
      'Tuesday’s release had fourteen commits. On Wednesday somebody says the orders page feels slow. Now three people read diffs, one opens the database, and nobody can say whether it was slow on Monday.',
    overview:
      'Gregale keeps the response times and errors of each route for each release, so Monday’s numbers are already there. A route that got clearly worse goes on a list with both numbers next to each other. For 30 minutes after a release has reached everybody, Gregale also watches for a clear rise in errors or waiting time and goes back to the version before.',
    publishedOn: '2026-12-26',
    updatedOn: '2027-01-02',
    lead: {
      facts: [
        { value: '57 s', label: 'until the slow route was on the list, with both numbers' },
        { value: '100 s', label: 'until Gregale had taken the bad release back by itself' },
        { value: '17 s', label: 'to go back by hand, with no failed request' },
      ],
      picture: {
        name: 'release-debugging',
        width: 932,
        height: 608,
        mobileWidth: 372,
        mobileHeight: 286,
        alt: 'The debugger of one app in the Gregale console: two routes got worse in the newest release, one is 7 times slower and one fails for 12% of its requests.',
        caption:
          'A bad release in the console, with example data. Both routes are named, with the numbers from before and after.',
      },
      planNote:
        'Comparing releases and grouping errors are in beta on Hobby, Pro and Scale. Releases in small steps are on every plan.',
    },
    codeTitle: 'From “it feels slow” to one line',
    codeLanguage: 'bash',
    codeSnippet: `gregale debug regressions shop
# ROUTE             KIND                FACTOR  P95_MS  P95_BASE_MS  ERRORS  AFFECTED
# GET /orders/{id}  latency_and_errors  31.00   310     10           0→20%   160

# The errors behind it, grouped
gregale debug issue list shop

# Why was the release taken back, or held?
gregale debug explain shop

# Go back by hand
gregale rollback shop --to v4`,
    proof: {
      ranOn: '2027-01-02',
      intro:
        'We released a version of a shop in which one route waits 300 milliseconds and fails for every fifth order. We released it to everybody at once, without the usual small steps. Then we sent 320 requests to two routes and did nothing. In a second run we went back by hand. The app has no monitoring library.',
      output: `Error: orders: customer is undefined
  Events:      8, 0 regressions
  Latest event (deployment c63fd194)
    at order (file:///app/server.js:6:24)`,
      results: [
        { label: 'Listed, counted from the first request', value: '57 seconds' },
        { label: 'Route it named', value: 'GET /orders/{id}, 10 ms before and 310 ms after' },
        { label: 'The route that was fine', value: 'Not on the list' },
        { label: 'Taken back by Gregale, after the release was live', value: '100 seconds' },
        { label: 'Going back by hand, second run', value: '17 seconds' },
        { label: 'Requests answered while we went back by hand', value: '93 of 93' },
      ],
      note: 'The error above is from a small Express app with the same mistake. Gregale read the file and the line there without a library. Our shop uses no web framework, so its errors were grouped by route and status only.',
    },
    highlights: [
      {
        title: 'Compared with your own app',
        detail:
          'There is no limit to guess. The new version is measured against the one before it, route by route, so a route that was always slow does not raise its hand.',
      },
      {
        title: 'Slower counts, not only broken',
        detail:
          'A route that still answers with 200 but takes three times as long is on the list. An error tracker has nothing to report there.',
      },
      {
        title: 'Addresses are grouped',
        detail:
          'Orders 17 and 4,211 are the same route. You see one line for the route, with the number of requests it touched.',
      },
      {
        title: 'The errors next to it',
        detail:
          'Failures become one issue with their number and their release. The 32 failed orders of our run were one entry, not 32 messages.',
      },
      {
        title: 'Back first, reason later',
        detail:
          'Gregale goes back by itself when a new release is clearly worse, and one command does it when you decide. You read the code with nobody waiting, and the list stays for you.',
      },
    ],
    limits: [
      'Comparing releases and grouping errors are in beta and need Hobby or higher.',
      'It needs traffic to be sure: about 100 slower requests, or 10 failures among at least 50 requests, on a route that also had visitors before.',
      'The comparison runs every five minutes, so a route can take that long to appear. An automatic gradual release stops a version with many errors earlier than that.',
      'When a release command has changed the database since the older version last ran, Gregale does not go back by itself. By hand, it asks you to confirm first.',
      'It tells you where and since when. The reason is still in your code, or in a query.',
    ],
    elsewhere: [
      'Add Sentry when you need the values of variables at the moment of the error, or errors from phones and browsers.',
      'Add a tracing tool such as Honeycomb when one request passes through many services and you need to see each step.',
    ],
    docSlugs: [
      { slug: 'debug-regressions', label: 'Routes that got worse' },
      { slug: 'debug-status', label: 'Is my app OK?' },
      { slug: 'rollback-to-revision', label: 'Go back to a release' },
      { slug: 'route-regression-webhooks', label: 'Send it to your own tool' },
    ],
    articleSlugs: [
      'which-routes-got-slower-after-deploy',
      'error-tracking-without-sdk-grouped-issues',
      'canary-deploys',
    ],
    faq: [
      {
        question: 'Do I have to add anything to my code?',
        answer:
          'No. The gateway times each request, so you get routes, times and errors for every app. In our Express app the file and the line were there too. An app that catches its own errors, or uses no web framework, shows the route and the status until you add one reporter.',
      },
      {
        question: 'Will it wake me up for a small change?',
        answer:
          'A route has to be at least 1.2 times slower over at least 100 requests. For failures, the share has to double and rise by five points. You choose whether it sends you a message.',
      },
      {
        question: 'What if the release was fine and the database is slow?',
        answer:
          'Then many routes get worse at the same moment, and no release matches it. The list shows that too, and it is a good sign that going back will not help.',
      },
    ],
  },
];
