import { useState } from 'react';
import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { pageHead } from '@/lib/seo';
import { describeCron, parseCron } from '@/lib/cron-explain';
import { cronPageDescription, cronPageTitle } from '@/lib/cron-pages';
import { cronPageContent, cronPageFaq, relatedCronPages } from '@/lib/cron-page-content';
import { CronExplainer } from '@/components/tools/cron-explainer';
import { CronFaq, CronPageLinks } from '@/components/tools/cron-sections';

/**
 * One page per common expression, from `src/lib/cron-pages.ts`. The
 * explainer starts on the page's expression and stays editable.
 */
export const Route = createFileRoute('/tools/cron/$slug')({
  loader: async ({ params }) => {
    const { CRON_PAGE_BY_SLUG: bySlug } = await import('@/lib/cron-pages');
    const page = bySlug.get(params.slug);
    if (!page) throw notFound();
    return page;
  },
  head: ({ loaderData }) => {
    const page = loaderData;
    return pageHead(
      page
        ? { title: cronPageTitle(page), description: cronPageDescription(page) }
        : { title: 'Cron expression not found' }
    );
  },
  component: CronExpressionRoute,
});

function CronExpressionRoute() {
  const page = Route.useLoaderData();
  // Keyed by slug so moving between expression pages starts each one fresh.
  return <CronExpressionPage key={page.slug} />;
}

function CronExpressionPage() {
  const page = Route.useLoaderData();
  const content = cronPageContent(page);
  const [expression, setExpression] = useState(page.expression);
  const parsed = parseCron(page.expression);
  const meaning = parsed.ok ? describeCron(parsed.cron) : page.phrase;
  return (
    <>
      <header className="max-w-3xl">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-brand">
          <Link to="/tools/cron" className="hover:underline">
            Cron expression
          </Link>
        </p>
        <h1 className="mt-4 font-mono text-5xl font-medium leading-tight tracking-tight sm:text-6xl">
          {page.expression}
        </h1>
        <p className="mt-5 text-balance text-2xl font-medium leading-snug">{meaning}.</p>
        <p className="mt-4 text-pretty text-lg leading-relaxed text-muted-foreground">
          {content.intro}
        </p>
      </header>

      <div className="mt-10">
        <CronExplainer value={expression} onChange={setExpression} compact />
      </div>

      <section aria-labelledby="cron-uses-title" className="mt-16">
        <h2 id="cron-uses-title" className="text-3xl font-medium tracking-tight">
          What people run {page.phrase}
        </h2>
        <ul className="mt-6 list-disc space-y-2 pl-5 text-base leading-relaxed text-muted-foreground">
          {content.uses.map((use) => (
            <li key={use}>{use}</li>
          ))}
        </ul>
      </section>

      <CronPageLinks pages={relatedCronPages(page)} title="Similar schedules" />
      <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <Link to="/tools/cron" className="text-brand underline-offset-4 hover:underline">
          Explain or build any other cron expression
        </Link>
        <Link
          to="/docs/$slug"
          params={{ slug: 'crons' }}
          className="text-brand underline-offset-4 hover:underline"
        >
          Run {page.expression} on Gregale
        </Link>
        <Link
          to="/tools/cron"
          hash="cron-faq-title"
          className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Cron time zone &amp; DST rules
        </Link>
      </p>
      <CronFaq entries={cronPageFaq(page)} />
    </>
  );
}
