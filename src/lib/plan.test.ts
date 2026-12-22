import { describe, expect, it } from 'vitest';
import {
  appQuotaExceeded,
  appQuotaRemaining,
  isPaidPlan,
  memoryAllowed,
  planDefaultMemoryMb,
  residentInstancesAllowed,
  type PlanSnapshot,
} from './plan';

const free: PlanSnapshot = {
  plan: 'free',
  app_count: 1,
  limits: { ram_mb: 256, deployed_apps: 1 },
};

describe('plan capabilities', () => {
  it('starts a new app at the plan default the API applies', () => {
    expect(planDefaultMemoryMb(256)).toBe(256); // Free
    expect(planDefaultMemoryMb(512)).toBe(512); // Hobby
    expect(planDefaultMemoryMb(1024)).toBe(512); // Pro, capped
    expect(planDefaultMemoryMb(2048)).toBe(512); // Scale, capped
    expect(planDefaultMemoryMb(undefined)).toBe(128); // limits not loaded yet
    expect(planDefaultMemoryMb(0)).toBe(128);
  });

  it('recognises only non-free plans as paid', () => {
    expect(isPaidPlan('free')).toBe(false);
    expect(isPaidPlan('hobby')).toBe(true);
    expect(isPaidPlan(undefined)).toBe(false);
  });

  it('calculates app quota from the account snapshot', () => {
    expect(appQuotaRemaining(free)).toBe(0);
    expect(appQuotaExceeded(free)).toBe(true);
    expect(appQuotaRemaining({ ...free, app_count: 0 })).toBe(1);
    expect(appQuotaExceeded(null)).toBe(false);
  });

  it('checks the server-provided per-app memory ceiling', () => {
    expect(memoryAllowed(free, 128)).toBe(true);
    expect(memoryAllowed(free, 512)).toBe(false);
    // Unknown account state should not make the local designer unusable.
    expect(memoryAllowed(null, 2048)).toBe(true);
  });

  it('allows resident instances only on paid plans', () => {
    expect(residentInstancesAllowed(null)).toBe(false);
    expect(residentInstancesAllowed({ plan: 'free' })).toBe(false);
    expect(residentInstancesAllowed({ plan: 'hobby' })).toBe(true);
    expect(residentInstancesAllowed({ plan: 'pro' })).toBe(true);
    expect(residentInstancesAllowed({ plan: 'scale' })).toBe(true);
  });
});
