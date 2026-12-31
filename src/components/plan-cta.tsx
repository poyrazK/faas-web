import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { SweepLink } from '@/components/sweep-link';
import { PLAN_CATALOG, formatPlanPrice } from '@/lib/plan-catalog';
import { PLAN_MEMBERS, teamPlan, teamPlanHolds } from '@/lib/plan-fit';
import { START_CTA } from '@/lib/platform-claims';
import type { CtaPlace } from '@/lib/telemetry';
import { cn } from '@/lib/utils';

const PLAN = teamPlan(PLAN_CATALOG);
const [FREE, LOWEST] = PLAN_CATALOG.plans;

/** The close of a guide, feature or comparison: the plan a team needs, then the next step. */
export function PlanCta({
  lead,
  place,
  className,
}: {
  /** One sentence about this page, before the plan. */
  lead?: string;
  place?: CtaPlace;
  className?: string;
}) {
  const link =
    'text-sm font-medium text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brand';
  return (
    <aside
      aria-label="Plans"
      className={cn('rounded-2xl border border-border bg-muted/30 p-6 sm:p-8', className)}
    >
      <p className="text-2xl font-medium tracking-tight">Run it with your team</p>
      <p className="mt-2 max-w-2xl text-pretty leading-relaxed text-muted-foreground">
        {lead ? `${lead} ` : ''}
        In production we recommend {PLAN.name}: {formatPlanPrice(PLAN.monthly)} a month for up to{' '}
        {PLAN_MEMBERS[PLAN.name]} people, with no charge per person. It holds{' '}
        {teamPlanHolds(PLAN_CATALOG)}. {LOWEST.name} starts at {formatPlanPrice(LOWEST.monthly)},
        and you can try one app on {FREE.name}.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Button asChild variant="cta" className="h-10 rounded-full px-5">
          <SweepLink to="/signup" cta={place}>
            {START_CTA}
          </SweepLink>
        </Button>
        <Link to="/pricing" className={link}>
          Compare plans
        </Link>
        <Link to="/contact" className={link}>
          Talk to a founder
        </Link>
      </div>
    </aside>
  );
}
