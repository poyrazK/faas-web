import { Fragment } from 'react';
import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { ArrowLeft } from 'iconoir-react';
import { Markdown } from '@/components/docs/markdown';
import type { Article } from '@/lib/articles';
import { ARTICLES_TITLE, articleDate } from '@/lib/collection-meta';
import { START_FREE_CTA } from '@/lib/platform-claims';
import { Button } from '@/components/ui/button';
import { SweepLink } from '@/components/sweep-link';
import { pageHead } from '@/lib/seo';
import { metaDescriptionFor } from '@/lib/meta-descriptions';
import { pageTitleFor } from '@/lib/page-titles';
import { ABOUT_ROUTE, FOUNDERS, HOW_WE_TEST_ANCHOR } from '@/lib/founders';

const pages = import.meta.glob<{ article: Article; body: string }>('../../content/articles/*.md', {
  query: '?article',
});

export const Route = createFileRoute('/articles/$slug')({
  loader: async ({ params }) => {
    const load = pages[`../../content/articles/${params.slug}.md`];
    if (!load) throw notFound();
    const estimate =
      params.slug === 'free-docker-container-hosting' ||
      params.slug === 'discord-bot-interactions-endpoint-serverless';
    const [{ article, body }, calculator, preview, latency, migration] = await Promise.all([
      load(),
      estimate ? import('@/components/hosting-estimate') : undefined,
      params.slug === 'ai-agent-production-approval'
        ? import('@/components/preview-review-example')
        : undefined,
      params.slug === 'cold-start-times-by-language'
        ? import('@/components/runtime-latency')
        : undefined,
      params.slug === 'railway-json-config-as-code-deprecated'
        ? import('@/components/migration-check')
        : undefined,
    ]);
    return {
      article,
      body,
      Estimate: calculator?.HostingEstimate,
      PreviewReview: preview?.PreviewReviewExample,
      Latency: latency?.RuntimeLatency,
      MigrationCheck: migration?.MigrationCheck,
    };
  },
  head: ({ loaderData }) => {
    const article = loaderData?.article;
    return pageHead({
      title: pageTitleFor(`/articles/${article?.slug}`, article?.title),
      description: metaDescriptionFor(`/articles/${article?.slug}`, article?.summary),
    });
  },
  component: ArticlePage,
});

// Error codes such as ERR_NAME_NOT_RESOLVED are one long word, wider than a
// phone screen. Let them wrap after an underscore.
function breakAfterUnderscores(title: string) {
  const parts = title.split('_');
  return parts.map((part, i) =>
    i < parts.length - 1 ? (
      <Fragment key={i}>
        {`${part}_`}
        <wbr />
      </Fragment>
    ) : (
      part
    )
  );
}

function ArticlePage() {
  const { article, body, Estimate, PreviewReview, Latency, MigrationCheck } = Route.useLoaderData();
  const split = MigrationCheck
    ? body.indexOf('\n## Pricing')
    : PreviewReview
      ? body.indexOf('\n## How do I know the preview matches')
      : Estimate || Latency
        ? body.indexOf('\n## ')
        : -1;
  return (
    <article className="max-w-3xl">
      <header className="border-b border-border pb-8">
        <Link
          to="/articles"
          className="inline-flex items-center gap-2 text-sm text-brand underline-offset-4 hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {ARTICLES_TITLE}
        </Link>
        <h1 className="mt-6 text-balance text-4xl font-medium leading-tight tracking-tight sm:text-5xl">
          {breakAfterUnderscores(article.title)}
        </h1>
        <p className="mt-4 text-pretty text-lg leading-relaxed text-muted-foreground">
          {article.summary}
        </p>
        <div className="mt-5 text-sm text-muted-foreground">
          By{' '}
          {FOUNDERS.map((founder, index) => (
            <span key={founder.slug}>
              {index > 0 && ' and '}
              <Link
                to={ABOUT_ROUTE}
                hash={founder.slug}
                className="text-foreground underline-offset-4 hover:underline"
              >
                {founder.name}
              </Link>
            </span>
          ))}
          , co-founders of Gregale · Updated{' '}
          <time dateTime={article.updatedOn}>{articleDate(article.updatedOn)}</time> ·{' '}
          <Link
            to={ABOUT_ROUTE}
            hash={HOW_WE_TEST_ANCHOR}
            className="underline-offset-4 hover:underline"
          >
            How we test
          </Link>
        </div>
      </header>
      {/* Comparison tables scroll on a phone rather than wrap a word per line,
          like the table on the /vs pages, and never split a word such as a
          platform name across lines. */}
      <div className="[&_table]:min-w-[36rem] [&_td]:[overflow-wrap:normal] [&_th]:[overflow-wrap:normal]">
        {split > 0 ? (
          <>
            <Markdown source={body.slice(0, split)} />
            {Estimate && (
              <Estimate
                key={article.slug}
                discord={article.slug === 'discord-bot-interactions-endpoint-serverless'}
              />
            )}
            {PreviewReview && <PreviewReview />}
            {Latency && <Latency />}
            {MigrationCheck && <MigrationCheck />}
            <Markdown source={body.slice(split)} />
          </>
        ) : (
          <Markdown source={body} />
        )}
      </div>
      <section aria-labelledby="faq-title" className="mt-12 border-t border-border pt-10">
        <h2 id="faq-title" className="text-3xl font-medium tracking-tight">
          Questions
        </h2>
        <dl className="mt-6 grid gap-6">
          {article.faq.map((entry) => (
            <div key={entry.question}>
              <dt className="text-lg font-medium">{breakAfterUnderscores(entry.question)}</dt>
              <dd className="mt-1">
                <Markdown source={entry.answer} />
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <div className="mt-12">
        <Button asChild variant="cta" className="h-10 rounded-full px-5">
          <SweepLink to="/signup" cta="article">
            {START_FREE_CTA}
          </SweepLink>
        </Button>
      </div>
    </article>
  );
}
