import { useEffect, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Github, NavArrowRight } from 'iconoir-react';
import { CLAUDE_PLUGIN_INSTALL } from '@/lib/claude-plugin';
import { overheadMb } from '@/lib/compute-estimates';
import { useAuth } from '@/lib/auth';
import { useActiveOrg, useWorkspaceBound } from '@/lib/workspace';
import { CLI_START_COMMAND, CURL_INSTALL_COMMAND } from '@/lib/cli-commands';
import { CopyIconButton } from '@/components/ui/copy-button';
import { Button } from '@/components/ui/button';
import { keys, useTemplates } from '@/lib/api/queries';
import { oneClickDeploy, starterLook } from '@/lib/starter-deploy';
import { track, type EventProps } from '@/lib/telemetry';
import { Panel } from './primitives';

/**
 * What the console says to an account with nothing in it: the two quickest ways
 * to a live app, side by side. `gregale start` deploys code the customer already
 * has; a starter deploys from the browser. GitHub, which needs a connection and
 * a repository first, follows. Below them: a coding agent, guides for a specific
 * thing to build, and what the Free plan allows.
 */

const CHECK_EVERY_MS = 10_000;
const STARTERS_SHOWN = 4;

function chose(choice: EventProps['first_run_chosen']['choice']) {
  track('first_run_chosen', { choice });
}

/** A deploy from the terminal should show up here without a reload. */
function useWatchForFirstApp() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      // Join a read already under way, so a slow one can finish.
      await queryClient.invalidateQueries(
        { queryKey: keys.apps, exact: true },
        { cancelRefetch: false }
      );
      if (queryClient.getQueryData<unknown[]>(keys.apps)?.length)
        void queryClient.invalidateQueries({ queryKey: keys.deployments });
    };
    const timer = setInterval(() => void check(), CHECK_EVERY_MS);
    return () => clearInterval(timer);
  }, [queryClient]);
}

export function FirstRun() {
  useWatchForFirstApp();
  return (
    <div className="flex flex-col gap-6">
      <Panel padded={false} title="Deploy your first app">
        <div className="mt-2 grid border-t border-border lg:grid-cols-2">
          {/* A phone has no terminal, so there the starters come first. */}
          <FromTerminal className="order-last border-t border-border lg:order-none lg:border-t-0 lg:border-r" />
          <FromStarter />
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-border px-5 py-4 sm:px-6">
          <p className="min-w-0 flex-1 basis-64 text-sm text-muted-foreground">
            Is your code on GitHub? Deploy a repository from the browser.
          </p>
          <Button asChild variant="outline">
            <Link
              to="/dashboard/apps/new"
              search={{ source: 'git' }}
              onClick={() => chose('github')}
            >
              <Github aria-hidden />
              Deploy from GitHub
            </Link>
          </Button>
        </div>
      </Panel>
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <WithAgent />
        <Guides />
        <FreePlan />
      </div>
    </div>
  );
}

function FromTerminal({ className }: { className?: string }) {
  return (
    <section aria-labelledby="first-run-cli" className={`min-w-0 px-5 py-6 sm:px-6 ${className}`}>
      <h3 id="first-run-cli" className="text-sm font-semibold">
        From your terminal
      </h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Best for code you already have. No repository needed.
      </p>
      <ol className="mt-5 flex flex-col gap-5">
        <Step
          n={1}
          title="Install the CLI"
          command={CURL_INSTALL_COMMAND}
          onCopy={() => chose('cli_install')}
        >
          macOS and Linux. On Windows, use WSL2.{' '}
          <a
            href="/docs/install"
            className="text-foreground underline underline-offset-2 hover:text-brand"
          >
            Install with npm instead
          </a>
        </Step>
        <Step
          n={2}
          title="Run this in your app’s folder"
          command={CLI_START_COMMAND}
          onCopy={() => chose('cli_start')}
        >
          It signs you in, finds your app and deploys it after you confirm. In an empty folder it
          offers starters.
        </Step>
      </ol>
      <p className="mt-5 text-xs text-muted-foreground">
        Your app shows up on this page once it’s created.
      </p>
    </section>
  );
}

function Step({
  n,
  title,
  command,
  onCopy,
  children,
}: {
  n: number;
  title: string;
  command: string;
  onCopy: () => void;
  children: ReactNode;
}) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden
        className="label-mono flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
      >
        {n}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{title}</p>
        <div className="mt-2 flex items-center gap-2 rounded-lg bg-muted py-1.5 pl-3 pr-1.5">
          <span aria-hidden className="select-none font-mono text-sm text-brand">
            $
          </span>
          <code className="min-w-0 flex-1 break-words font-mono text-[13px]">{command}</code>
          <CopyIconButton text={command} label={command} onCopy={onCopy} />
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{children}</p>
      </div>
    </li>
  );
}

