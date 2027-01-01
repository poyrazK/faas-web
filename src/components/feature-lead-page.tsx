import { Link } from '@tanstack/react-router';
import { ArrowLeft, ArrowRight } from 'iconoir-react';
import {
  FeatureCommands,
  FeatureDocs,
  FeatureHighlights,
  FeaturePoints,
  FeatureQuestions,
  FeatureVendorTable,
} from '@/components/feature-sections';
import { PlanCta } from '@/components/plan-cta';
import { ProductionRunSection } from '@/components/production-run';
import { Button } from '@/components/ui/button';
import type { Article } from '@/lib/articles';
import { articleDate, FEATURES_TITLE } from '@/lib/collection-meta';
import { LEAD_HIGHLIGHTS, type FeatureLead } from '@/lib/feature-lead';
import type { Feature } from '@/lib/features';
import type { FeatureVendors } from '@/lib/feature-vendors';
import { PLAN_CATALOG, formatPlanPrice } from '@/lib/plan-catalog';
import { teamPlan } from '@/lib/plan-fit';

const PLAN = teamPlan(PLAN_CATALOG);

/** A feature page for a team that compares hosts: results and the product first. */
export function FeatureLeadPage({
  feature,
  lead,
  vendors,
  articles,
}: {
  feature: Feature;
  lead: FeatureLead;
  vendors?: FeatureVendors;
  articles: readonly Pick<Article, 'slug' | 'title'>[];
}) {
  return (
    <article className="max-w-4xl">
      <header>
        <Link
          to="/features"
          className="inline-flex items-center gap-2 text-sm text-brand underline-offset-4 hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {FEATURES_TITLE}
        </Link>
        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <p className="label-mono text-brand">{feature.category}</p>
          <span className="label-mono rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground">
            {feature.maturity}
          </span>
        </div>
        <h1 className="mt-3 text-balance text-4xl font-medium leading-tight tracking-tight sm:text-5xl">
          {feature.headline}
        </h1>
        <p className="mt-4 text-pretty text-lg leading-relaxed text-muted-foreground">
          {feature.summary}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button asChild variant="cta" className="h-10 rounded-full px-5">
            <a href="#plan">
              {PLAN.name}: {formatPlanPrice(PLAN.monthly)} a month for your team
            </a>
          </Button>
          <Button asChild variant="outline" className="h-10 rounded-full px-5">
            <a href="#commands">See the commands</a>
          </Button>
        </div>
        {feature.proof ? (
          <p className="mt-8 border-t border-border pt-6 text-sm text-muted-foreground">
            From{' '}
            <a href="#proof-title" className="text-brand underline-offset-4 hover:underline">
              our own test
            </a>{' '}
            on <time dateTime={feature.proof.ranOn}>{articleDate(feature.proof.ranOn)}</time>
          </p>
        ) : null}
        <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-3">
          {lead.facts.map((fact) => (
            <div key={fact.label} className="flex flex-col-reverse justify-end gap-1">
              <dt className="text-pretty text-sm leading-relaxed text-muted-foreground">
                {fact.label}
              </dt>
              <dd className="text-2xl font-medium tracking-tight">{fact.value}</dd>
            </div>
          ))}
        </dl>
        {lead.picture ? <FeaturePicture picture={lead.picture} /> : null}
      </header>

      {feature.problem ? (
        <section aria-labelledby="problem-title" className="mt-10">
          <h2 id="problem-title" className="text-2xl font-medium tracking-tight sm:text-3xl">
            The problem
          </h2>
          <p className="mt-3 text-pretty leading-relaxed text-muted-foreground">
            {feature.problem}
          </p>
        </section>
      ) : null}

      <FeatureCommands
        heading={feature.codeTitle}
        text={feature.overview}
        language={feature.codeLanguage}
        code={feature.codeSnippet}
      />
      {feature.proof ? <ProductionRunSection run={feature.proof} /> : null}
      <FeatureHighlights heading={LEAD_HIGHLIGHTS} items={feature.highlights} />
      {vendors ? <FeatureVendorTable vendors={vendors} /> : null}

      <div className="mt-12 grid gap-10 border-t border-border pt-10 sm:grid-cols-2">
        <FeaturePoints
          id="limits-title"
          heading="Limits"
          items={feature.limits ?? []}
          className=""
        />
        <FeaturePoints
          id="elsewhere-title"
          heading="When something else fits better"
          items={feature.elsewhere ?? []}
          className=""
        />
      </div>

      <div id="plan" className="mt-12 scroll-mt-28">
        <PlanCta lead={lead.planNote} />
      </div>

      <FeatureQuestions faq={feature.faq} />
      <FeatureDocs docs={feature.docSlugs} heading="Read more">
        <ul className="mt-6 space-y-3">
          {articles.map((article) => (
            <li key={article.slug}>
              <Link
                to="/articles/$slug"
                params={{ slug: article.slug }}
                className="inline-flex items-center gap-1.5 text-brand underline-offset-4 hover:underline"
              >
                {article.title}
                <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      </FeatureDocs>
      <p className="mt-10 text-sm text-muted-foreground">
        Updated <time dateTime={feature.updatedOn}>{articleDate(feature.updatedOn)}</time>
      </p>
    </article>
  );
}

function FeaturePicture({ picture }: { picture: NonNullable<FeatureLead['picture']> }) {
  const src = `/product/${picture.name}`;
  return (
    <figure className="mt-8">
      <picture>
        <source
          media="(max-width: 639px)"
          srcSet={`${src}-mobile.webp`}
          width={picture.mobileWidth}
          height={picture.mobileHeight}
        />
        <img
          src={`${src}.webp`}
          width={picture.width}
          height={picture.height}
          alt={picture.alt}
          className="h-auto w-full rounded-2xl border border-border"
        />
      </picture>
      <figcaption className="mt-3 text-sm text-muted-foreground">{picture.caption}</figcaption>
    </figure>
  );
}
