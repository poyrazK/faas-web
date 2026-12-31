export const DEPLOYMENT_GUIDES_ANCHOR = 'deployment-guides';

type DeploymentGuide = {
  title: string;
  article: string;
  // The part of the article, when several guides share one.
  section?: string;
  repository: string;
  // Points at a file on this site instead of the repository.
  download?: string;
  deploy: string;
  keep: string;
  verified: string;
};

export const DEPLOYMENT_GUIDE_GROUPS: { title: string; guides: DeploymentGuide[] }[] = [
  {
    title: 'Migrate one endpoint',
    guides: [
      {
        title: 'Proxy one Cloudflare Worker route to FastAPI',
        article: 'cloudflare-worker-proxy-fastapi',
        repository: 'cloudflare-worker-fastapi',
        deploy: 'A FastAPI PDF endpoint protected by a Worker-to-origin token.',
        keep: 'Your Cloudflare Worker, public URL and other routes.',
        verified:
          'Local Workers runtime and FastAPI tests verified the exact PDF and unauthorized rejection. Hosted pairing was not tested.',
      },
      {
        title: 'Migrate a public Val Town MCP server',
        article: 'migrate-val-town-http-to-gregale',
        section: 'moving-an-mcp-server',
        repository: 'val-town-mcp-migration',
        deploy: 'A public MCP server over Streamable HTTP.',
        keep: 'The existing tool contract and client workflow. Update each caller’s URL after checking it.',
        verified:
          'Both client versions matched locally and on a Gregale candidate. Promotion was blocked; hosted Val Town and redirects were not tested.',
      },
      {
        title: 'Move a stateless Val Town HTTP endpoint',
        article: 'migrate-val-town-http-to-gregale',
        repository: 'val-town-hono-migration',
        deploy: 'The Bun and Hono API, with the same HTTP paths.',
        keep: 'Your calling app. Update its URL after checking both endpoints.',
        verified:
          'Matching local Deno and Bun responses; 200 and 404 on Gregale. Hosted Val Town was not tested.',
      },
    ],
  },
  {
    title: 'Keep your frontend or database',
    guides: [
      {
        title: 'Deploy FastAPI without moving your Vercel frontend',
        article: 'connect-vercel-preview-to-backend-pr',
        section: 'production-one-fixed-address',
        repository: 'nextjs-vercel-fastapi-gregale',
        deploy: 'A FastAPI service with CORS set to your frontend’s exact origin.',
        keep: 'Your Next.js project and domain on Vercel.',
        verified:
          'Local browser CORS checks and a live Gregale API response. A hosted Vercel-to-Gregale run was not tested.',
      },
      {
        title: 'Run FastAPI alongside Supabase',
        article: 'host-python-fastapi-with-supabase',
        repository: 'fastapi-supabase-auth',
        deploy: 'A FastAPI route that verifies the Supabase user session.',
        keep: 'Your Supabase Auth and Postgres data.',
        verified:
          'Local tests with a mocked Supabase API and a live unauthenticated rejection on Gregale. Hosted Supabase was not tested.',
      },
      {
        title: 'Add a Python PDF backend to a Lovable app',
        article: 'host-python-fastapi-with-supabase',
        section: 'call-it-from-a-lovable-app',
        repository: 'lovable-fastapi-pdf',
        deploy: 'A FastAPI service that produces a signed-in user’s PDF.',
        keep: 'Lovable for the frontend and Supabase for login and data.',
        verified:
          'Local PDF and CORS checks plus local Postgres row-policy tests. Hosted providers were not tested together.',
      },
    ],
  },
  {
    title: 'Connect an automation or preview',
    guides: [
      {
        title: 'Use Python packages in n8n Cloud',
        article: 'n8n-cloud-python-libraries-fastapi',
        repository: 'n8n-python-pdf-fastapi',
        deploy: 'An authenticated FastAPI service that processes a binary PDF.',
        keep: 'Your workflow in n8n Cloud. Call the API with an HTTP Request node.',
        verified:
          'Exact reversed page order locally and on Gregale. Import and execution in hosted n8n Cloud were not tested.',
      },
      {
        title: 'Give a FastAPI PR preview its own Supabase branch',
        article: 'host-python-fastapi-with-supabase',
        section: 'give-each-pull-request-its-own-supabase-branch',
        repository: 'supabase-pr-preview-fastapi',
        deploy: 'A FastAPI preview that checks the database branch before it writes.',
        keep: 'Supabase Auth and Postgres, with a separate branch for each PR.',
        verified:
          'Local FastAPI and SQL tests confirmed branch isolation and rejected wrong-target writes; hosted pairing was not tested.',
      },
      {
        title: 'Pair a Vercel preview with its backend PR',
        article: 'connect-vercel-preview-to-backend-pr',
        repository: 'vercel-backend-pr-preview',
        download: '/examples/vercel-backend-pr-preview.zip',
        deploy: 'A FastAPI preview that must run the same commit before a write.',
        keep: 'Your frontend preview on Vercel.',
        verified:
          'Real pull requests on December 31, 2026: a matching commit was accepted, and an old or missing backend was refused. The frontend ran locally with Vercel’s variables.',
      },
    ],
  },
];

export function deploymentGuideSource({
  repository,
  download,
}: Pick<DeploymentGuide, 'repository' | 'download'>) {
  return download ?? `https://github.com/gregale-dev/${repository}`;
}