function FromStarter() {
  const templates = useTemplates();
  // Only starters the console deploys itself: the rest need the CLI anyway.
  const starters = (templates.data ?? [])
    .filter((t) => oneClickDeploy(t.deploy))
    .slice(0, STARTERS_SHOWN);
  return (
    <section
      aria-labelledby="first-run-starter"
      className="flex min-w-0 flex-col px-5 py-6 sm:px-6"
    >
      <h3 id="first-run-starter" className="text-sm font-semibold">
        From a template
      </h3>
      <p className="mt-1 text-sm text-muted-foreground">
        {starters.length || templates.isPending
          ? 'No code yet? Deploy one from your browser and change it later.'
          : 'No code yet? Begin with a small working app.'}
      </p>
      {templates.isPending ? (
        <div role="status" aria-label="Loading templates" className="mt-5 flex flex-col gap-2">
          {Array.from({ length: STARTERS_SHOWN }, (_, i) => (
            <div key={i} aria-hidden className="h-13 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : (
        starters.length > 0 && (
          <ul className="mt-5 flex flex-col gap-2">
            {starters.map((t) => {
              const { runtime, mark } = starterLook(t.name);
              return (
                <li key={t.name}>
                  <Link
                    to="/dashboard/apps/new"
                    search={{ source: 'template', template: t.name, step: 'review' }}
                    onClick={() => chose('starter')}
                    className="group flex items-center gap-3 rounded-lg border border-border px-3 py-2 transition-colors hover:border-border-secondary hover:bg-accent/40 focus-visible:outline-2 focus-visible:outline-brand"
                  >
                    <span
                      aria-hidden
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted font-mono text-[11px] font-semibold text-muted-foreground group-hover:text-brand"
                    >
                      {mark}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-sm font-medium">
                        {[runtime, t.deploy?.type === 'function' ? 'function' : 'app']
                          .filter(Boolean)
                          .join(' ')}
                      </span>
                      <span className="truncate font-mono text-xs text-muted-foreground">
                        {t.name}
                      </span>
                    </span>
                    <NavArrowRight aria-hidden className="h-4 w-4 text-muted-foreground" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )
      )}
      <Button asChild variant="ghost" size="sm" className="mt-3 -ml-3 self-start">
        <Link
          to="/dashboard/apps/new"
          search={{ source: 'template' }}
          onClick={() => chose('templates')}
        >
          See all templates
        </Link>
      </Button>
    </section>
  );
}

const AGENT_GUIDES = [
  ['Claude Code', '/docs/claude-code'],
  ['Cursor', '/docs/cursor'],
  ['Codex', '/docs/codex'],
  ['Gemini CLI', '/docs/gemini-cli'],
] as const;

function WithAgent() {
  return (
    <Panel title="Use a coding agent">
      <p className="text-sm text-muted-foreground">
        Let your agent deploy for you. In Claude Code, run:
      </p>
      <div className="mt-3 flex items-center gap-2 rounded-lg bg-muted py-1.5 pl-3 pr-1.5">
        <code className="min-w-0 flex-1 break-words font-mono text-xs leading-relaxed">
          {CLAUDE_PLUGIN_INSTALL}
        </code>
        <CopyIconButton
          text={CLAUDE_PLUGIN_INSTALL}
          label="Claude Code plugin command"
          onCopy={() => chose('agent')}
        />
      </div>
      <p className="mt-4 text-xs text-muted-foreground">Setup guides</p>
      <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
        {AGENT_GUIDES.map(([name, href]) => (
          <li key={href}>
            <GuideLink href={href} choice="agent">
              {name}
            </GuideLink>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const GUIDES = [
  ['Telegram bot', '/articles/free-telegram-bot-hosting-24-7'],
  ['Discord bot', '/articles/free-discord-bot-hosting-24-7'],
  ['FastAPI app', '/docs/deploy-fastapi'],
  ['Django app', '/docs/deploy-django'],
  ['Scheduled job', '/docs/crons'],
  ['Webhook receiver', '/docs/inbound-webhooks'],
  ['MCP server', '/docs/mcp-hosting'],
  ['Move from Heroku', '/docs/migrate-from-heroku'],
] as const;

function Guides() {
  return (
    <Panel title="Build something specific">
      <p className="text-sm text-muted-foreground">Step-by-step guides for common projects.</p>
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
        {GUIDES.map(([name, href]) => (
          <li key={href}>
            <GuideLink href={href} choice="guide">
              {name}
            </GuideLink>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** Opens beside the console, so the way back to deploying stays open. */
function GuideLink({
  href,
  choice,
  children,
}: {
  href: string;
  choice: 'agent' | 'guide';
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      onClick={() => chose(choice)}
      className="text-sm text-foreground underline decoration-border underline-offset-4 hover:text-brand"
    >
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/** "20 GB-RAM-hours" means little before a first deploy; hours of running do. */
function FreePlan() {
  const { account } = useAuth();
  const org = useActiveOrg();
  // Until the workspace is bound, a company workspace still reads as personal.
  const bound = useWorkspaceBound(account?.id);
  if (!account || account.plan !== 'free' || !bound || org) return null;
  const { deployed_apps, ram_mb, included_gb_hours } = account.limits;
  const hours = Math.floor((included_gb_hours * 1024) / (ram_mb + overheadMb));
  return (
    <Panel title="What Free includes">
      <dl className="flex flex-col gap-3 text-sm">
        <Fact term={deployed_apps === 1 ? '1 app' : `${deployed_apps} apps`}>
          with up to {ram_mb} MB of memory.
        </Fact>
        <Fact term={`About ${hours} running hours a month`}>
          for one {ram_mb} MB app ({included_gb_hours} GB-RAM-hours). An idle app sleeps and uses
          none of it.
        </Fact>
        <Fact term="No surprise bill">Free stops at its limits instead of charging you.</Fact>
      </dl>
      <a
        href="/docs/plans"
        target="_blank"
        rel="noreferrer"
        className="mt-4 inline-block text-sm underline decoration-border underline-offset-4 hover:text-brand"
      >
        All limits<span className="sr-only"> (opens in a new tab)</span>
      </a>
    </Panel>
  );
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div>
      <dt className="font-medium">{term}</dt>
      <dd className="text-xs leading-relaxed text-muted-foreground">{children}</dd>
    </div>
  );
}
