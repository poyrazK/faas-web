import { formatCatalogPrice, type CatalogPlan } from './plan-catalog-parser.ts';
import { PLAN_MEMBERS } from './plan-fit.ts';

/**
 * What a solution costs a team: the plan we recommend for that problem and
 * what each paid plan means for it. Prices and seats come from the plan
 * catalog, so the text never repeats them.
 *
 * Loaded by `scripts/prerender.mjs` with plain Node: no JSX, no `?raw`.
 */
export interface SolutionCost {
  heading: string;
  /** The plan we recommend for this problem. */
  plan: string;
  intro: string;
  /** What each paid plan means for this problem, from the lowest to the highest. */
  plans: readonly { plan: string; holds: string }[];
  /** A worked example, or the limit that decides the plan. */
  note: string;
}

export interface CostCatalog {
  currency: string;
  overagePerGbHour: number;
  plans: readonly CatalogPlan[];
}

/** "Pro: $30 a month", for the link at the top of the page. */
export function recommendedPlanLabel(cost: SolutionCost, catalog: CostCatalog): string {
  const plan = catalog.plans.find((entry) => entry.name === cost.plan)!;
  return `${plan.name}: ${formatCatalogPrice(plan.monthly, catalog.currency)} a month for your team`;
}

export function solutionCostRows(cost: SolutionCost, catalog: CostCatalog) {
  return cost.plans.map(({ plan: name, holds }) => {
    const plan = catalog.plans.find((entry) => entry.name === name)!;
    return {
      plan: name,
      price: formatCatalogPrice(plan.monthly, catalog.currency),
      people: PLAN_MEMBERS[name],
      recommended: name === cost.plan,
      holds,
    };
  });
}

/** The same for every solution, so it sits under the plans. */
export function solutionCostTerms(catalog: CostCatalog): string {
  return (
    'The price covers everyone on your team and comes before tax. Team organizations are in beta. ' +
    `Compute above the plan’s amount costs ${formatCatalogPrice(catalog.overagePerGbHour, catalog.currency)} ` +
    'per GB-RAM-hour, up to a spend cap that you can change.'
  );
}

/** Markdown section matching `SolutionCostSection`. */
export function solutionCostMarkdown(
  cost: SolutionCost,
  catalog: CostCatalog,
  base: string
): string {
  return [
    `## ${cost.heading}`,
    cost.intro,
    [
      '| Plan | Price a month | People | What you get for this |',
      '|---|---|---|---|',
      ...solutionCostRows(cost, catalog).map(
        (row) =>
          `| ${row.plan}${row.recommended ? ' (recommended)' : ''} | ${row.price} | up to ${row.people} | ${row.holds} |`
      ),
    ].join('\n'),
    cost.note,
    `${solutionCostTerms(catalog)} [Compare plans](${base}/pricing).`,
  ].join('\n\n');
}
