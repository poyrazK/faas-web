import type { Account, Plan } from './auth';

export type PlanSnapshot = Pick<Account, 'plan' | 'app_count'> & {
  limits: Pick<Account['limits'], 'ram_mb' | 'deployed_apps'>;
};

/** Paid-only capabilities are currently enabled for every non-free plan. */
export function isPaidPlan(plan: Plan | null | undefined): boolean {
  return plan !== null && plan !== undefined && plan !== 'free';
}

export function appQuotaRemaining(account: PlanSnapshot | null): number | null {
  if (!account) return null;
  return Math.max(0, account.limits.deployed_apps - account.app_count);
}

export function appQuotaExceeded(account: PlanSnapshot | null): boolean {
  return account !== null && account.app_count >= account.limits.deployed_apps;
}

/** The API's cap on a new app's default RAM (StandaloneAppDefaultMaxRAMMB). */
export const STANDALONE_APP_DEFAULT_MAX_RAM_MB = 512;

/** The smallest per-app RAM the API accepts (AppMinRAMMB). */
export const APP_MIN_RAM_MB = 128;

/**
 * The RAM a new app starts with: the plan's per-app RAM, capped at 512 MB.
 * It is the default the API applies when a create request omits ram_mb
 * (StandaloneAppDefaultRAMMB in pkg/api/limits.go), so Free starts at
 * 256 MB and every other plan at 512 MB. Without plan limits yet, it falls
 * back to the platform floor, which every plan allows.
 */
export function planDefaultMemoryMb(planRamMb: number | null | undefined): number {
  if (!planRamMb || planRamMb < APP_MIN_RAM_MB) return APP_MIN_RAM_MB;
  return Math.min(planRamMb, STANDALONE_APP_DEFAULT_MAX_RAM_MB);
}

export function memoryAllowed(account: PlanSnapshot | null, memoryMb: number): boolean {
  return account === null || memoryMb <= account.limits.ram_mb;
}

export function residentInstancesAllowed(account: Pick<Account, 'plan'> | null): boolean {
  return account !== null && isPaidPlan(account.plan);
}
