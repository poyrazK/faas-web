import { createFileRoute, Link } from '@tanstack/react-router';
import { MotionConfig } from 'motion/react';
import { Nav } from '@/components/landing/nav';
import { Pricing } from '@/components/landing/pricing';
import { Footer } from '@/components/landing/footer';
import { pricingDescription, pricingFaq } from '@/lib/faq';
import { freeApiExamples } from '@/lib/compute-estimates';
import { FREE_PLAN, PLAN_CATALOG, formatPlanPrice } from '@/lib/plan-catalog';
import {
  PLAN_MEMBERS,
  allDayDatabasePlan,
  databaseHoursPerDay,
  memoryLabel,
  teamCostExamples,
  teamPlan,
  teamPlanHolds,
} from '@/lib/plan-fit';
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
      title: 'Gregale Pricing: Hobby, Pro & Scale Plans for Teams',
      description: pricingDescription(PLAN_CATALOG),
    }),
  component: PricingPage,
});

const PRO = teamPlan(PLAN_CATALOG);
const HOBBY = PLAN_CATALOG.plans.find((plan) => plan.monthly > 0)!;
const ALL_DAY = allDayDatabasePlan(PLAN_CATALOG);

/** What typical team setups cost on each paid plan when they never pause. */
function PlanFit() {
  const rows = teamCostExamples(PLAN_CATALOG);
  const caps = rows.some((row) => row.costs.some((entry) => entry.aboveStartingCap));
  return (
    <section
      id="plan-fit"
      aria-labelledby="plan-fit-title"
      className="scroll-mt-20 border-t border-border"
    >
      <div className="mx-auto grid max-w-6xl gap-9 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:py-20">
        <div>
          <h2
            id="plan-fit-title"
            className="text-balance text-4xl font-medium leading-tight tracking-tight"
          >
            Which plan fits your team?
          </h2>
          <p className="mt-5 text-base leading-relaxed">
            The more your apps run, the more a larger plan saves. The table shows what each plan
            costs when your services are busy every hour of the month.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Most services aren&apos;t that busy. About a second after a request, an idle app pauses
            and isn&apos;t billed until the next one.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Limits can decide too. {PRO.name} is the first plan with {memoryLabel(PRO.ramMb)} of
            memory per app, more than one Postgres database and requests that run up to{' '}
            {PRO.maxRequestTimeout.replace('m', ' minutes')}.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            So can your database. It sleeps when nothing uses it, and the plan sets how long it can
            be awake: about {databaseHoursPerDay(HOBBY)} hours a day on {HOBBY.name},{' '}
            {databaseHoursPerDay(PRO)} on {PRO.name} and all day on {ALL_DAY.name}. If yours is busy
            day and night, choose {ALL_DAY.name}. See{' '}
            <Link
              to="/docs/$slug"
              params={{ slug: 'postgres-usage-limits' }}
              className="text-brand underline underline-offset-4"
            >
              database limits and overage
            </Link>
            .
          </p>
        </div>
        <div>
          <table className="w-full border-collapse text-left text-sm tabular-nums">
            <caption className="pb-4 text-left text-base font-medium">
              Monthly cost with services that never pause
            </caption>
            <thead className="text-muted-foreground">
              <tr className="border-y border-border">
                <th scope="col" className="py-3 pr-2 font-normal">
                  What you run
                </th>
                {rows[0].costs.map((entry) => (
                  <th key={entry.plan} scope="col" className="py-3 pl-2 text-right font-normal">
                    {entry.plan}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.name} className="border-b border-border">
                  <th scope="row" className="py-4 pr-2 font-medium">
                    {row.name}
                    <span className="block font-normal text-muted-foreground">{row.size}</span>
                  </th>
                  {row.costs.map((entry) => (
                    <td
                      key={entry.plan}
                      className={
                        entry.best
                          ? 'py-4 pl-2 text-right font-semibold text-brand'
                          : 'py-4 pl-2 text-right text-muted-foreground'
                      }
                    >
                      {entry.cost === null ? 'Too small' : formatPlanPrice(entry.cost)}
                      {entry.aboveStartingCap ? '*' : ''}
                      {entry.best ? <span className="sr-only"> (lowest)</span> : null}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Before tax, one copy of each service, 30 days. It counts the plan and its extra compute
            only. The last row is one database at its smallest size.
            {caps ? ' * Needs a higher spend cap than the plan starts with.' : ''}
          </p>
          <p className="mt-5 text-sm">
            <Link to="/contact" className="text-brand underline underline-offset-4">
              Not sure? Talk to a founder
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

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
            <a className={link} href="/articles/free-docker-container-hosting#hosting-cost">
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
              Gregale pricing: plans for teams in production.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
              {PRO.name} costs {formatPlanPrice(PRO.monthly)} a month for up to{' '}
              {PLAN_MEMBERS[PRO.name]} people, with no charge per person. It holds{' '}
              {teamPlanHolds(PLAN_CATALOG)}.{' '}
              <a className="text-brand underline underline-offset-4" href="#plan-fit">
                See which plan fits your team
              </a>
              .
            </p>
          </header>
          <Pricing />
          <PlanFit />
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
                <h3 className="text-sm font-medium text-foreground">Compare hosting costs</h3>
                <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
                  <li>
                    <Link
                      to="/articles/$slug"
                      params={{ slug: 'team-hosting-cost-api-worker-postgres' }}
                      className="text-brand underline underline-offset-4"
                    >
                      What a team pays for an API, a worker and Postgres
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/articles/$slug"
                      params={{ slug: 'which-hosting-platforms-scale-to-zero' }}
                      className="text-brand underline underline-offset-4"
                    >
                      Which hosting platforms scale to zero
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/articles/$slug"
                      params={{ slug: 'free-docker-container-hosting' }}
                      className="text-brand underline underline-offset-4"
                    >
                      Free container hosting compared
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
          <FreeApiCompute />
        </main>
        <Footer />
      </div>
    </MotionConfig>
  );
}
