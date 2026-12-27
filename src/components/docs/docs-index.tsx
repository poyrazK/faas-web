import { Link } from '@tanstack/react-router';
import { useEffect } from 'react';
import { ArrowRight } from 'iconoir-react';
import { CopyButton } from '@/components/docs/copy-button';
import { DEPLOYMENT_GUIDES_ANCHOR } from '@/lib/deployment-guide-hub';
import { DOC_SECTIONS } from '@/lib/docs-manifest';
import { INSTALL_COMMAND, INSTALL_DOC_SLUG } from '@/lib/platform-claims';

const FIRST_COMMANDS = `${INSTALL_COMMAND}\ngregale login`;
const TASKS = [
  {
    slug: 'deploy-from-github',
    title: 'Deploy your repository',
    detail: 'Ship existing code, or deploy on every GitHub push.',
  },
  {
    slug: 'postgres',
    title: 'Add a Postgres database',
    detail: 'Create a database and connect your app to it.',
  },
  {
    slug: 'secrets',
    title: 'Store API keys and credentials',
    detail: 'Seal secrets and deliver them only to your app.',
  },
  {
    slug: 'custom-domains',
    title: 'Connect your domain',
    detail: 'Point DNS at your app and verify the address.',
  },
  {
    slug: 'logs',
    title: 'See your app’s logs',
    detail: 'Find the request or error behind a failure.',
  },
  {
    slug: 'releases',
    title: 'Roll back a bad release',
    detail: 'Return to the previous release without rebuilding.',
  },
  {
    slug: 'crons',
    title: 'Run code on a schedule',
    detail: 'Call a path on your app every minute, hour, or day.',
  },
  {
    slug: 'agents',
    title: 'Deploy from your coding agent',
    detail: 'Let Claude Code, Codex, or Cursor deploy and operate apps.',
  },
];

