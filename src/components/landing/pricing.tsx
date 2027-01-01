import { useReducedMotion } from './use-reduced-motion';
import { Link } from '@tanstack/react-router';
import { useRef } from 'react';
import { motion, useInView } from 'motion/react';
import { Button } from '@/components/ui/button';
import { SweepLink } from '@/components/sweep-link';
import { FREE_PLAN, PLAN_CATALOG, formatPlanPrice } from '@/lib/plan-catalog';
import { PLAN_AUDIENCE, PLAN_MEMBERS, TEAM_PLAN, databaseHoursPerDay } from '@/lib/plan-fit';
import type { CatalogPlan } from '@/lib/plan-catalog-parser';
import { EASE, Reveal } from './reveal';
import { SteppedBars } from './shaders/stepped-bars';

const PAID_PLANS = PLAN_CATALOG.plans.filter((plan) => plan.monthly > 0);

function PlanColumn({ plan, index }: { plan: CatalogPlan; index: number }) {
  const reduced = useReducedMotion();
  return (
    <motion.article
      aria-label={plan.name}
      initial={reduced ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.55, delay: index * 0.06, ease: EASE }}
      className="flex flex-col bg-card px-5 pb-6 pt-6"
    >
      <h3 className="text-sm font-medium text-foreground">{plan.name}</h3>
      <p className="mt-1 min-h-10 text-sm text-muted-foreground">{PLAN_AUDIENCE[plan.name]}</p>
      <div className="mt-4 flex min-h-14 items-start gap-2">
        <span className="text-4xl font-semibold tracking-tight text-foreground">
          {formatPlanPrice(plan.monthly)}
        </span>
        <span className="label-mono mt-1.5 max-w-20 text-muted-foreground">/ month</span>
      </div>
      {/* A new account lands on the plans page, not in the first-deploy setup. */}
      <Button
        asChild
        variant={plan.name === TEAM_PLAN ? 'cta' : 'outline'}
        className="mt-2 h-10 w-full rounded-full"
      >
        <SweepLink to="/signup" search={{ next: '/dashboard/plans' }} cta="pricing">
          Choose {plan.name}
        </SweepLink>
      </Button>
      <div
        aria-hidden
        className="mt-6 h-[3px] w-full"
        style={{
          background: `linear-gradient(90deg, var(--mint-${4 + index}), var(--mint-${7 + index}))`,
        }}
      />
      <dl className="mt-5 flex flex-col gap-3 text-sm">
        {Object.entries({
          'Team members': PLAN_MEMBERS[plan.name],
          'Deployed apps': plan.deployedApps,
          'PR preview environments': plan.previewEnvironments,
          'Developer apps': plan.developerApps,
          'Concurrent instances / app': plan.concurrentInstances,
          'RAM / app': `${plan.ramMb} MB`,
          'Included GB-RAM-hours': plan.includedGbHours,
          'Postgres databases': plan.postgres?.databases ?? '—',
          'Database awake / day': plan.postgres ? `${databaseHoursPerDay(plan)} hours` : '—',
          'Postgres storage': plan.postgres ? `${plan.postgres.storageGib} GiB` : '—',
          'App traffic / month': `${plan.appEgressGib.toLocaleString('en-US')} GiB`,
          'App layer': `${plan.appLayerMb} MB`,
          'Idle timeout': plan.idleTimeout,
          'Max request timeout': plan.maxRequestTimeout,
        }).map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="shrink-0 font-medium text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
    </motion.article>
  );
}

function PlanRisers() {
  const reduced = useReducedMotion();
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-full hidden h-14 xl:block"
    >
      {PAID_PLANS.slice(1).map((plan, index) => (
        <motion.div
          key={plan.name}
          className="absolute bottom-0 w-px origin-bottom"
          style={{
            left: `${((index + 1) / PAID_PLANS.length) * 100}%`,
            height: '100%',
            background: 'linear-gradient(to bottom, transparent, var(--border))',
          }}
          initial={reduced ? false : { scaleY: 0 }}
          whileInView={{ scaleY: 1 }}
          viewport={{ once: true, amount: 0.6 }}
          transition={{ duration: 0.5, delay: 0.1 + index * 0.08, ease: EASE }}
        />
      ))}
    </div>
  );
}

export function Pricing() {
  // SteppedBars compiles a WebGL program on mount, even when it is offscreen.
  const bars = useRef<HTMLDivElement>(null);
  const nearPricing = useInView(bars, { once: true, margin: '300px' });
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="relative scroll-mt-24">
      <div className="mx-auto max-w-6xl px-4 pb-24 pt-0 sm:px-6">
        <div className="relative">
          <PlanRisers />
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            {/* Thirds, so the bars line up with the plan columns below. */}
            <div className="grid lg:grid-cols-3">
              <div className="flex flex-col justify-center px-6 py-8 sm:px-10 lg:px-8 lg:py-12">
                <Reveal y={12}>
                  <h2
                    id="pricing-title"
                    className="text-balance text-4xl font-semibold leading-[1.08] tracking-[-0.02em] text-foreground sm:text-5xl"
                  >
                    Plans and pricing
                  </h2>
                  <p className="mt-4 max-w-sm text-base leading-relaxed text-muted-foreground">
                    One monthly price for the whole team, with compute, Postgres and pull request
                    previews included. We recommend {TEAM_PLAN} for a team in production.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-2">
                    <Button asChild variant="outline" className="h-10 rounded-full px-5">
                      <Link to="/contact">Talk to a founder</Link>
                    </Button>
                  </div>
                </Reveal>
              </div>
              <div ref={bars} className="h-40 sm:h-48 lg:col-span-2 lg:h-full" aria-hidden>
                {nearPricing && <SteppedBars className="h-full w-full" />}
              </div>
            </div>
            <div className="grid gap-px border-t border-border bg-border md:grid-cols-3">
              {PAID_PLANS.map((plan, index) => (
                <PlanColumn key={plan.name} plan={plan} index={index} />
              ))}
            </div>
            <article
              aria-label={FREE_PLAN.name}
              className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-border px-5 py-5 text-sm"
            >
              <p className="max-w-3xl text-pretty leading-relaxed text-muted-foreground">
                <span className="font-medium text-foreground">
                  {FREE_PLAN.name}, {formatPlanPrice(FREE_PLAN.monthly)}.
                </span>{' '}
                {PLAN_AUDIENCE[FREE_PLAN.name]} One app with {FREE_PLAN.ramMb} MB of memory and{' '}
                {FREE_PLAN.includedGbHours} GB-RAM-hours a month. It stops there instead of billing
                you.{' '}
                <a
                  href="/pricing#free-api-compute"
                  className="text-brand underline underline-offset-4"
                >
                  See what fits
                </a>
              </p>
              <SweepLink
                to="/signup"
                cta="pricing"
                className="font-medium text-brand underline-offset-4 hover:underline"
              >
                Try it on {FREE_PLAN.name}
              </SweepLink>
            </article>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-start justify-between gap-3 text-sm leading-relaxed">
          <p className="max-w-2xl text-muted-foreground">
            Prices are in USD per month before tax. Compute past the included amount costs{' '}
            {formatPlanPrice(PLAN_CATALOG.overagePerGbHour)} per GB-RAM-hour, up to your spend cap.
            Database hours are for one small database. Several databases share them.
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <Link
              to="/docs/$slug"
              params={{ slug: 'plans' }}
              className="text-brand underline underline-offset-4"
            >
              Plan limits and billing details
            </Link>
            <Link to="/dashboard/plans" className="text-brand underline underline-offset-4">
              Change plan in the console
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
