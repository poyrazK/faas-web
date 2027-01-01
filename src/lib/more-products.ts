/**
 * Products on the features list whose own page is a guide or a hub, not
 * `/features/<slug>`. The list links straight to that page.
 *
 * Loaded by `scripts/prerender.mjs` with plain Node: no JSX, no `?raw`.
 */
export interface MoreProduct {
  title: string;
  category: string;
  plans: string;
  summary: string;
  /** Published guide under `/docs`. */
  doc?: string;
  /** Heading in the guide to open it at, when the product is one part of it. */
  section?: string;
  /** Hub page, for a product that has one. */
  path?: '/integrations' | '/templates';
}

export interface MoreProductSection {
  id: string;
  heading: string;
  products: readonly MoreProduct[];
}

const ALL_PLANS = 'Free, Hobby, Pro, Scale';
const PAID_PLANS = 'Hobby, Pro, Scale';

export const AGENT_PRODUCTS: MoreProductSection = {
  id: 'agents',
  heading: 'Coding agents and AI',
  products: [
    {
      title: 'Coding agents',
      category: 'AI',
      plans: ALL_PLANS,
      summary:
        'Connect Claude Code, ChatGPT, Codex, Cursor or VS Code. Your agent can deploy, read the logs and go back to an earlier release.',
      path: '/integrations',
    },
    {
      title: 'Agent approvals',
      category: 'AI',
      plans: ALL_PLANS,
      summary:
        'Choose what an agent may do alone. A production deploy, a delete or a billing change can wait until a person says yes.',
      doc: 'agent-approval-settings',
    },
    {
      title: 'Undo an agent’s changes',
      category: 'AI',
      plans: ALL_PLANS,
      summary:
        'See what one agent changed and take it back: settings, deploys, traffic and most things it created or deleted. You see the plan before anything moves.',
      doc: 'agent-undo',
      section: 'an-agent-undoing-its-own-changes',
    },
    {
      title: 'Agent budgets',
      category: 'AI',
      plans: PAID_PLANS,
      summary:
        'Each agent has a monthly budget for servers that run all day. A change that goes past it waits until a person approves it.',
      doc: 'agent-budget',
      section: 'cap-every-agent-in-an-organization',
    },
    {
      title: 'Sandboxes',
      category: 'AI',
      plans: ALL_PLANS,
      summary:
        'Give an agent or a test its own virtual machine to run commands, change files and open ports. It closes after 10 quiet minutes; from Hobby it can freeze instead, and frozen time is free.',
      doc: 'sandbox-beta',
    },
    {
      title: 'Versioned prompts',
      category: 'AI',
      plans: PAID_PLANS,
      summary:
        'Change an AI prompt without a deploy. Try the new version on 10% of the calls, and go back with one command.',
      doc: 'ai-gateway-managed-prompts',
    },
    {
      title: 'Model tests',
      category: 'AI',
      plans: PAID_PLANS,
      summary:
        'Send a share of your calls to a new AI model and compare errors, speed and cost. If the new one does worse, all calls go back to the old one.',
      doc: 'ai-gateway-model-canaries',
    },
  ],
};

