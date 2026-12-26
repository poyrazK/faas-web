import type { Solution } from './solutions.ts';

/**
 * `/solutions/<slug>` pages for a kind of customer, not a kind of problem:
 * B2B SaaS teams, AI products, agencies and teams that move from another host.
 *
 * Numbers in `proof` come from a run we made on the date in `ranOn`.
 * Loaded by `scripts/prerender.mjs` with plain Node: no JSX, no `?raw`.
 */
export const CUSTOMER_SOLUTIONS: readonly Solution[] = [
  {
    slug: 'b2b-saas',
    kicker: 'For B2B SaaS teams',
    title: 'Host a B2B SaaS where one busy customer does not slow down the rest',
    summary:
      'Give each customer their own domain, limit and features on one app. Release to a few of them first, and answer their security questions with facts.',
    problemStatement:
      'Your first ten customers share one app and nobody notices. Then the eleventh connects a script that calls your API two hundred times a second, and the other ten write to you. In the same week a big prospect asks for their own domain, a list of who changed what, and a promise that Friday’s release will not hit them.',
    publishedOn: '2026-12-26',
    updatedOn: '2026-12-26',
    painPoints: [
      {
        before: 'One customer’s import job makes the app slow for everyone.',
        withGregale:
          'Each customer gets a limit of their own. Requests above it are refused before they reach your app, and the others do not notice.',
      },
      {
        before: 'A customer wants app.theirname.com, and certificates become somebody’s job.',
        withGregale:
          'They add two DNS records. Gregale checks them, issues the certificate and renews it, with no fee for each domain.',
      },
      {
        before: 'A new feature goes to all customers, including the one with a demo tomorrow.',
        withGregale:
          'Turn it on for one customer, then for ten percent, then for all, without another deploy. Turn it off on the next request.',
      },
      {
        before: 'A release breaks something, and the biggest customer finds it first.',
        withGregale:
          'A new version starts with 1% of requests and goes back by itself when errors rise.',
      },
      {
        before: 'The security questionnaire asks who can change production, and who did.',
        withGregale:
          'Five roles for your team, and an audit log of every change for the last 90 days.',
      },
    ],
    example: {
      heading: 'A limit for each customer, on one route',
      intro:
        'This rule gives every customer 5 requests a second on one route, with room for a burst of 10. Here the customer comes from a header, which is fine when your own gateway sets it. If callers reach the app directly, use the API key or a value from a signed token, because a header can be invented.',
      language: 'bash',
      code: `gregale edge rule create --app my-saas --kind throttle \\
  --match-host @app --match-path '/products' \\
  --throttle-requests-per-second 5 --throttle-burst 10 \\
  --throttle-key-by composite --throttle-key-field header:x-customer

# A customer's own domain
gregale domain create --app my-saas --domain app.acme.com`,
    },
    proof: {
      ranOn: '2026-12-26',
      intro:
        'We put that rule on a test shop. A customer called Acme sent 200 requests as fast as it could, ten at a time. At the same moment a customer called Globex used the shop normally.',
      results: [
        { label: 'Acme: answered', value: '60 of 200' },
        { label: 'Acme: refused before reaching the app', value: '140 of 200' },
        { label: 'Globex: answered', value: '12 of 12' },
        { label: 'Globex: average time, measured from Turkey', value: '0.49 seconds, as before' },
        { label: 'Lines of code changed in the app', value: 'None' },
      ],
    },
    articleSlugs: [
      'custom-domains-for-saas-customers',
      'per-tenant-api-rate-limiting-without-redis',
      'build-paid-saas-backend-stripe-postgres',
      'postgres-schema-per-tenant',
      'stripe-subscription-webhooks-access-sync',
    ],
    docSlugs: [
      { slug: 'edge-rate-limits', label: 'Limits for each caller' },
      { slug: 'custom-domains', label: 'Custom and wildcard domains' },
      { slug: 'flags', label: 'Features for one customer' },
      { slug: 'rollouts', label: 'Gradual releases' },
      { slug: 'audit-log', label: 'Audit log' },
      { slug: 'postgres', label: 'Managed PostgreSQL' },
    ],
    faq: [
      {
        question: 'Does Gregale keep my customers’ data apart?',
        answer:
          'Not inside your app. Your code and your database decide which customer sees which row. Gregale keeps your app apart from the apps of other companies: each copy runs in its own virtual machine.',
      },
      {
        question: 'Can a large customer have a copy of their own?',
        answer:
          'Yes. Deploy the same code as a second app with its own database and domain. It counts as one more app in your plan and it sleeps when they do not use it.',
      },
      {
        question: 'Do you have SOC 2 or an uptime agreement?',
        answer:
          'Both are in progress, and we do not promise a date. If a contract needs one of them today, tell your customer that early, or pick a host that has it.',
      },
      {
        question: 'Where does the app run?',
        answer:
          'In one region. If a customer needs their data in a certain country, check the region with us before you sign.',
      },
    ],
  },
  {
    slug: 'ai-products',
    kicker: 'For teams with AI in their product',
    title: 'Put AI in your product without one user spending the whole budget',
    summary:
      'Set a daily limit for each user, keep the provider key out of your app and switch to a second provider when the first is down.',
    problemStatement:
      'The assistant is the best thing in your product, and every answer costs you money. One curious user leaves a script running over the weekend. On Monday the invoice has a number nobody expected, the provider was down for an hour on Sunday, and the key is in three places because each service needed it.',
    publishedOn: '2026-12-26',
    updatedOn: '2026-12-26',
    painPoints: [
      {
        before: 'One user can spend in a night what the plan earns in a year.',
        withGregale:
          'Give each user a number of tokens a day. The call that would go over it is refused before it reaches the provider, so it costs nothing.',
      },
      {
        before: 'The provider has a bad hour, and so does your product.',
        withGregale:
          'Name a second provider. When the first one fails, the same call goes there, and your code does not change.',
      },
      {
        before: 'The key is in every service, on two laptops and in the CI settings.',
        withGregale:
          'The gateway holds the key. Your app calls a private address and never has the key, so it cannot leak it.',
      },
      {
        before: 'You know what AI cost last month, but not which customer or feature it was for.',
        withGregale:
          'Send the user and a tag with each call and read the cost by app, model, user and tag.',
      },
      {
        before: 'An answer takes two minutes, and the request is cut off after thirty seconds.',
        withGregale:
          'Send the answer to the browser as it is written, or run the long part as a workflow that continues after a restart.',
      },
    ],
    example: {
      heading: 'Three limits before the first user arrives',
      intro:
        'The first command stores the key at Gregale and connects it to one app. The second sets the most the app may spend in a day and the most one user may use. Your code names the user in a header.',
      language: 'bash',
      code: `# The key goes to the gateway, not into the app
OPENAI_API_KEY=... gregale add ai --app assistant --provider openai

# $25 a day for the app, 50,000 tokens a day for one user
gregale ai policy INTEGRATION_ID --daily-cost 25 --user-daily-tokens 50000

# In your code, on each call:
#   X-Gregale-AI-User: user-4711`,
    },
    proof: {
      ranOn: '2026-12-26',
      intro:
        'We gave each user a very small limit, 250 tokens a day, and let one of them ask three times. Then a second user asked. After that we switched the first provider off. A test provider of our own stood in for the AI company, so we could count the calls that arrived.',
      results: [
        { label: 'First user, three questions', value: '2 answered, 1 refused' },
        { label: 'Time to refuse the third', value: '11 ms' },
        { label: 'Second user, same minute', value: 'Answered' },
        { label: 'Calls with the first provider down', value: '2 of 2 answered by the second' },
        { label: 'Provider keys inside the app', value: 'None' },
      ],
    },
    articleSlugs: [
      'ai-gateway-token-caps-per-user',
      'build-ai-assistant-with-history-and-limits',
      'openai-api-rate-limits-multi-tenant-fairness',
      'change-ai-prompt-without-redeploying',
      'try-new-ai-model-on-10-percent-of-traffic',
      'rag-deployment-architecture-ingestion',
      'build-pdf-intake-extract-data-llm',
    ],
    docSlugs: [
      { slug: 'ai-gateway', label: 'AI gateway' },
      { slug: 'ai-gateway-usage-quality', label: 'Usage and cost' },
      { slug: 'ai-gateway-guardrails', label: 'Which models an app may call' },
      { slug: 'code-workflows', label: 'Workflows for long work' },
      { slug: 'postgres', label: 'Managed PostgreSQL' },
    ],
    faq: [
      {
        question: 'Do you sell the AI models?',
        answer:
          'No. You bring your own account at OpenAI, Anthropic, Google or another provider and pay them directly. Gregale sits in between and checks the limits.',
      },
      {
        question: 'Is the AI gateway ready for production?',
        answer:
          'It is in beta and part of Hobby, Pro and Scale. The limits did what they should in our tests, also with 20 users at the same moment. Try it with a low limit first.',
      },
      {
        question: 'How much slower does it make a call?',
        answer:
          'Between 19 and 25 milliseconds in our test. A model usually needs one or more seconds to answer, so your users will not feel it.',
      },
      {
        question: 'Can I keep embeddings in the same database?',
        answer:
          'Yes, managed PostgreSQL supports pgvector. For many products that is enough, and it saves you from running a second database.',
      },
      {
        question: 'Can my models run on Gregale?',
        answer:
          'No, there are no GPUs. Run a model of your own at a provider that has them, and connect it to the gateway if it speaks the OpenAI format.',
      },
    ],
  },
  {
    slug: 'agencies',
    kicker: 'For agencies and freelancers',
    title: 'Host the backends of all your clients without a server for each one',
    summary:
      'Every client gets their own app, domain and settings. Quiet ones sleep, one script updates them all, and a broken site is one client, not twenty.',
    problemStatement:
      'Twenty clients, twenty small backends: a booking form here, a price calculator there. They live on five servers with five logins, and one of them still runs a version you do not dare to update. When a client calls because the form is down, you first have to remember where it is.',
    publishedOn: '2026-12-26',
    updatedOn: '2026-12-26',
    painPoints: [
      {
        before: 'All clients share one server, so one mistake takes everybody down.',
        withGregale:
          'Each client is an app of its own in its own virtual machine. A broken update stays with one client.',
      },
      {
        before: 'A server for each client, and most of them wait for a visitor all day.',
        withGregale:
          'A quiet app stops and uses nothing. It starts again when somebody opens the page.',
      },
      {
        before: 'An update means signing in to one server after the other.',
        withGregale:
          'One code base and one script. Put your own demo first in the list, so a bad version stops there.',
      },
      {
        before: 'Setting up a new client takes an afternoon.',
        withGregale:
          'Deploy the same code with a new name and a setting. Then point their domain at it, and the certificate comes by itself.',
      },
      {
        before: 'A client asks what their hosting costs, and you have to guess.',
        withGregale: 'Usage is listed for each app, so you can put a real number in the invoice.',
      },
    ],
    example: {
      heading: 'Add a client',
      intro:
        'The code is the same for everybody. The only difference is a setting with the client’s number, which the app uses to find its own rows. It never comes from the request, so a visitor cannot change it.',
      language: 'bash',
      code: `gregale deploy --name client-08 --yes --wait
gregale env set --app client-08 CLIENT_ID=08
gregale app client-08 --no-require-authn
gregale app restart client-08 --fresh --wait

# Their own address
gregale domain create --app client-08 --domain booking.example.com`,
    },
    proof: {
      ranOn: '2026-12-22',
      intro:
        'We ran seven copies of one booking API for seven made-up clients, with one shared Postgres database. Then we updated five of them with a script and waited for them to fall asleep.',
      results: [
        { label: 'A new client online', value: '39 to 50 seconds for most' },
        { label: 'Five clients updated, one after another', value: '4 minutes 40 seconds' },
        { label: 'Asleep a minute later', value: '6 of 7' },
        { label: 'First visitor to a sleeping client', value: 'Waited 0.6 to 1.1 seconds' },
        { label: 'Clients who saw another client’s bookings', value: 'None' },
      ],
      note: 'The very first client took 149 seconds, and two waited about 130 seconds because of a slow upload.',
    },
    articleSlugs: [
      'host-client-backends-for-agency',
      'postgres-schema-per-tenant',
      'custom-domains-for-saas-customers',
      'backend-without-devops',
    ],
    docSlugs: [
      { slug: 'apps', label: 'Manage apps' },
      { slug: 'custom-domains', label: 'Client domains' },
      { slug: 'env', label: 'A setting for each client' },
      { slug: 'plans', label: 'How many apps a plan has' },
      { slug: 'cost-controls', label: 'Spending limits' },
      { slug: 'account-move-projects', label: 'Move a project to another account' },
    ],
    faq: [
      {
        question: 'How many clients fit in one plan?',
        answer:
          'Hobby has room for 5 apps, Pro for 25 and Scale for 100. The running time in the plan is shared, and a small booking backend runs for minutes a day.',
      },
      {
        question: 'Can I host WordPress sites?',
        answer:
          'No. WordPress wants a disk that keeps files, and apps on Gregale do not have one. This page is about APIs, forms and small web apps. Keep WordPress at a host made for it.',
      },
      {
        question: 'What happens when a client leaves?',
        answer:
          'The code is yours and runs anywhere that runs Node.js, Python or a container. Export their rows with normal Postgres tools, and delete the app when they are gone.',
      },
      {
        question: 'Can a client sign in and see only their app?',
        answer:
          'Not inside a shared account, because a role covers the whole organization. If a client wants access, give them an organization of their own.',
      },
    ],
  },
  {
    slug: 'move-to-gregale',
    kicker: 'For teams on another host',
    title: 'Move your app to Gregale while the old host keeps running',
    summary:
      'Deploy a second copy, bring a copy of the database, test both, then move the domain. A step-by-step guide for each of 11 hosts, with the way back.',
    problemStatement:
      'You have wanted to leave your host since the last price change. What stops you is the evening of the move: the database is copied, the domain points to the new place, something does not work, and there is no way back. So the move stays on the list for another quarter.',
    publishedOn: '2026-12-26',
    updatedOn: '2026-12-26',
    painPoints: [
      {
        before: 'A move is one long night, and the old site is off while you work.',
        withGregale:
          'The old host serves everyone while you build the new copy and test it on its own address. Visitors move last, with one DNS change.',
      },
      {
        before:
          'The new host wants its own configuration, so you rewrite things you do not remember.',
        withGregale:
          'A Procfile or a Dockerfile is used as it is. Node.js, Python and Go projects build without either.',
      },
      {
        before: 'Nobody knows how long the database will take.',
        withGregale:
          'You rehearse it. The same import runs once with the old host still online and once more on the day, and prints the number of rows in each table.',
      },
      {
        before: 'When something is wrong on the new side, you are stuck there.',
        withGregale:
          'Point the domain back. Each guide says what to keep on the old host, and until when that works.',
      },
    ],
    example: {
      heading: 'The first hour',
      intro:
        'None of this touches your old host. At the end you have a working copy with real data on its own address, and you know how long the real move will take.',
      language: 'bash',
      code: `# Your code, as it is
gregale deploy --name shop

# The settings, from a file you exported
gregale env set --app shop --file .env.production

# A database for it
gregale add postgres --app shop --postgres-major 18 --with-migrations

# Later, on the day: the domain
gregale domain create --app shop --domain shop.example.com`,
    },
    proof: {
      ranOn: '2026-12-26',
      intro:
        'We took a small Express app written the way Heroku wants it, with a Procfile, a port from the environment and no Dockerfile, and deployed it without changing a line. The database row is from the import test for our guide on December 25, 2026.',
      results: [
        { label: 'Files changed for Gregale', value: 'None' },
        { label: 'Folder to a live address', value: '52 seconds' },
        { label: 'Start command', value: 'Read from the Procfile' },
        { label: 'Import of a database with 878 MB', value: '30 seconds' },
      ],
      note: 'We tested the import with databases we made for it, not with a live database at another company. Rehearse with your own.',
    },
    articleSlugs: [
      'heroku-alternatives',
      'railway-alternatives',
      'render-alternatives',
      'vercel-alternatives',
      'flyio-alternatives',
      'migrate-aws-app-runner-service',
      'move-off-aws-fargate-small-ecs-service',
    ],
    docSlugs: [
      { slug: 'migrate-from-heroku', label: 'From Heroku' },
      { slug: 'migrate-from-render', label: 'From Render' },
      { slug: 'migrate-from-railway', label: 'From Railway' },
      { slug: 'migrate-from-fly', label: 'From Fly.io' },
      { slug: 'migrate-from-vercel', label: 'From Vercel' },
      { slug: 'migrate-from-cloud-run', label: 'From Google Cloud Run' },
      { slug: 'migrate-from-digitalocean', label: 'From DigitalOcean App Platform' },
      { slug: 'migrate-from-koyeb', label: 'From Koyeb' },
      { slug: 'migrate-from-northflank', label: 'From Northflank' },
      { slug: 'migrate-from-replit', label: 'From Replit' },
      { slug: 'migrate-from-coolify', label: 'From Coolify' },
      { slug: 'postgres-import', label: 'Bring a PostgreSQL database' },
      { slug: 'migrate-docker-volume-uploads-to-s3', label: 'Bring uploaded files' },
      { slug: 'migrate-django-sqlite-to-postgres', label: 'From SQLite to PostgreSQL' },
    ],
    faq: [
      {
        question: 'How long is my site offline?',
        answer:
          'Only while you stop changes on the old side, copy the database one last time and move the domain. For a small database that is minutes. The rehearsal tells you your own number.',
      },
      {
        question: 'What does not move?',
        answer:
          'A disk that the app writes to, GPUs, databases other than PostgreSQL, and apps that must run in several regions. Keep a MySQL or MongoDB database where it is and connect to it from Gregale, which needs Pro or Scale because of the port it uses.',
      },
      {
        question: 'Can I go back?',
        answer:
          'Yes, by pointing the domain at the old host again. Orders and changes made on the new side are then missing on the old one, so decide early. Keep the old service for a week before you delete it.',
      },
      {
        question: 'Do I have to change my code?',
        answer:
          'Usually not. The app must read its port and its settings from environment variables, and must not keep files on its disk. Most apps on Heroku, Render or Railway already do that.',
      },
      {
        question: 'Will you do the move for us?',
        answer:
          'We answer questions about it, and a coding agent can do most of the steps from the guides. We do not take over your accounts.',
      },
    ],
  },
  {
    slug: 'ai-built-apps',
    kicker: 'For apps an AI built',
    title: 'Give the app you built with Lovable, Bolt or Cursor a real backend',
    summary:
      'Your AI built the app in a weekend. Before customers put real data in it, move the keys, the rules and the slow work off the page and behind a server.',
    problemStatement:
      'The app looks finished. Twenty people use it and they like it. Then a friend who works in security opens the browser tools, changes a number in the address and reads somebody else’s booking. In 2026 the security company UpGuard found 16,326 databases of web apps that strangers could read, and more than half of them held personal information.',
    publishedOn: '2026-12-26',
    updatedOn: '2026-12-26',
    painPoints: [
      {
        before:
          'The key for payments or email is inside the page, where every visitor can copy it.',
        withGregale:
          'Keys are stored sealed and only your server can use them. When a deploy still has one in the code, it is refused before anything goes online.',
      },
      {
        before:
          'The page talks to the database directly, and one missing rule shows everyone’s data.',
        withGregale:
          'The page asks your server, and the server checks who is asking. The address and the password of the database never leave it.',
      },
      {
        before: 'Two people book the same table in the same second, and both get a confirmation.',
        withGregale:
          'PostgreSQL decides. The second booking is refused by the database, even when fifty people press the button together.',
      },
      {
        before:
          'The AI repaired the calendar and broke the sign-up. You notice from an angry email.',
        withGregale:
          'A new version starts with 1% of visitors and goes back by itself when it fails. You can go back in one command too.',
      },
      {
        before: 'The confirmation email fails at night, and nobody ever hears about it.',
        withGregale:
          'Slow work runs in the background and is tried again. What still fails waits on a list with its data, so you can run it again in the morning.',
      },
    ],
    example: {
      heading: 'From the repository to a real address',
      intro:
        'Send the code from your tool to a GitHub repository or download it. Then these commands do the rest, or you give this page to Claude Code or Cursor and let it run them. Ask it to put every read and write behind the server first.',
      language: 'bash',
      code: `# The keys go in a file that is not in the repository
gregale deploy --name bookings --secrets-file .env.production

# A database for it. The app finds the address in DATABASE_URL
gregale add postgres --app bookings --with-migrations

# From now on every push goes live by itself
gregale github connect
gregale github link bookings --repo you/bookings`,
    },
    proof: {
      ranOn: '2026-12-26',
      intro:
        'We deployed a small booking app with a server and a PostgreSQL database, and then tried five things that often go wrong in apps like this. Ana and Ben are test users.',
      results: [
        { label: 'A visitor asks for the bookings without signing in', value: 'Refused' },
        { label: 'Ben opens Ana’s booking by changing the number', value: 'Not found' },
        { label: 'Somebody invents a sign-in cookie for Ana', value: 'Refused' },
        {
          label: '50 people book the same table at the same moment',
          value: '1 booking, 49 times “taken”',
        },
        { label: 'Keys or database addresses in the page', value: 'None' },
      ],
      note: 'These checks live in the code of the app and in its database. Gregale does not add them for you. The list is short, so ask your AI to run the same five tests on your app before you invite anybody. The number of open databases is from UpGuard’s study of Supabase apps, on upguard.com under Labs.',
    },
    articleSlugs: [
      'deploy-vibe-coded-app-to-production',
      'lovable-python-backend-fastapi',
      'cursor-deploy-production-safely',
      'postgres-rest-api-row-level-security',
      'host-python-fastapi-with-supabase',
    ],
    docSlugs: [
      { slug: 'deploy-from-source', label: 'Deploy a folder' },
      { slug: 'github-connect-repository', label: 'Deploy from GitHub' },
      { slug: 'secrets', label: 'Keep keys off the page' },
      { slug: 'postgres', label: 'Managed PostgreSQL' },
      { slug: 'deploy-scans', label: 'What a deploy is checked for' },
      { slug: 'claude-code', label: 'Let Claude Code do it' },
    ],
    faq: [
      {
        question: 'Can I go on building in Lovable or Bolt?',
        answer:
          'Yes, if your tool sends its changes to a GitHub repository. Connect that repository, and what you build there goes live here. Changes on the server side are easier in Cursor or Claude Code.',
      },
      {
        question: 'Do I have to leave Supabase?',
        answer:
          'No. Many teams keep the sign-in and the database there and run only the server on Gregale. If you want everything in one place later, there is a guide for moving the database.',
      },
      {
        question: 'I am not a developer. Can I do this?',
        answer:
          'With a coding agent, mostly yes. It can run the commands and explain what they do. For an app with health data, money or children in it, pay a developer for a day to read the code first.',
      },
      {
        question: 'Does Gregale check if my app is safe?',
        answer:
          'It checks for keys in the code, for packages with known holes and for a version that does not start. It cannot know that Ben may not see Ana’s booking. That rule is yours, and the test for it takes five minutes.',
      },
    ],
  },
  {
    slug: 'security-questionnaire',
    kicker: 'For your first big customer',
    title: 'Answer the security questionnaire of your first big customer',
    summary:
      'Eighty questions about where data is, who can touch it and what happens after a mistake. Our answers, the proof you can show, and what is missing.',
    problemStatement:
      'The deal is almost done. Then their IT department sends a spreadsheet with eighty questions, and the call is on Thursday. You know your own code. You do not know which TLS versions your host accepts, if another company’s app can reach yours, or who at the host could look into your database.',
    publishedOn: '2026-12-26',
    updatedOn: '2026-12-26',
    painPoints: [
      {
        before: '“How is our data separated from other companies?”',
        withGregale:
          'Every copy of your app runs in a virtual machine of its own, with its own network and user. It is not a container that shares a kernel with a stranger.',
      },
      {
        before: '“Who can change the production system?”',
        withGregale:
          'Five roles, from owner to viewer. An owner can require two-factor sign-in from everybody, and you can print the list of members on the day they ask.',
      },
      {
        before: '“Do you keep a record of changes?”',
        withGregale:
          'Yes, for 90 days: sign-ins, releases, secrets, domains and members, with the time. The record shows that a secret changed and never what it was.',
      },
      {
        before: '“Which other companies process our data, and where?”',
        withGregale:
          'A public list names each of them, what it receives and in which country. Customers hear about a new one at least 30 days before.',
      },
      {
        before: '“How fast do you tell us about a breach?”',
        withGregale:
          'Our data processing agreement says without undue delay and within 72 hours. It is part of the terms, so you do not have to negotiate it.',
      },
    ],
    example: {
      heading: 'Collect the proof in ten minutes',
      intro:
        'People who send questionnaires like documents more than promises. Each of these commands prints something you can attach.',
      language: 'bash',
      code: `# Who has access, and with which role
gregale org members list acme

# What changed in the last three days
gregale audit list --since 72h

# Which settings of the app are not as strict as they could be
gregale app security shop --posture

# The agreement about personal data
gregale account dpa`,
    },
    proof: {
      ranOn: '2026-12-26',
      intro:
        'Some of the questions can be tested, so we did. We opened a shell in an app of ours and tried to reach what it should not reach. Then we tried old encryption from outside, changed a secret and looked for it in the record.',
      results: [
        { label: 'From the app to private networks (10.x and 192.168.x)', value: 'No answer' },
        { label: 'From the app to a mail server on port 25', value: 'Blocked' },
        { label: 'The user the app runs as', value: 'A normal user, not root' },
        { label: 'TLS 1.0 and 1.1 from outside', value: 'Refused' },
        { label: 'TLS 1.2 and 1.3 from outside', value: 'Accepted' },
        {
          label: 'The changed secret in the record',
          value: 'Its name, the app and the time, without the value',
        },
      ],
    },
    articleSlugs: [
      'block-insecure-deploys-security-policy',
      'password-protect-app-basic-auth-ip-allowlist',
      'limit-failed-login-attempts',
      'custom-domains-for-saas-customers',
    ],
    docSlugs: [
      { slug: 'security', label: 'How apps are kept apart' },
      { slug: 'egress-denylist', label: 'What an app cannot reach' },
      { slug: 'compliance', label: 'Compliance documents' },
      { slug: 'dpa', label: 'Data processing agreement' },
      { slug: 'subprocessors', label: 'Companies that process data' },
      { slug: 'audit-log', label: 'Record of changes' },
      { slug: 'account-member-roles', label: 'Roles' },
      { slug: 'account-sign-in-security', label: 'Two-factor sign-in' },
      { slug: 'responsible-disclosure', label: 'Reporting a problem' },
    ],
    faq: [
      {
        question: 'Do you have SOC 2 or ISO 27001?',
        answer:
          'No, not today. SOC 2 is in progress and we do not promise a date. If the customer cannot sign without the report, you need a host that has it now. If they accept answers with proof, this page is for you.',
      },
      {
        question: 'Where is the data stored?',
        answer:
          'Apps run on our servers in Beauharnois, Canada. Managed databases are in the United States, in Virginia or Ohio. You cannot choose another country today, so check this first when the contract names one.',
      },
      {
        question: 'Can your staff read our data?',
        answer:
          'Support has no standing access to your apps. An owner or admin can allow it for a limited time, seven days at most, and can end it at any moment. It does not include your secrets.',
      },
      {
        question: 'What about backups?',
        answer:
          'A managed database can go back to any moment inside its restore window, seven days for the database in our test. Do one restore before you answer this question, because “we tried it on Tuesday” is the best answer there is.',
      },
      {
        question: 'Can we delete everything if the contract ends?',
        answer:
          'Yes. You can export the account and then delete it. The deletion runs after 30 days, and until then you can still change your mind.',
      },
    ],
  },
  {
    slug: 'chat-bots',
    kicker: 'For bots in chat apps',
    title: 'Run a Slack, Discord, Telegram or WhatsApp bot that answers in time',
    summary:
      'Slack and Discord give a bot three seconds to answer. Yours can sleep all day and still make it, check that a message is real, and do the slow part after.',
    problemStatement:
      'The bot books meeting rooms. It gets forty messages a day and has run day and night for a year to catch them. When you moved it to a place where it can sleep, it woke too slowly, and Slack showed “the app did not respond” to the whole team.',
    publishedOn: '2026-12-26',
    updatedOn: '2026-12-26',
    painPoints: [
      {
        before:
          'Slack and Discord wait three seconds. A server that has to start first needs longer.',
        withGregale:
          'The bot is not started again. It continues from where it was, and in our test the whole answer took about 0.7 seconds.',
      },
      {
        before: 'The address of the bot is public, so anybody can send it a message.',
        withGregale:
          'Each platform signs its messages. The bot checks that with a few lines of code and a secret that is stored outside the code.',
      },
      {
        before: 'The answer comes from an AI model and needs ten seconds.',
        withGregale:
          'Say “one moment” at once and hand the question to the background. When the answer is ready, the same app sends it to the chat.',
      },
      {
        before: 'A customer writes on WhatsApp during a release, and the message is lost.',
        withGregale:
          'The old version answers until the new one is ready. WhatsApp also sends a message again when it gets no answer.',
      },
    ],
    example: {
      heading: 'One app, four chats',
      intro:
        'All four send a normal web request to an address you choose, so one small app can serve them all. This is the check for Slack. The other three are in the guides below.',
      language: 'javascript',
      code: `import crypto from 'node:crypto';

// Slack signs the time and the message. Old or changed ones are refused
export function fromSlack(headers, body) {
  const time = headers['x-slack-request-timestamp'];
  if (Math.abs(Date.now() / 1000 - time) > 300) return false;
  const mine = 'v0=' + crypto
    .createHmac('sha256', process.env.SLACK_SIGNING_SECRET)
    .update('v0:' + time + ':' + body)
    .digest('hex');
  const theirs = headers['x-slack-signature'] ?? '';
  return mine.length === theirs.length &&
    crypto.timingSafeEqual(Buffer.from(mine), Buffer.from(theirs));
}

// gregale deploy --name room-bot --secrets-file bot.env`,
    },
    proof: {
      ranOn: '2026-12-26',
      intro:
        'We built one bot for all four and put it fully to sleep before every message, twelve times. Then we sent messages with a wrong signature. We measured the whole way from a laptop in Turkey to the servers in Canada and back.',
      results: [
        { label: 'Slack command to a sleeping bot', value: '0.68 to 0.85 seconds' },
        { label: 'Discord command to a sleeping bot', value: '0.66 to 0.70 seconds' },
        { label: 'Telegram message to a sleeping bot', value: '0.67 to 0.69 seconds' },
        { label: 'WhatsApp message to a sleeping bot', value: '0.67 to 0.70 seconds' },
        { label: 'The same when the bot is awake', value: '0.51 to 0.53 seconds' },
        { label: 'Messages with a wrong signature', value: 'Refused, 4 of 4' },
      ],
      note: 'We made and signed the messages ourselves with test keys, in the format each platform documents. They did not come from Slack, Discord, Telegram or WhatsApp.',
    },
    articleSlugs: [
      'slack-bolt-http-mode-scale-to-zero',
      'discord-bot-interactions-endpoint-serverless',
      'telegram-bot-webhook-scale-to-zero',
      'host-whatsapp-bot-cloud-api-webhook',
      'return-response-and-finish-work-in-background',
    ],
    docSlugs: [
      { slug: 'webhook-receiver-verification', label: 'Check a signature' },
      { slug: 'inbound-webhooks', label: 'Receive and repeat messages' },
      { slug: 'async-invocations', label: 'Do the slow part after' },
      { slug: 'secrets-set', label: 'Store the bot’s keys' },
      { slug: 'crons', label: 'Post something every morning' },
    ],
    faq: [
      {
        question: 'Does this work for every Discord bot?',
        answer:
          'For bots with slash commands and buttons, yes. A bot that reads every message in a channel, or that plays music, needs a connection that stays open all the time. It can run here too, with a setting that keeps one copy awake, and then it uses hours all day.',
      },
      {
        question: 'What about Slack’s socket mode?',
        answer:
          'Use the HTTP mode of Slack’s Bolt library, where Slack calls your address. In socket mode the bot holds a connection open, and then it has to stay awake.',
      },
      {
        question: 'Can a message arrive twice?',
        answer:
          'Yes. Telegram and WhatsApp send a message again when your answer was slow or lost, and Slack does the same with events. Every message has an ID. Save it, and ignore one you have already seen.',
      },
      {
        question: 'Do I need a domain?',
        answer:
          'No. Every app gets a public HTTPS address, and all four platforms accept it. You can add your own domain later without changing the bot.',
      },
    ],
  },
];
