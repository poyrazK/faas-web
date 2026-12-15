import type { FaqEntry } from './faq.ts';

export interface Integration {
  path: '/integrations/claude-code' | '/integrations/chatgpt';
  client: string;
  title: string;
  description: string;
  status: string;
  intro: string;
  setupTitle: string;
  steps: { instruction: string; copy?: string }[];
  reference: { label: string; href: string };
  demo: {
    title: string;
    context: string;
    link: { label: string; href: string };
    stages: { name: string; prompt: string; check: string; result: string }[];
  };
  faq: FaqEntry[];
  publishedOn: string;
  updatedOn: string;
}

export const CLAUDE_CODE: Integration = {
  path: '/integrations/claude-code',
  client: 'Claude Code',
  title: 'Deploy APIs with Claude Code',
  description:
    'Install the Gregale plugin for Claude Code. Plan a FastAPI deploy, catch a failing readiness check and verify a staged release before it gets traffic.',
  status: 'Plugin available',
  intro:
    'The Gregale plugin adds two skills to Claude Code. Use /gregale:deploy to review and ship a project from your workspace, then /gregale:diagnose to investigate a failing request.',
  setupTitle: 'Install in Claude Code',
  steps: [
    {
      instruction: 'Open Claude Code in your project and add Gregale’s marketplace.',
      copy: '/plugin marketplace add gregale-dev/gregale-claude-code-plugin',
    },
    {
      instruction:
        'Install the plugin. If the skills don’t appear, run /reload-plugins or restart Claude Code.',
      copy: '/plugin install gregale@gregale-dev',
    },
    {
      instruction:
        'Open /mcp, select the Gregale server and sign in through your browser. Review the apps and permissions before connecting.',
    },
  ],
  reference: {
    label: 'View the plugin on GitHub',
    href: 'https://github.com/gregale-dev/gregale-claude-code-plugin',
  },
  demo: {
    title: 'Catch a broken release before users do',
    context:
      'Open the FastAPI starter in Claude Code and use a disposable test app. The prompts follow our hosted test, which we ran with the Gregale CLI.',
    link: {
      label: 'Get the FastAPI starter and test commands',
      href: '/articles/deployment-health-checks',
    },
    stages: [
      {
        name: 'Plan the first release',
        prompt:
          '/gregale:deploy Review this starter with release.txt set to v1. Show the files, target account and new test app name. Wait for approval before uploading or deploying. After deployment, check GET /version.',
        check: 'GET /version → v1',
        result:
          'The first release served traffic immediately. Its version response identified the working release.',
      },
      {
        name: 'Investigate the failure',
        prompt:
          'Set release.txt to broken. Show me a plan to stage this change at 0% traffic on the same test app. Wait for approval. If startup fails, show the readiness error and check the serving version.',
        check: 'GET /readyz → 503',
        result:
          'The build succeeded, but the candidate failed readiness. Gregale recorded app_startup_timeout and v1 kept all traffic.',
      },
      {
        name: 'Verify the fix',
        prompt:
          '/gregale:deploy Set release.txt to v2 and ask before staging at 0%. Verify /version on the exact candidate and the stable URL. Leave traffic unchanged.',
        check: 'Candidate → v2  ·  Stable → v1',
        result:
          'The fixed candidate returned v2 while the stable URL still returned v1. That gave us a chance to review the change before promotion.',
      },
    ],
  },
  faq: [
    {
      question: 'Do I need the Gregale CLI to use the plugin?',
      answer:
        'The plugin from gregale-dev connects directly to Gregale’s hosted MCP server with OAuth. The separate CLI walkthrough uses the Gregale CLI to reproduce the same release checks.',
    },
    {
      question: 'How do I investigate a slow request in Claude Code?',
      answer:
        'Ask /gregale:diagnose to inspect the app, release and time window. For request timelines, select Diagnose and recover and grant diagnostic access to that app. Tool availability also depends on your plan.',
    },
    {
      question: 'What does Claude Code send to Gregale?',
      answer:
        'Tool calls can include the project files you approve for upload, app names and request filters. Review the file list first. Keep secrets and local configuration out of the upload and enter sensitive values privately in Gregale.',
    },
  ],
  publishedOn: '2026-12-15',
  updatedOn: '2026-12-15',
};

