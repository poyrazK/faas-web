import source from '../../content/docs/plans.md?raw';
import { formatCatalogPrice, parsePlanCatalog, type CatalogPlan } from './plan-catalog-parser';

export const PLAN_CATALOG = parsePlanCatalog(source);
export const FREE_PLAN = PLAN_CATALOG.plans[0];
export const FREE_ALLOWANCE = `${FREE_PLAN.includedGbHours} GB-RAM-hours included per month on Free`;

export function formatPlanPrice(amount: number): string {
  return formatCatalogPrice(amount, PLAN_CATALOG.currency);
}

/**
 * The cheapest published plan among a capability's `plans`, for a locked page
 * to name what upgrading gets. Undefined when the account's own plan is listed
 * (the capability is off for another reason) or no listed plan is published.
 */
export function cheapestPlanWith(
  plans: readonly string[] | undefined,
  current: string | undefined
): CatalogPlan | undefined {
  if (!plans?.length || (current && plans.includes(current))) return undefined;
  return PLAN_CATALOG.plans.find((plan) => plans.includes(plan.name.toLowerCase()));
}
