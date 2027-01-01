import { monthlyCompute } from './compute-estimates.ts';
import type { CatalogPlan } from './plan-catalog-parser.ts';

/**
 * Which plan fits, for the pricing page, its Markdown copy and the closing
 * box of guides. Every figure comes from the generated plan catalog. Plain
 * TypeScript: `scripts/prerender.mjs` loads it with plain Node.
 */

interface Catalog {
  overagePerGbHour: number;
  plans: CatalogPlan[];
}

/** Who each plan is for. `docs/plans` calls Pro the production tier for teams. */
export const PLAN_AUDIENCE: Record<string, string> = {
  Free: 'For a trial.',
  Hobby: 'For one product with a few small services.',
  Pro: 'For a team in production.',
  Scale: 'For many apps or heavy traffic.',
};

/** People per organization, from `docs/account`: the plan's price covers all of them. */
export const PLAN_MEMBERS: Record<string, number> = { Free: 1, Hobby: 10, Pro: 50, Scale: 200 };

/** The plan the site recommends to a team that runs in production. */
export const TEAM_PLAN = 'Pro';

export function teamPlan(catalog: Pick<Catalog, 'plans'>): CatalogPlan {
  return catalog.plans.find((plan) => plan.name === TEAM_PLAN)!;
}

/** "1 GB" reads better than "1024 MB" in a sentence. */
export function memoryLabel(mb: number): string {
  return mb >= 1024 && mb % 1024 === 0 ? `${mb / 1024} GB` : `${mb} MB`;
}

/** What the recommended plan holds, as one clause for running text. */
export function teamPlanHolds(catalog: Pick<Catalog, 'plans'>): string {
  const plan = teamPlan(catalog);
  return (
    `up to ${plan.deployedApps} apps with ${memoryLabel(plan.ramMb)} of memory each, ` +
    `${plan.postgres!.databases} Postgres databases and ${plan.previewEnvironments} pull request previews at a time`
  );
}

/** The compute an awake database uses at its smallest size, in CU. */
const DATABASE_CU = 0.25;

/** Hours a day the plan keeps one small database awake, in a month of 30 days. At most 24. */
export function databaseHoursPerDay(plan: CatalogPlan): number {
  const hours = (plan.postgres?.computeCuHoursPerMonth ?? 0) / DATABASE_CU / 30;
  return Math.min(24, Math.floor(hours));
}

/** The first plan that keeps a small database awake around the clock. */
export function allDayDatabasePlan(catalog: Pick<Catalog, 'plans'>): CatalogPlan {
  return catalog.plans.find((plan) => databaseHoursPerDay(plan) === 24)!;
}

/** A paid plan starts with a spend cap of one more allowance (docs/billing). */
export function startingSpendCap(catalog: Catalog, plan: CatalogPlan): number {
  return plan.includedGbHours * catalog.overagePerGbHour;
}

/** The monthly compute above which `higher` costs less than `lower`. */
export function breakEvenGbHours(catalog: Catalog, lower: CatalogPlan, higher: CatalogPlan) {
  return Math.round(
    lower.includedGbHours + (higher.monthly - lower.monthly) / catalog.overagePerGbHour
  );
}

const SETUPS = [
  { name: 'One API', instances: 1, memoryMb: 512 },
  { name: 'An API and a worker', instances: 2, memoryMb: 512 },
  { name: 'Four services', instances: 4, memoryMb: 1024 },
];

/** The last row of the cost table: a database in use day and night. */
const BUSY_DATABASE = { name: 'A busy database', size: 'awake all day' };

export interface PlanCost {
  plan: string;
  /** Monthly price plus extra compute, or null when one of the plan's limits is too low. */
  cost: number | null;
  /** The extra compute passes the spend cap the plan starts with. */
  aboveStartingCap: boolean;
  best: boolean;
}

/** What setups that never pause cost on each paid plan: the most they can use. */
export function teamCostExamples(catalog: Catalog) {
  const paid = catalog.plans.filter((plan) => plan.monthly > 0);
  const services = SETUPS.map((setup) => {
    const gbHours = monthlyCompute(setup.memoryMb, 24 * 3600).usage * setup.instances;
    const costs = paid.map((plan): PlanCost => {
      const fits = setup.memoryMb <= plan.ramMb && setup.instances <= plan.deployedApps;
      const extra = Math.max(0, gbHours - plan.includedGbHours) * catalog.overagePerGbHour;
      return {
        plan: plan.name,
        cost: fits ? Math.round((plan.monthly + extra) * 100) / 100 : null,
        aboveStartingCap: fits && extra > startingSpendCap(catalog, plan),
        best: false,
      };
    });
    return {
      name: setup.name,
      size: `${memoryLabel(setup.memoryMb)}${setup.instances > 1 ? ' each' : ''}`,
      costs,
    };
  });
  // Database overage ends at twice the allowance, which is still too little on Pro.
  const database = {
    ...BUSY_DATABASE,
    costs: paid.map((plan): PlanCost => ({
      plan: plan.name,
      cost: databaseHoursPerDay(plan) === 24 ? plan.monthly : null,
      aboveStartingCap: false,
      best: false,
    })),
  };
  const rows = [...services, database];
  for (const { costs } of rows) {
    const lowest = Math.min(...costs.flatMap(({ cost }) => (cost === null ? [] : [cost])));
    for (const entry of costs) entry.best = entry.cost === lowest;
  }
  return rows;
}
