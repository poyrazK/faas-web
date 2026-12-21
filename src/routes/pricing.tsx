import { createFileRoute, Link } from '@tanstack/react-router';
import { MotionConfig } from 'motion/react';
import { Nav } from '@/components/landing/nav';
import { Pricing } from '@/components/landing/pricing';
import { Footer } from '@/components/landing/footer';
import { pricingDescription, pricingFaq } from '@/lib/faq';
import { freeApiExamples } from '@/lib/compute-estimates';
import { FREE_PLAN, PLAN_CATALOG } from '@/lib/plan-catalog';
import { FASTAPI_COST_SLUG, PAAS_COST_MODEL_SLUG } from '@/lib/collection-meta';
import { pageHead } from '@/lib/seo';

/**
 * A standalone pricing page. The landing page's #pricing section is the same
 * component, but a section on `/` cannot rank for "gregale pricing" and
 * cannot be linked as its own result. Every figure on this page — the plan
 * columns and the answers below — comes from the generated plan catalog, so it
 * changes when the API's limits do.
 */
export const Route = createFileRoute('/pricing')({
  head: () =>
    pageHead({
      title: 'Gregale Pricing: Free Tier, Compute & Managed Postgres',
      description: pricingDescription(PLAN_CATALOG),
    }),
  component: PricingPage,
});

function FreeApiCompute() {
  const model = freeApiExamples(FREE_PLAN);
  const link = 'text-brand underline underline-offset-4 hover:text-foreground';
  return (
    <section
      id="free-api-compute"
      aria-labelledby="compute-title"
      className="scroll-mt-20 border-t border-border"
    >
      <div className="mx-auto grid max-w-6xl gap-9 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:py-20">
        <div>
          <h2
            id="compute-title"
            className="text-balance text-4xl font-medium leading-tight tracking-tight"
          >
            Will my API fit on Free?
          </h2>
          <p className="mt-5 text-base leading-relaxed">
            Free includes{' '}
            <strong className="font-medium">{model.includedGbRamHours} GB-RAM-hours</strong> a
            month. At the limit, your app stops until the next month or until you upgrade. There is
            no overage bill on Free.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Add {model.overheadMb} MB of overhead to the {model.configuredMb} MB configured for the
            app. Multiply the resulting {model.meteredMb} MB by running hours and divide by 1,024.
            Paused time is free.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            We measured {model.billedSecondsPerRequest} billed seconds per isolated request in a{' '}
            <Link to="/research/$slug" params={{ slug: FASTAPI_COST_SLUG }} className={link}>
              FastAPI test
            </Link>
            , including the delay before pausing. Bursts can share running time. Background work
            keeps the instance running.
          </p>
        </div>
        <div>
          <table className="w-full border-collapse text-left text-sm tabular-nums">
            <caption className="pb-4 text-left text-base font-medium">
              {model.days} days of evenly spaced requests
            </caption>
            <thead className="text-muted-foreground">
              <tr className="border-y border-border">
                <th scope="col" className="py-3 pr-2 font-normal">
                  Requests/day
                </th>
                <th scope="col" className="py-3 text-right font-normal">
                  GB-RAM-hours
                </th>
                <th scope="col" className="py-3 pl-2 text-right font-normal">
                  Fits Free?
                </th>
              </tr>
            </thead>
            <tbody>
              {model.examples.map((row) => (
                <tr key={row.requestsPerDay} className="border-b border-border">
                  <th scope="row" className="py-4 pr-2 font-medium">
                    <a className={link} href={row.calculatorPath}>
                      <span className="sr-only">Estimate </span>
                      {row.requestsPerDay.toLocaleString('en-US')}
                      <span className="sr-only"> requests per day</span>
                    </a>
                  </th>
                  <td className="py-4 text-right">{row.gbRamHours.toFixed(2)}</td>
                  <td className="py-4 pl-2 text-right">{row.withinFreeCompute ? 'Yes' : 'No'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            {model.assumptions} Check egress and timeouts in the{' '}
            <Link to="/docs/$slug" params={{ slug: 'plans' }} className={link}>
              plan limits
            </Link>
            .
          </p>
          <p className="mt-5 flex flex-wrap gap-x-6 gap-y-3 text-sm">
            <a className={link} href="/articles/free-backend-hosting-tiers-compared#hosting-cost">
              Estimate your workload
            </a>
            <a className={link} href="/pricing.json">
              Pricing and examples (JSON)
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}

function PricingPage() {
  const faq = pricingFaq(PLAN_CATALOG);
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-background text-foreground">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Nav />
        <main id="main">
          <header className="mx-auto max-w-6xl px-4 pb-16 pt-36 sm:px-6 lg:pt-44">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-brand">Pricing</p>
            <h1 className="mt-6 max-w-3xl text-balance text-5xl font-medium leading-tight tracking-tight sm:text-6xl">
              Gregale pricing: start free, pay for the compute you use.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
              {FREE_PLAN.name} includes one {FREE_PLAN.ramMb} MB app and {FREE_PLAN.includedGbHours}{' '}
              GB-RAM-hours of compute per month. You use that allowance while your app runs. Paid
              plans add memory, apps and preview environments.{' '}
              <a className="text-brand underline underline-offset-4" href="#free-api-compute">
                Check if your API fits on Free
              </a>
              .
            </p>
          </header>
          <Pricing />
          <FreeApiCompute />
          <section aria-labelledby="pricing-faq-title" className="border-t border-border">
            <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
              <h2
                id="pricing-faq-title"
                className="text-balance text-[36px] font-medium leading-[1.05] tracking-[-0.02em] sm:text-[44px]"
              >
                Pricing questions
              </h2>
              <dl className="mt-10 grid gap-x-12 gap-y-10 md:grid-cols-2">
                {faq.map((entry) => (
                  <div key={entry.question}>
                    <dt className="text-base font-medium text-foreground">{entry.question}</dt>
                    <dd className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {entry.answer}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-12 text-sm text-muted-foreground">
                Every limit, including builds, realtime and object storage, is listed in{' '}
                <Link
                  to="/docs/$slug"
                  params={{ slug: 'plans' }}
                  className="text-brand underline underline-offset-4"
                >
                  plans and pricing
                </Link>{' '}
                and{' '}
                <Link
                  to="/docs/$slug"
                  params={{ slug: 'billing' }}
                  className="text-brand underline underline-offset-4"
                >
                  billing
                </Link>
                .
              </p>
              <div className="mt-8 border-t border-border pt-6">
                <h3 className="text-sm font-medium text-foreground">
                  Compare hosting costs and free tiers
                </h3>
                <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
                  <li>
                    <Link
                      to="/articles/$slug"
                      params={{ slug: 'scale-to-zero-pricing-compared' }}
                      className="text-brand underline underline-offset-4"
                    >
                      Scale-to-zero pricing compared
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/articles/$slug"
                      params={{ slug: 'free-backend-hosting-tiers-compared' }}
                      className="text-brand underline underline-offset-4"
                    >
                      Free backend hosting tiers compared
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/articles/$slug"
                      params={{ slug: 'managed-postgres-pricing-compared' }}
                      className="text-brand underline underline-offset-4"
                    >
                      Managed Postgres pricing compared
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/research/$slug"
                      params={{ slug: PAAS_COST_MODEL_SLUG }}
                      className="text-brand underline underline-offset-4"
                    >
                      6-PaaS intermittent backend cost model
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </section>
        </main>
        <Footer />
      </div>
    </MotionConfig>
  );
}