export const CHATGPT: Integration = {
  path: '/integrations/chatgpt',
  client: 'ChatGPT',
  title: 'Deploy from ChatGPT',
  description:
    'Connect ChatGPT to Gregale with custom MCP and OAuth. See a FastAPI deployment and rollback on the Free plan, with prompts and verified HTTP responses.',
  status: 'Directory listing in review',
  intro:
    'ChatGPT can deploy a small API and roll it back through Gregale’s hosted MCP server. While the directory listing is under review, you can connect directly if your workspace allows custom MCP servers.',
  setupTitle: 'Connect a custom MCP server',
  steps: [
    {
      instruction:
        'On the web, open Plugins in ChatGPT. Choose the plus button, then Add custom MCP server.',
    },
    {
      instruction: 'Name it Gregale and paste this server URL under Connection.',
      copy: 'https://api.gregale.dev/mcp',
    },
    {
      instruction:
        'Select OAuth, review the warning and choose Create as a plugin. Connect, sign in to Gregale and limit access to your test app.',
    },
  ],
  reference: {
    label: 'Read OpenAI’s setup guide',
    href: 'https://developers.openai.com/api/docs/guides/custom-mcp-server',
  },
  demo: {
    title: 'Roll back a failing FastAPI release',
    context:
      'We tested a private ChatGPT connection to Gregale’s MCP server on the Free plan on 15 December 2026. These example prompts follow that run. The HTTP responses came from direct checks of the sample app.',
    link: { label: 'Learn how to verify a deployment', href: '/docs/agent-verify-deploy' },
    stages: [
      {
        name: 'Deploy a baseline',
        prompt:
          'Prepare a tiny FastAPI app that returns hello and version 1 at GET /. Show me the source, test app and traffic change. Wait for approval before deploying, then verify the response.',
        check: 'GET / → 200  ·  version 1',
        result:
          'The sample app served version 1. We saved its deployment ID as the rollback target.',
      },
      {
        name: 'Reproduce the error',
        prompt:
          'For this test app only, plan version 2 with a deliberate HTTP 500 at /demo-error. Ask before staging and again before promotion. After promotion, compare /, /demo-error and /healthz.',
        check: 'GET /demo-error → 500',
        result:
          'The root returned version 2 and the edge health check returned 200. The failing application route still returned 500.',
      },
      {
        name: 'Restore version 1',
        prompt:
          'Show me the exact previous deployment and the traffic change for a rollback. Wait for my confirmation. After rollback, verify the version at / and check /demo-error again.',
        check: 'GET / → 200  ·  version 1',
        result:
          'Version 1 served traffic again. The test-only /demo-error route returned 404, confirming it was gone.',
      },
    ],
  },
  faq: [
    {
      question: 'Can I install Gregale from the ChatGPT directory?',
      answer:
        'The Gregale listing is under review. The custom connection exposes Gregale’s MCP tools. It does not include the submitted plugin’s bundled skills.',
    },
    {
      question: 'What if Add custom MCP server is missing?',
      answer:
        'Check that you are using ChatGPT on the web and ask your workspace administrator whether custom MCP servers are allowed.',
    },
    {
      question: 'Can ChatGPT diagnose every error on the Free plan?',
      answer:
        'In our test, request telemetry was unavailable on Free, error groups needed additional consent and the connection could not read deployment logs. We verified the symptom and the recovery from HTTP responses alone.',
    },
    {
      question: 'Does rolling back the app undo database changes?',
      answer:
        'A release rollback restores the selected application version. Plan separately for schema changes and data written by the newer version.',
    },
  ],
  publishedOn: '2026-12-15',
  updatedOn: '2026-12-15',
};

export const INTEGRATIONS = [CLAUDE_CODE, CHATGPT];

export const ACCESS_GUIDE = [
  {
    title: 'Inspect only',
    body: 'Start here to review a release without allowing changes. Select only the apps you need. Keep credentials out of chat.',
  },
  {
    title: 'Deploy and manage apps',
    body: 'Use this for the demos. It can authorize deployments, traffic changes and rollbacks without another approval. Clear optional permissions for secrets, configuration, storage and databases.',
  },
];
export const DEMO_NOTICE =
  'Use sample data only. A first deployment can serve traffic immediately and consume compute. Use an organization approval policy for mandatory review. Remove the test app when you finish.';
