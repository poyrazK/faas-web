import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowRight } from 'iconoir-react';
import { Markdown } from '@/components/docs/markdown';
import { articleDate } from '@/lib/collection-meta';
import type { FaqEntry } from '@/lib/faq';
import type { FeatureDocLink, FeatureHighlight } from '@/lib/features';
import type { FeatureVendors } from '@/lib/feature-vendors';

/** Sections that both layouts of `/features/<slug>` share. */
const HEADING = 'text-2xl font-medium tracking-tight sm:text-3xl';

export function FeatureCommands({
  heading,
  text,
  language,
  code,
}: {
  heading: string;
  text: string;
  language: string;
  code: string;
}) {
  return (
    <section id="commands" aria-labelledby="overview-title" className="mt-10 scroll-mt-28">
      <h2 id="overview-title" className={HEADING}>
        {heading}
      </h2>
      <p className="mt-3 text-pretty leading-relaxed text-muted-foreground">{text}</p>
      <div className="mt-5">
        <Markdown source={`\`\`\`${language}\n${code}\n\`\`\``} />
      </div>
    </section>
  );
}

export function FeatureHighlights({
  heading,
  items,
}: {
  heading: string;
  items: readonly FeatureHighlight[];
}) {
  return (
    <section aria-labelledby="highlights-title" className="mt-12 border-t border-border pt-10">
      <h2 id="highlights-title" className={HEADING}>
        {heading}
      </h2>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {items.map((item) => (
          <div key={item.title} className="rounded-2xl border border-border p-5 sm:p-6">
            <h3 className="text-lg font-medium tracking-tight">{item.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
              {item.detail}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function FeatureVendorTable({ vendors }: { vendors: FeatureVendors }) {
  return (
    <section aria-labelledby="vendors-title" className="mt-12 border-t border-border pt-10">
      <h2 id="vendors-title" className={HEADING}>
        {vendors.heading}
      </h2>
      <div className="mt-6 overflow-x-auto rounded-2xl border border-border">
        <table className="w-full border-collapse text-left text-sm sm:text-base">
          <thead>
            <tr className="border-b border-border bg-muted/30">
              <th className="w-1/4 px-5 py-3.5 font-medium">Platform</th>
              <th className="px-5 py-3.5 font-medium">How it works</th>
            </tr>
          </thead>
          <tbody>
            {vendors.rows.map((row) => (
              <tr key={row.platform} className="border-b border-border last:border-b-0">
                <td
                  className={`px-5 py-4 align-top font-medium ${row.platform === 'Gregale' ? 'text-brand' : ''}`}
                >
                  {row.platform}
                </td>
                <td className="px-5 py-4 text-muted-foreground">{row.approach}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-sm text-muted-foreground">
        Checked against each vendor&rsquo;s public documentation on{' '}
        <time dateTime={vendors.checkedOn}>{articleDate(vendors.checkedOn)}</time>. Sources:{' '}
        {vendors.sources.map((source, index) => (
          <span key={source.url}>
            {index > 0 ? ', ' : ''}
            <a href={source.url} className="underline underline-offset-4 hover:text-foreground">
              {source.label}
            </a>
          </span>
        ))}
        .
      </p>
    </section>
  );
}

export function FeaturePoints({
  id,
  heading,
  items,
  className = 'mt-12 border-t border-border pt-10',
}: {
  id: string;
  heading: string;
  items: readonly string[];
  className?: string;
}) {
  return (
    <section aria-labelledby={id} className={className}>
      <h2 id={id} className={HEADING}>
        {heading}
      </h2>
      <ul className="mt-5 list-disc space-y-2.5 pl-5 leading-relaxed text-muted-foreground marker:text-brand">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

export function FeatureDocs({
  docs,
  heading = 'Documentation references',
  children,
}: {
  docs: readonly FeatureDocLink[];
  heading?: string;
  children?: ReactNode;
}) {
  return (
    <section aria-labelledby="docs-title" className="mt-12 border-t border-border pt-10">
      <h2 id="docs-title" className={HEADING}>
        {heading}
      </h2>
      <div className="mt-5 flex flex-wrap gap-2.5">
        {docs.map((doc) => (
          <Link
            key={doc.slug}
            to="/docs/$slug"
            params={{ slug: doc.slug }}
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm text-foreground transition-colors hover:border-brand/60 hover:text-brand"
          >
            {doc.label}
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </Link>
        ))}
      </div>
      {children}
    </section>
  );
}

export function FeatureQuestions({ faq }: { faq: readonly FaqEntry[] }) {
  return (
    <section aria-labelledby="faq-title" className="mt-12 border-t border-border pt-10">
      <h2 id="faq-title" className="text-3xl font-medium tracking-tight">
        Questions
      </h2>
      <dl className="mt-6 grid gap-6">
        {faq.map((entry) => (
          <div key={entry.question}>
            <dt className="text-lg font-medium">{entry.question}</dt>
            <dd className="mt-1">
              <Markdown source={entry.answer} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
