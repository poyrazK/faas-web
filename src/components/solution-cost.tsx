import { Link } from '@tanstack/react-router';
import { PLAN_CATALOG } from '@/lib/plan-catalog';
import { solutionCostRows, solutionCostTerms, type SolutionCost } from '@/lib/solution-cost';
import { cn } from '@/lib/utils';

const LINK =
  'text-sm font-medium text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brand';

/** What a solution costs a team, with one row for each paid plan. */
export function SolutionCostSection({ cost }: { cost: SolutionCost }) {
  return (
    <section
      id="cost"
      aria-labelledby="cost-title"
      className="mt-12 scroll-mt-28 border-t border-border pt-10"
    >
      <h2 id="cost-title" className="text-2xl font-medium tracking-tight sm:text-3xl">
        {cost.heading}
      </h2>
      <p className="mt-3 text-pretty leading-relaxed text-muted-foreground">{cost.intro}</p>
      <ul className="mt-6 divide-y divide-border overflow-hidden rounded-2xl border border-border">
        {solutionCostRows(cost, PLAN_CATALOG).map((row) => (
          <li
            key={row.plan}
            className={cn(
              'grid gap-2 p-5 sm:grid-cols-[13rem_1fr] sm:gap-6 sm:p-6',
              row.recommended && 'bg-brand/5'
            )}
          >
            <div>
              <h3 className="text-lg font-medium tracking-tight">
                {row.plan}
                {row.recommended && <span className="label-mono ml-2 text-brand">Recommended</span>}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {row.price} a month, up to {row.people} people
              </p>
            </div>
            <p className="text-sm leading-relaxed sm:text-base">{row.holds}</p>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-pretty leading-relaxed">{cost.note}</p>
      <p className="mt-3 text-pretty text-sm leading-relaxed text-muted-foreground">
        {solutionCostTerms(PLAN_CATALOG)}
      </p>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
        <Link to="/pricing" className={LINK}>
          Compare plans
        </Link>
        <Link to="/contact" className={LINK}>
          Talk to a founder
        </Link>
      </div>
    </section>
  );
}
