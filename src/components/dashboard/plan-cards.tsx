import { Check } from 'iconoir-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import type { Plan } from '@/lib/auth';
import { PLAN_CATALOG } from '@/lib/plan-catalog';

/**
 * The four plans as cards, for the signed-in account and for an organization.
 *
 * **No prices are shown here.** The API exposes the four plans and their
 * quotas but not what they cost, and the page it replaced listed invented
 * dollar figures. Quoting a number the server cannot confirm is the one thing a
 * billing screen must not do, so the page links to the published pricing.
 */
const PLANS: { id: Plan; name: string; blurb: string; includes: string[] }[] = [
  {
    id: 'free',
    name: 'Free',
    blurb: 'For trying the platform on real workloads.',
    includes: ['Scale to zero', 'Community support'],
  },
  {
    id: 'hobby',
    name: 'Hobby',
    blurb: 'For side projects that need to stay up.',
    includes: ['Custom domains', 'Log archive', 'Streaming responses'],
  },
  {
    id: 'pro',
    name: 'Pro',
    blurb: 'For teams shipping to production.',
    includes: [
      'Higher concurrency',
      'Per-route metrics',
      'CPU autoscaling',
      'Longer log retention',
    ],
  },
  {
    id: 'scale',
    name: 'Scale',
    blurb: 'Committed capacity and the longest retention.',
    includes: ['Reserved capacity', 'Highest quotas', '90-day log retention'],
  },
];

/** The managed PostgreSQL a plan includes, from the published catalog. */
function postgresIncluded(id: Plan): string[] {
  const postgres = PLAN_CATALOG.plans.find((plan) => plan.name.toLowerCase() === id)?.postgres;
  if (!postgres) return [];
  const databases = `${postgres.databases} database${postgres.databases === 1 ? '' : 's'}`;
  return [`Postgres: ${databases}, ${postgres.storageGib} GiB`];
}

export function PlanCards({
  current,
  disabled,
  onSwitch,
  currentNote,
  blurb,
  leading,
}: {
  current: Plan | undefined;
  disabled: boolean;
  onSwitch: (plan: Plan) => void;
  /** What the plan in force allows, in place of its button. */
  currentNote?: ReactNode;
  /** Who a plan is for, when the buyer is not one person. */
  blurb?: (plan: Plan) => string | undefined;
  /** Facts listed before the plan's own. */
  leading?: (plan: Plan) => string[];
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {PLANS.map((plan) => {
        const isCurrent = plan.id === current;
        return (
          <div
            key={plan.id}
            className="flex flex-col gap-4 surface rounded-[1.25rem] bg-card p-5 transition-colors"
            style={
              isCurrent
                ? { borderColor: 'color-mix(in oklab, var(--brand) 55%, transparent)' }
                : undefined
            }
          >
            <div className="flex flex-col gap-1">
              <span className="flex items-center gap-2">
                <h2 className="text-sm font-medium">{plan.name}</h2>
                {isCurrent && <span className="label-mono text-brand">current</span>}
              </span>
              <p className="text-xs text-muted-foreground">{blurb?.(plan.id) ?? plan.blurb}</p>
            </div>

            <ul className="flex flex-1 flex-col gap-1.5">
              {[...(leading?.(plan.id) ?? []), ...postgresIncluded(plan.id), ...plan.includes].map(
                (item) => (
                  <li key={item} className="flex items-start gap-2 text-xs text-muted-foreground">
                    <Check className="mt-px h-3 w-3 shrink-0 text-brand" />
                    {item}
                  </li>
                )
              )}
            </ul>

            {isCurrent && currentNote ? (
              <p className="text-xs text-muted-foreground">{currentNote}</p>
            ) : (
              <Button
                size="sm"
                variant="outline"
                className="w-full"
                disabled={disabled}
                onClick={() => onSwitch(plan.id)}
              >
                Switch to {plan.name}
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}
