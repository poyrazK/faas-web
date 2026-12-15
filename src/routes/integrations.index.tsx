import { createFileRoute, Link } from '@tanstack/react-router';
import {
  ArrowRight,
  ChatBubble,
  CodeBrackets,
  CursorPointer,
  Sparks,
  Terminal,
} from 'iconoir-react';
import { Button } from '@/components/ui/button';
import { CopyIconButton } from '@/components/ui/copy-button';
import { SweepLink } from '@/components/sweep-link';
import { INTEGRATIONS_TITLE, INTEGRATIONS_DESCRIPTION } from '@/lib/collection-meta';
import { INTEGRATIONS, MCP_ENDPOINT, type Integration } from '@/lib/integrations';
import { START_FREE_CTA } from '@/lib/platform-claims';
import { pageHead } from '@/lib/seo';

export const Route = createFileRoute('/integrations/')({
  head: () => pageHead({ title: INTEGRATIONS_TITLE, description: INTEGRATIONS_DESCRIPTION }),
  component: IntegrationsIndex,
});

const icons = {
  '/integrations/claude-code': Sparks,
  '/integrations/chatgpt': ChatBubble,
  '/integrations/codex': Terminal,
  '/integrations/cursor': CursorPointer,
  '/integrations/vscode': CodeBrackets,
} satisfies Record<Integration['path'], typeof Terminal>;

function IntegrationsIndex() {
  return (
    <>
      <header className="grid items-center gap-8 lg:grid-cols-[1.3fr_1fr] lg:gap-16">
        <div>
          <p className="label-mono text-brand">Gregale integrations</p>
          <h1 className="mt-4 text-balance text-5xl font-medium leading-[1.06] tracking-tight sm:text-6xl">
            {INTEGRATIONS_TITLE}
          </h1>
          <p className="mt-5 max-w-xl text-pretty text-lg leading-relaxed text-muted-foreground">
            {INTEGRATIONS_DESCRIPTION}
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-5">
            <Button asChild variant="cta" className="h-11 rounded-full px-6">
              <SweepLink to="/signup">
                {START_FREE_CTA}
                <ArrowRight aria-hidden="true" />
              </SweepLink>
            </Button>
            <Link
              to="/docs/$slug"
              params={{ slug: 'agents' }}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-brand underline-offset-4 hover:underline"
            >
              Agent documentation <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </div>
        <section
          aria-labelledby="server"
          className="min-w-0 rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-7"
        >
          <h2 id="server" className="text-xl font-medium tracking-tight">
            Hosted MCP server
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            For manual setup, add this HTTP endpoint and sign in with OAuth. Start with Inspect only
            to review an app without changing it.
          </p>
          <div className="mt-5 flex items-center justify-between gap-2 rounded-lg border border-border bg-background py-2 pl-3 pr-2">
            <code className="text-[13px] leading-5 [overflow-wrap:anywhere]">{MCP_ENDPOINT}</code>
            <CopyIconButton text={MCP_ENDPOINT} label="Gregale MCP server URL" className="size-9" />
          </div>
        </section>
      </header>
      <section aria-labelledby="guides" className="mt-14 sm:mt-20">
        <h2 id="guides" className="mb-5 text-2xl font-medium tracking-tight">
          Choose your tool
        </h2>
        <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border">
          {INTEGRATIONS.map((guide) => {
            const Icon = icons[guide.path];
            return (
              <li key={guide.path}>
                <Link
                  to={guide.path}
                  className="group grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-2 px-4 py-5 transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-offset-[-3px] sm:px-6 md:grid-cols-[auto_10rem_1fr_auto_auto] md:gap-x-6 md:py-6"
                >
                  <span className="row-span-2 grid size-10 place-items-center self-start rounded-xl bg-brand-muted text-brand md:row-span-1 md:self-center">
                    <Icon aria-hidden="true" className="size-5" />
                  </span>
                  <span className="text-lg font-medium tracking-tight">{guide.client}</span>
                  <span className="col-start-2 text-sm leading-relaxed text-muted-foreground md:col-start-auto">
                    {guide.demo.title}
                  </span>
                  <span className="col-start-2 justify-self-start rounded-full bg-muted px-2.5 py-1 text-xs font-medium md:col-start-auto">
                    {guide.status}
                  </span>
                  <ArrowRight
                    className="col-start-3 row-start-1 size-5 text-brand transition-transform motion-safe:group-hover:translate-x-1 md:col-start-auto md:row-start-auto"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
