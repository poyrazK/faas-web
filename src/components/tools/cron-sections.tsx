import { Link } from '@tanstack/react-router';
import type { FaqEntry } from '@/lib/faq';
import type { CronExpressionPage } from '@/lib/cron-pages';
import { CRON_ARTICLES } from '@/lib/cron-page-content';

/** Shared blocks for the cron tool and its expression pages. */

export function CronFaq({ entries }: { entries: readonly FaqEntry[] }) {
  return (
    <section aria-labelledby="cron-faq-title" className="mt-16 border-t border-border pt-12">
      <h2 id="cron-faq-title" className="text-3xl font-medium tracking-tight">
        Questions
      </h2>
      <dl className="mt-8 space-y-8">
        {entries.map((entry) => (
          <div key={entry.question}>
            <dt className="text-base font-medium text-foreground">{entry.question}</dt>
            <dd className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
              {entry.answer}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function CronPageLinks({
  pages,
  title,
}: {
  pages: readonly CronExpressionPage[];
  title: string;
}) {
  return (
    <section aria-labelledby="cron-pages-title" className="mt-16">
      <h2 id="cron-pages-title" className="text-3xl font-medium tracking-tight">
        {title}
      </h2>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {pages.map((page) => (
          <li key={page.slug}>
            <Link
              to="/tools/cron/$slug"
              params={{ slug: page.slug }}
              className="block rounded-xl border border-border p-4 transition-colors hover:border-brand/60"
            >
              <span className="block font-mono text-base">{page.expression}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{page.phrase}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CronReading() {
  return (
    <section aria-labelledby="cron-reading-title" className="mt-16">
      <h2 id="cron-reading-title" className="text-3xl font-medium tracking-tight">
        When cron jobs go wrong
      </h2>
      <ul className="mt-6 space-y-3">
        {CRON_ARTICLES.map((article) => (
          <li key={article.slug}>
            <Link
              to="/articles/$slug"
              params={{ slug: article.slug }}
              className="text-brand underline-offset-4 hover:underline"
            >
              {article.title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What running the schedule on Gregale looks like; plain, not a pitch. */
export function CronOnGregale({ expression }: { expression: string }) {
  return (
    <section
      aria-labelledby="cron-gregale-title"
      className="mt-16 rounded-2xl border border-border p-6 sm:p-8"
    >
      <h2 id="cron-gregale-title" className="text-2xl font-medium tracking-tight">
        Run it on Gregale
      </h2>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        Gregale calls a path on your app on the schedule, in any IANA time zone, down to the minute.
        Between runs the app is parked and holds no memory, rather than a server sitting idle until
        the next run.
      </p>
      <pre className="mt-4 overflow-x-auto rounded-lg bg-muted px-4 py-3 font-mono text-[13px] leading-relaxed">
        <code>{`gregale cron create --app my-api --schedule "${expression}" \\\n  --path /jobs/run --timezone Europe/Istanbul`}</code>
      </pre>
      <p className="mt-4 text-sm">
        <Link
          to="/docs/$slug"
          params={{ slug: 'crons' }}
          className="text-brand underline-offset-4 hover:underline"
        >
          How crons work on Gregale
        </Link>
      </p>
    </section>
  );
}
