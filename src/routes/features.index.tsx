import { Fragment, type ReactNode } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowRight } from 'iconoir-react';
import { FEATURE_SECTIONS, type Feature } from '@/lib/features';
import {
  AGENT_PRODUCTS,
  EXTRA_PRODUCTS,
  moreProductHref,
  type MoreProductSection,
} from '@/lib/more-products';
import { FEATURES_DESCRIPTION, FEATURES_TITLE } from '@/lib/collection-meta';
import { START_CTA } from '@/lib/platform-claims';
import { Button } from '@/components/ui/button';
import { SweepLink } from '@/components/sweep-link';
import { pageHead } from '@/lib/seo';
import { metaDescriptionFor } from '@/lib/meta-descriptions';

export const Route = createFileRoute('/features/')({
  head: () =>
    pageHead({
      title: 'Backend Cloud Features',
      description: metaDescriptionFor('/features', FEATURES_DESCRIPTION),
    }),
  component: FeaturesIndex,
});

function FeaturesIndex() {
  return (
    <>
      <header className="max-w-3xl">
        <p className="label-mono text-brand">Platform capabilities</p>
        <h1 className="mt-3 text-balance text-5xl font-medium leading-tight tracking-tight sm:text-6xl">
          {FEATURES_TITLE}
        </h1>
        <p className="mt-5 text-pretty text-lg leading-relaxed text-muted-foreground">
          {FEATURES_DESCRIPTION}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-4 text-sm">
          <Button asChild variant="cta" className="h-10 rounded-full px-5">
            <SweepLink to="/signup">{START_CTA}</SweepLink>
          </Button>
          <Link
            to="/pricing"
            className="inline-flex items-center gap-1.5 font-medium text-brand underline-offset-4 hover:underline"
          >
            See plans &amp; pricing
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
          <Link
            to="/will-it-run"
            search={{ source: undefined, ref: undefined }}
            className="inline-flex items-center gap-1.5 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Check compatibility
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
          <Link
            to="/research"
            className="inline-flex items-center gap-1.5 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Benchmarks &amp; research
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </header>
      {FEATURE_SECTIONS.map((section) => (
        <Fragment key={section.id}>
          <ListSection id={section.id} heading={section.heading}>
            {section.features.map((feature) => (
              <FeatureCard key={feature.slug} feature={feature} />
            ))}
          </ListSection>
          {section.id === 'product' ? <MoreSection section={AGENT_PRODUCTS} /> : null}
        </Fragment>
      ))}
      <MoreSection section={EXTRA_PRODUCTS} />
    </>
  );
}

function ListSection({
  id,
  heading,
  children,
}: {
  id: string;
  heading: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-title`} className="mt-14">
      <h2 id={`${id}-title`} className="text-2xl font-medium tracking-tight sm:text-3xl">
        {heading}
      </h2>
      <ul className="mt-6 grid gap-5 sm:grid-cols-2">{children}</ul>
    </section>
  );
}

const CARD =
  'group flex h-full flex-col justify-between rounded-2xl border border-border p-6 transition-colors hover:border-brand/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand sm:p-8';

function FeatureCard({ feature }: { feature: Feature }) {
  return (
    <li>
      <Link to="/features/$slug" params={{ slug: feature.slug }} className={CARD}>
        <CardBody
          category={feature.category}
          title={feature.title}
          summary={feature.summary}
          footer={`${feature.plans} · ${feature.docSlugs.length} docs · ${feature.articleSlugs.length} guides`}
        />
      </Link>
    </li>
  );
}

/** Products whose page is a guide or a hub: the card goes straight there. */
function MoreSection({ section }: { section: MoreProductSection }) {
  return (
    <ListSection id={section.id} heading={section.heading}>
      {section.products.map((product) => (
        <li key={product.title}>
          <Link to={moreProductHref(product)} hash={product.section} className={CARD}>
            <CardBody
              category={product.category}
              title={product.title}
              summary={product.summary}
              footer={product.plans}
            />
          </Link>
        </li>
      ))}
    </ListSection>
  );
}

function CardBody({
  category,
  title,
  summary,
  footer,
}: {
  category: string;
  title: string;
  summary: string;
  footer: string;
}) {
  return (
    <>
      <div>
        <p className="label-mono text-brand">{category}</p>
        <div className="mt-3 flex items-start justify-between gap-4">
          <h3 className="text-2xl font-medium tracking-tight">{title}</h3>
          <ArrowRight
            aria-hidden="true"
            className="mt-1 size-5 shrink-0 text-brand transition-transform group-hover:translate-x-1"
          />
        </div>
        <p className="mt-3 text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">
          {summary}
        </p>
      </div>
      <p className="label-mono mt-6 text-muted-foreground">{footer}</p>
    </>
  );
}