export const EXTRA_PRODUCTS: MoreProductSection = {
  id: 'more',
  heading: 'More for your backend',
  products: [
    {
      title: 'Stored workflows',
      category: 'Background work',
      plans: PAID_PLANS,
      summary:
        'Build a process of several steps in the console and try it with sample data. Start it by hand, on a schedule or from an event.',
      doc: 'stored-workflows',
    },
    {
      title: 'Upload triggers',
      category: 'Data',
      plans: PAID_PLANS,
      summary:
        'Run your code when a file lands in a bucket: shrink an image, scan a PDF, import a CSV. The app sleeps until a file arrives.',
      doc: 'object-storage-upload-triggers',
    },
    {
      title: 'Database migrations',
      category: 'Data',
      plans: PAID_PLANS,
      summary:
        'Migrations run once for each deploy, before the new version gets visitors. When one fails, the old version keeps serving.',
      doc: 'postgres-migrations',
    },
    {
      title: 'Move a Postgres database',
      category: 'Data',
      plans: PAID_PLANS,
      summary:
        'Bring your PostgreSQL database from another host. Rehearse the move first, and compare the row counts before you switch.',
      doc: 'postgres-import',
    },
    {
      title: 'Webhooks from Gregale',
      category: 'Releases',
      plans: PAID_PLANS,
      summary:
        'Get a signed message at your own address when a release goes live, a deploy fails or background work ends.',
      doc: 'webhooks',
    },
    {
      title: 'Release links',
      category: 'Releases',
      plans: ALL_PLANS,
      summary:
        'Give one exact release its own address, so a tester or a partner keeps seeing the same version while you ship the next.',
      doc: 'rollouts-dark-deploy',
      section: 'give-it-a-stable-hostname',
    },
    {
      title: 'gRPC and streaming',
      category: 'Networking',
      plans: PAID_PLANS,
      summary:
        'Serve gRPC on your public address, with normal and streaming calls. Clients connect over TLS, and a call wakes a sleeping app.',
      doc: 'networking',
    },
    {
      title: 'Security headers and CORS',
      category: 'Networking',
      plans: ALL_PLANS,
      summary:
        'Set security headers on every response and choose which frontends may call your API, without a code change or a release.',
      doc: 'security-headers',
    },
    {
      title: 'Request checks',
      category: 'Networking',
      plans: ALL_PLANS,
      summary:
        'Describe what a request must look like with a JSON Schema. A wrong one gets a clear 422 answer, and your app does not wake for it.',
      doc: 'edge-request-validation',
    },
    {
      title: 'Service bindings',
      category: 'Networking',
      plans: ALL_PLANS,
      summary:
        'See every service, database and bucket an app is connected to, and test from inside the app that it can reach them.',
      doc: 'service-bindings',
    },
    {
      title: 'Heavy routes',
      category: 'Compute',
      plans: PAID_PLANS,
      summary:
        'Find the route that needs the most memory and move it to an app of its own, so the rest of your app can run smaller.',
      doc: 'route-splits',
    },
    {
      title: 'Allowed destinations',
      category: 'Networking',
      plans: PAID_PLANS,
      summary:
        'List the addresses an app may connect to. Every other connection is refused, even when somebody breaks into the app.',
      doc: 'networking',
    },
    {
      title: 'Sticky sessions',
      category: 'Networking',
      plans: 'All plans; needs two copies, so Hobby+',
      summary:
        'Send each visitor back to the copy that answered first, for a long upload or a session your app keeps in memory.',
      doc: 'session-affinity',
    },
    {
      title: 'Rust, Zig and C functions',
      category: 'Compute',
      plans: ALL_PLANS,
      summary:
        'Ship one compiled Linux program as a function. Gregale keeps only that file and runs it like any other function.',
      doc: 'runtime-binary',
    },
    {
      title: 'Console, CLI and API',
      category: 'Tools',
      plans: ALL_PLANS,
      summary:
        'Work in the browser, in the terminal or over HTTP. The API is described in a published OpenAPI file.',
      doc: 'cli',
    },
    {
      title: 'SDKs',
      category: 'Tools',
      plans: ALL_PLANS,
      summary:
        'Libraries for Node.js, Python and Go to write workflows, send realtime messages and read feature flags.',
      doc: 'sdks',
    },
    {
      title: 'Starter templates',
      category: 'Tools',
      plans: ALL_PLANS,
      summary:
        'Begin with a project that already runs: Next.js or FastAPI with Postgres, a WebSocket app, a webhook receiver and more.',
      path: '/templates',
    },
    {
      title: 'Deploy button',
      category: 'Tools',
      plans: ALL_PLANS,
      summary:
        'Put a button in the README of a public repository. Whoever clicks it can launch your project on their own account.',
      doc: 'deploy-button',
    },
  ],
};

export const MORE_PRODUCTS: readonly MoreProduct[] = [
  ...AGENT_PRODUCTS.products,
  ...EXTRA_PRODUCTS.products,
];

/** Where a product on this list lives on the site. */
export const moreProductHref = (product: MoreProduct): string =>
  product.path ?? `/docs/${product.doc}`;
