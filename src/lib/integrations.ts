import { CLAUDE_PLUGIN_INSTALL } from './claude-plugin.ts';
import type { FaqEntry } from './faq.ts';

export interface Integration {
  path:
    | '/integrations/claude-code'
    | '/integrations/chatgpt'
    | '/integrations/codex'
    | '/integrations/cursor'
    | '/integrations/vscode';
  client: string;
  title: string;
  description: string;
  status: string;
  intro: string;
  setupTitle: string;
  install?: { label: string; href: string };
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

export const MCP_ENDPOINT = 'https://api.gregale.dev/mcp';

export const CLAUDE_CODE: Integration = {
  path: '/integrations/claude-code',
  client: 'Claude Code',
  title: 'Deploy APIs with Claude Code',
  description:
    'Install the Gregale plugin for Claude Code. Plan a FastAPI deploy, catch a failing readiness check and verify a staged release before it gets traffic.',
  status: 'Listed in the Claude directory',
  intro:
    'Check which release is serving traffic with /gregale:diagnose. When you are ready to ship, use /gregale:deploy to review the files, target and traffic change before deployment.',
  setupTitle: 'Install in Claude Code',
  install: {
    label: 'Open in Claude',
    href: 'https://claude.ai/plugins/id/aabb57ff-2d04-464a-8bb4-dc628bb4d365%40anthropic-plugin-directory?via=directory',
  },
  steps: [
    {
      instruction:
        'Select Add in the Claude directory, or run this command in Claude Code 2.1.275 or later. Choose one method.',
      copy: CLAUDE_PLUGIN_INSTALL,
    },
    {
      instruction:
        'Open /mcp, select Gregale and sign in through your browser. Choose Inspect only for an app you can access.',
    },
    {
      instruction:
        'Replace my-api with your app name. Look for the release receiving traffic and its health.',
      copy: '/gregale:diagnose Which release is serving my-api? Check its health without changing anything.',
    },
    {
      instruction:
        'No app yet? Open a project and try a local review. Choose Deploy and manage apps only when you want to make changes.',
      copy: "/gregale:deploy Review this project's start command and port locally. Do not upload files or deploy.",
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
      question: 'How do I switch from the older CLI-based plugin?',
      answer:
        'Open the Installed tab in /plugin and disable the older copy before enabling the hosted plugin. Run /reload-plugins or restart Claude Code. Keep the Gregale CLI for any separate shell workflows.',
    },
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
  updatedOn: '2026-12-16',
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
      copy: MCP_ENDPOINT,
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

export const CODEX: Integration = {
  path: '/integrations/codex',
  client: 'Codex',
  title: 'Deploy APIs with Codex',
  description:
    'Connect OpenAI Codex to Gregale over MCP with OAuth. Stage an API at 0% traffic, verify its response and check which revision serves the stable URL.',
  status: 'Hosted MCP',
  intro:
    'Connect Codex CLI to Gregale’s hosted MCP server to deploy from a local project. Ask Codex to check the new revision and the URL your users visit before you switch traffic.',
  setupTitle: 'Connect Codex CLI',
  steps: [
    {
      instruction: 'Run this in your terminal to register Gregale as an HTTP server.',
      copy: `codex mcp add gregale --url ${MCP_ENDPOINT}`,
    },
    {
      instruction:
        'Sign in through the browser and review access. If the first command already completed sign-in, skip this step.',
      copy: 'codex mcp login gregale',
    },
    {
      instruction:
        'Open Codex in your project and check that Gregale appears in the active servers. Ask which apps it can see before making changes.',
      copy: '/mcp',
    },
  ],
  reference: {
    label: 'OpenAI’s MCP setup guide',
    href: 'https://developers.openai.com/codex/mcp/',
  },
  demo: {
    title: 'Check a release before switching traffic',
    context:
      'Open the two-version starter in Codex. These prompts follow a Gregale CLI test on a private Scale app. We used authenticated requests for both the candidate and the stable URL.',
    link: {
      label: 'Download the starter and see the CLI results',
      href: '/articles/verify-production-deployment',
    },
    stages: [
      {
        name: 'Record the baseline',
        prompt:
          'Set release.txt to A. Show the files, account and unused test app name. Ask before uploading or deploying. Save the deployment ID and check /version on the stable URL.',
        check: 'Stable → A',
        result:
          'The first release served A. We kept the deployment ID so the next step could check which revision still held traffic.',
      },
      {
        name: 'Probe the candidate',
        prompt:
          'Change release.txt to B and ask before staging at 0% traffic. Verify /version on the exact candidate, then on the stable URL. Show the traffic split and stop.',
        check: 'Candidate → 200 B  ·  Stable → A',
        result:
          'B answered the direct probe while A still had 100% of traffic. A successful candidate check alone could not tell us what users saw.',
      },
      {
        name: 'Verify the switch',
        prompt:
          'Show the two deployment IDs. Ask before promoting B and require A to still have all traffic. Stop if that guard is unavailable. Recheck the stable URL and traffic split.',
        check: 'Stable → B  ·  B at 100%',
        result:
          'The traffic table and the response from the same stable URL both confirmed the switch to B.',
      },
    ],
  },
  faq: [
    {
      question: 'Do I need the Gregale CLI to connect Codex?',
      answer:
        'Codex CLI can register the hosted server directly. The Gregale CLI is only needed if you want to repeat the linked shell commands yourself.',
    },
    {
      question: 'Why does Codex list Gregale but show no active tools?',
      answer:
        'Run codex mcp list to check the configuration. Complete codex mcp login gregale, open a new session and check /mcp. Check your workspace policy and the permissions you granted if a tool is still missing.',
    },
    {
      question: 'Does a successful probe prove the API is public?',
      answer:
        'An owner-authorized probe can reach a private app. Test the stable URL with the same access a real client uses to check visibility and routing.',
    },
  ],
  publishedOn: '2026-12-15',
  updatedOn: '2026-12-15',
};

export const CURSOR: Integration = {
  path: '/integrations/cursor',
  client: 'Cursor',
  title: 'Deploy APIs from Cursor',
  description:
    'Add Gregale to Cursor over MCP with OAuth. Review a Git commit, stage it without moving your branch and verify the version before promotion.',
  status: 'Hosted MCP',
  intro:
    'Add Gregale’s hosted MCP server to Cursor to review deployments alongside your Git changes. You can check an older commit on a test app while keeping your main branch in place.',
  setupTitle: 'Connect Cursor',
  install: {
    label: 'Add to Cursor',
    href: `https://cursor.com/install-mcp?name=gregale&config=${encodeURIComponent(btoa(JSON.stringify({ url: MCP_ENDPOINT })))}`,
  },
  steps: [
    {
      instruction:
        'Use the button to open Cursor and check the server address before installing. To set it up manually, add an HTTP server named gregale with this URL.',
      copy: MCP_ENDPOINT,
    },
    {
      instruction:
        'Enable Gregale in Cursor’s MCP settings. Follow the browser sign-in and choose the account, apps and permissions.',
    },
    {
      instruction:
        'Open Agent in the project and ask it to list the Gregale apps it can see. Check the target before sharing any source.',
    },
  ],
  reference: { label: 'Use the Gregale CLI in Cursor', href: '/docs/cursor' },
  demo: {
    title: 'Test an older commit without moving main',
    context:
      'Open the downloadable Git example in Cursor. The results come from a disposable internal app deployed with the Gregale CLI. The example uses the terminal for Git and committed-source uploads. Review its separate CLI credentials before running any commands.',
    link: {
      label: 'Get the two-commit example and CLI commands',
      href: '/articles/deploy-specific-git-commit',
    },
    stages: [
      {
        name: 'Identify both commits',
        prompt:
          'In the example repo, show the full IDs of main and its parent. Review the files and the new test app with me. Ask before creating the app or deploying the committed main version.',
        check: 'GET /version → main',
        result:
          'The current commit returned the main marker. The test recorded its deployment ID as the baseline.',
      },
      {
        name: 'Stage the parent',
        prompt:
          'In the example repo only, plan a detached checkout of the parent. Ask before changing the checkout or uploading. Stage committed files at 0% traffic and check that main still points to the original commit.',
        check: 'Candidate → older  ·  Traffic → 0%',
        result:
          'The candidate matched the older commit. The branch stayed in place and the baseline kept all traffic.',
      },
      {
        name: 'Review before promotion',
        prompt:
          'Compare the version response and commit ID with the parent we selected. Show the traffic change. Wait for approval before promoting, and stop if the baseline changed.',
        check: 'Older revision → 100%',
        result:
          'Guarded promotion moved the test app to the older revision. The Git branch still pointed to the newer commit.',
      },
    ],
  },
  faq: [
    {
      question: 'Can I add Gregale if the Cursor install link does not open?',
      answer:
        'With the Gregale CLI installed, run gregale mcp connect --client cursor in your terminal and review the proposed configuration. Complete sign-in from Cursor.',
    },
    {
      question: 'Does Cursor deploy my unsaved changes?',
      answer:
        'The example uses gregale deploy --source=head, which uploads the checked-out commit. Save and commit any changes you want in that version. Review the actual upload list if using another deployment method.',
    },
    {
      question: 'Does MCP consent restrict terminal commands too?',
      answer:
        'MCP permissions apply to the connection. Commands in the terminal can use a separate CLI login. Use a scoped test identity for both and keep credentials out of chat.',
    },
  ],
  publishedOn: '2026-12-15',
  updatedOn: '2026-12-15',
};

export const VSCODE: Integration = {
  path: '/integrations/vscode',
  client: 'VS Code',
  title: 'Diagnose API errors in VS Code',
  description:
    'Connect Gregale to GitHub Copilot in VS Code over MCP. Trace an HTTP 500 to the deployment that served it using a request ID and archived logs.',
  status: 'Hosted MCP',
  intro:
    'Connect GitHub Copilot in VS Code to Gregale over MCP. Use a request ID to find the revision that served an error, then compare its logs with the code in your editor.',
  setupTitle: 'Connect VS Code',
  install: {
    label: 'Add to VS Code',
    href: `https://vscode.dev/redirect/mcp/install?name=gregale&config=${encodeURIComponent(JSON.stringify({ type: 'http', url: MCP_ENDPOINT }))}`,
  },
  steps: [
    {
      instruction:
        'Use the button or open the Command Palette, run MCP: Add Server, choose HTTP and paste the URL below.',
      copy: MCP_ENDPOINT,
    },
    {
      instruction:
        'Name the server gregale. Choose your user profile or workspace, review the endpoint before trusting it and sign in to Gregale when prompted.',
    },
    {
      instruction:
        'Open Copilot Chat, select the Gregale tools for your agent and ask which test apps it can inspect. Check diagnostic access before requesting logs.',
    },
  ],
  reference: {
    label: 'Microsoft’s MCP setup guide',
    href: 'https://code.visualstudio.com/docs/agent-customization/mcp-servers',
  },
  demo: {
    title: 'Trace a 500 after a newer deploy',
    context:
      'Open the Python starter in VS Code. For a live check, use Inspect only on a test app with log access. To reproduce our CLI results, run the linked drill in an isolated Hobby or higher workspace. It deletes its app on exit, so keep the synthetic output for Copilot Chat.',
    link: {
      label: 'Get the Python starter and log lookup commands',
      href: '/articles/find-which-deployment-caused-a-500',
    },
    stages: [
      {
        name: 'Capture the failed request',
        prompt:
          'Read run-demo.sh and the sample output. Which response header identifies the failed GET /demo/report request? Find its status and request ID without replaying it or sharing credentials.',
        check: 'GET /demo/report → 500',
        result:
          'The starter saved X-Faas-Request-Id from the failing v1 response. That ID let us look up the request after a new deploy.',
      },
      {
        name: 'Find the serving revision',
        prompt:
          'For the drill, match the saved request ID to the HTTP event in the terminal output. For a live test app, use Gregale to look up that ID with read-only access. Which revision served the error? Stop if the event is missing.',
        check: 'Failed request → v1  ·  Current → v2',
        result:
          'The stable URL had switched to v2, but the request event named v1 and the instance that handled the 500.',
      },
      {
        name: 'Match the application log',
        prompt:
          'Read the archive check in run-demo.sh. Which IDs and error marker must match? Find the marker in the Python handler and check whether the script reported a match. Do not change or redeploy anything.',
        check: 'v1 → synthetic_report_failure',
        result:
          'The archived log line tied the failure to the v1 handler. Looking only at the running instance would have missed it.',
      },
    ],
  },
  faq: [
    {
      question: 'Do I need a Gregale extension for VS Code?',
      answer:
        'VS Code can connect directly to the HTTP server with its built-in MCP support. Your organization must allow MCP tools in chat.',
    },
    {
      question: 'Can I use this walkthrough on the Free plan?',
      answer:
        'You can review the published example without log access. The live drill needs HTTP request events on Hobby or higher. For live diagnosis, check that Gregale granted diagnostic access to the selected app.',
    },
    {
      question: 'Why is the archived log missing?',
      answer:
        'HTTP events can take about a minute to appear. Allow about five minutes after an instance stops for its logs to reach the archive. Check the UTC day, instance, retention and permissions before drawing conclusions.',
    },
  ],
  publishedOn: '2026-12-15',
  updatedOn: '2026-12-15',
};

export const INTEGRATIONS = [CLAUDE_CODE, CHATGPT, CODEX, CURSOR, VSCODE];

export const ACCESS_GUIDE = [
  {
    title: 'Inspect only',
    body: 'Start here to review a release without allowing changes. Select only the apps you need. Keep credentials out of chat.',
  },
  {
    title: 'Deploy and manage apps',
    body: 'This can authorize deployments, traffic changes and rollbacks without another approval. Clear optional permissions for secrets, configuration, storage and databases.',
  },
];
export const DEMO_NOTICE =
  'Use sample data only. A first deployment can serve traffic immediately and consume compute. Use an organization approval policy for mandatory review. Remove the test app when you finish.';