export function DocsIndex() {
  useEffect(() => {
    if (!window.location.hash) window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);
  return (
    <div className="docs-home">
      <header className="docs-home-heading">
        <p>Gregale documentation</p>
        <h1>From your code to a running API.</h1>
        <p>Start with one deployment. Find the guides you need as your backend grows.</p>
      </header>
      <section className="docs-start" aria-labelledby="docs-start-title">
        <div>
          <h2 id="docs-start-title">Your first deployment</h2>
          <p>
            Install the CLI, deploy a starter API, and verify the live URL. A complete path,
            including what to check when something fails.
          </p>
          <Link to="/docs/$slug" params={{ slug: 'getting-started' }} className="docs-primary-link">
            Start the guide <ArrowRight width={18} aria-hidden="true" />
          </Link>
        </div>
        <div className="docs-start-terminal">
          <div>
            <span>Start in your terminal</span>
            <CopyButton text={FIRST_COMMANDS} label="Copy commands" />
          </div>
          <pre>
            <code>
              <span aria-hidden="true">$ </span>
              {INSTALL_COMMAND}
              {'\n'}
              <span aria-hidden="true">$ </span>gregale login
            </code>
          </pre>
          <p>
            Then create a starter and deploy it.
            <br />
            The guide walks through each step. Prefer the curl installer, or need to pin a version?
            See{' '}
            <Link to="/docs/$slug" params={{ slug: INSTALL_DOC_SLUG }}>
              Install the CLI
            </Link>
            .
          </p>
        </div>
      </section>
      <section aria-labelledby="docs-tasks-title">
        <div className="docs-section-heading">
          <h2 id="docs-tasks-title">What are you working on?</h2>
        </div>
        <ul className="docs-tasks">
          <li>
            <Link
              to="/will-it-run"
              search={{ source: undefined, ref: undefined }}
              hash={DEPLOYMENT_GUIDES_ANCHOR}
            >
              <span>
                <strong>Find a deployment guide</strong>
                <span>See what to move, what to keep, and get a runnable example.</span>
              </span>
              <ArrowRight width={18} aria-hidden="true" />
            </Link>
          </li>
          {TASKS.map((task) => (
            <li key={task.slug}>
              <Link to="/docs/$slug" params={{ slug: task.slug }}>
                <span>
                  <strong>{task.title}</strong>
                  <span>{task.detail}</span>
                </span>
                <ArrowRight width={18} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="docs-browse-title">
        <div className="docs-section-heading">
          <h2 id="docs-browse-title">Explore the documentation</h2>
          <span>Guides & reference</span>
        </div>
        <div className="docs-directory">
          {DOC_SECTIONS.map((section) => (
            <section key={section.title}>
              <h3>{section.title}</h3>
              <p>{section.blurb}</p>
              <ul>
                {section.entries.map((entry) => (
                  <li key={entry.slug}>
                    <Link to="/docs/$slug" params={{ slug: entry.slug }}>
                      {entry.title}
                      <ArrowRight width={14} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </section>
      <section aria-labelledby="docs-popular-guides-title">
        <div className="docs-section-heading">
          <h2 id="docs-popular-guides-title">Popular migration &amp; troubleshooting guides</h2>
          <span>Answers &amp; quickstart</span>
        </div>
        <ul className="docs-tasks">
          <li>
            <Link to="/articles/$slug" params={{ slug: 'railway-json-config-as-code-deprecated' }}>
              <span>
                <strong>railway.json deprecation migration</strong>
                <span>Move from railway.json before the January 1, 2027 cutoff.</span>
              </span>
              <ArrowRight width={18} aria-hidden="true" />
            </Link>
          </li>
          <li>
            <Link to="/articles/$slug" params={{ slug: 'cloud-run-timeout-limit' }}>
              <span>
                <strong>Cloud Run timeout limits</strong>
                <span>60-minute max request timeout, WebSockets, and 7-day Jobs.</span>
              </span>
              <ArrowRight width={18} aria-hidden="true" />
            </Link>
          </li>
          <li>
            <Link to="/articles/$slug" params={{ slug: 'aws-lambda-timeout-limit' }}>
              <span>
                <strong>AWS Lambda timeout limits</strong>
                <span>30-minute Lambda limit, 29s API Gateway cap, and longer jobs.</span>
              </span>
              <ArrowRight width={18} aria-hidden="true" />
            </Link>
          </li>
          <li>
            <Link to="/articles/$slug" params={{ slug: 'rollback-code-and-database' }}>
              <span>
                <strong>Rollback code and database</strong>
                <span>Undo commands for 12 tools, and how to get deleted data back.</span>
              </span>
              <ArrowRight width={18} aria-hidden="true" />
            </Link>
          </li>
          <li>
            <Link to="/articles/$slug" params={{ slug: 'host-streamlit-app-without-sleeping' }}>
              <span>
                <strong>Host Streamlit without sleeping</strong>
                <span>Wake times compared across 5 platforms.</span>
              </span>
              <ArrowRight width={18} aria-hidden="true" />
            </Link>
          </li>
          <li>
            <Link
              to="/articles/$slug"
              params={{ slug: 'vite-failed-to-fetch-dynamically-imported-module-after-deploy' }}
            >
              <span>
                <strong>Fix Vite chunk fetch errors after deploy</strong>
                <span>Keep prior hashed bundles and handle vite:preloadError.</span>
              </span>
              <ArrowRight width={18} aria-hidden="true" />
            </Link>
          </li>
          <li>
            <Link to="/deploy" search={{ repo: undefined }}>
              <span>
                <strong>Deploy from GitHub URL</strong>
                <span>Launch any public GitHub repository with one click.</span>
              </span>
              <ArrowRight width={18} aria-hidden="true" />
            </Link>
          </li>
        </ul>
      </section>
      <aside className="docs-help">
        <div>
          <h2>Stuck on a deployment?</h2>
          <p>
            Start with{' '}
            <Link to="/docs/$slug" params={{ slug: 'troubleshooting' }} hash="a-deploy-failed">
              Troubleshooting
            </Link>
            . Still stuck? Email us the app name, deployment ID, and error message. Don’t send
            credentials.
          </p>
        </div>
        <a href="mailto:support@gregale.dev">
          Contact support <ArrowRight width={16} aria-hidden="true" />
        </a>
      </aside>
    </div>
  );
}
