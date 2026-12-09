import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowRight } from 'iconoir-react';
import { Nav } from '@/components/landing/nav';
import { Footer } from '@/components/landing/footer';
import { pageHead } from '@/lib/seo';
import { CRON_TOOL_DESCRIPTION, CRON_TOOL_NAME, CRON_TOOL_ROUTE } from '@/lib/cron-pages';
import {
  WEBHOOK_TESTER_DESCRIPTION,
  WEBHOOK_TESTER_NAME,
  WEBHOOK_TESTER_ROUTE,
} from '@/lib/webhook-tester';
import { JWT_DECODER_DESCRIPTION, JWT_DECODER_NAME, JWT_DECODER_ROUTE } from '@/lib/jwt-decoder';
import {
  CURL_CONVERTER_DESCRIPTION,
  CURL_CONVERTER_NAME,
  CURL_CONVERTER_ROUTE,
} from '@/lib/curl-converter';

const TOOLS_DESCRIPTION =
  'Free browser-based developer tools from Gregale: cron expression generator, webhook request inspector, JWT decoder, and curl to Python, JavaScript and Go converter.';

const TOOLS = [
  {
    to: CRON_TOOL_ROUTE,
    kicker: 'Schedules & time zones',
    name: CRON_TOOL_NAME,
    description: CRON_TOOL_DESCRIPTION,
  },
  {
    to: WEBHOOK_TESTER_ROUTE,
    kicker: 'HTTP inspection',
    name: WEBHOOK_TESTER_NAME,
    description: WEBHOOK_TESTER_DESCRIPTION,
  },
  {
    to: JWT_DECODER_ROUTE,
    kicker: 'Auth & tokens',
    name: JWT_DECODER_NAME,
    description: JWT_DECODER_DESCRIPTION,
  },
  {
    to: CURL_CONVERTER_ROUTE,
    kicker: 'Code generation',
    name: CURL_CONVERTER_NAME,
    description: CURL_CONVERTER_DESCRIPTION,
  },
] as const;

export const Route = createFileRoute('/tools/')({
  head: () =>
    pageHead({
      title: 'Free Developer Tools',
      description: TOOLS_DESCRIPTION,
    }),
  component: ToolsIndexPage,
});

function ToolsIndexPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Nav />
      <main id="main" className="mx-auto max-w-5xl px-4 pb-24 pt-32 sm:px-6 lg:pt-40">
        <header className="max-w-3xl">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-brand">Free tools</p>
          <h1 className="mt-4 text-balance text-5xl font-medium leading-tight tracking-tight sm:text-6xl">
            Free developer tools
          </h1>
          <p className="mt-5 text-pretty text-lg leading-relaxed text-muted-foreground">
            Small, focused utilities for schedules, webhooks, tokens, and API requests. No sign-up
            required.
          </p>
        </header>

        <ul aria-label="Developer tools" className="mt-12 grid gap-5 sm:grid-cols-2">
          {TOOLS.map((tool) => (
            <li key={tool.to}>
              <Link
                to={tool.to}
                className="group flex h-full flex-col justify-between rounded-2xl border border-border p-6 transition-colors hover:border-brand/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand sm:p-8"
              >
                <div>
                  <p className="label-mono text-brand">{tool.kicker}</p>
                  <div className="mt-3 flex items-start justify-between gap-4">
                    <h2 className="text-2xl font-medium tracking-tight">{tool.name}</h2>
                    <ArrowRight
                      aria-hidden="true"
                      className="mt-1 size-5 shrink-0 text-brand transition-transform group-hover:translate-x-1"
                    />
                  </div>
                  <p className="mt-3 text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">
                    {tool.description}
                  </p>
                </div>
                <p className="label-mono mt-6 text-brand">Open tool</p>
              </Link>
            </li>
          ))}
        </ul>

        <section
          aria-labelledby="platform-tools-title"
          className="mt-16 border-t border-border pt-12"
        >
          <h2 id="platform-tools-title" className="text-2xl font-medium tracking-tight">
            Check or deploy a repository
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <Link
              to="/will-it-run"
              search={{ source: undefined, ref: undefined }}
              className="rounded-xl border border-border p-5 transition-colors hover:border-brand/60"
            >
              <p className="font-medium text-foreground">Will it run here?</p>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Inspect any public GitHub repository for runtime support, ports, and deploy
                readiness.
              </p>
            </Link>
            <Link
              to="/deploy"
              search={{ repo: undefined, ref: undefined }}
              className="rounded-xl border border-border p-5 transition-colors hover:border-brand/60"
            >
              <p className="font-medium text-foreground">Deploy on Gregale</p>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Generate a one-click deploy URL, CLI command, and README badge for a GitHub repo.
              </p>
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
