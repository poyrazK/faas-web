import { describe, expect, it } from 'vitest';
import { PLAN_CATALOG } from './plan-catalog';
import {
  PLAN_AUDIENCE,
  PLAN_MEMBERS,
  allDayDatabasePlan,
  breakEvenGbHours,
  databaseHoursPerDay,
  memoryLabel,
  startingSpendCap,
  teamCostExamples,
  teamPlan,
  teamPlanHolds,
} from './plan-fit';
import account from '../../content/docs/account.md?raw';
import billing from '../../content/docs/billing.md?raw';

const [, hobby, pro, scale] = PLAN_CATALOG.plans;

describe('plan fit', () => {
  it('says who every published plan is for', () => {
    expect(Object.keys(PLAN_AUDIENCE)).toEqual(PLAN_CATALOG.plans.map((plan) => plan.name));
  });

  it('recommends a published plan with a database', () => {
    expect(teamPlan(PLAN_CATALOG)).toBe(pro);
    expect(teamPlanHolds(PLAN_CATALOG)).toBe(
      'up to 25 apps with 1 GB of memory each, 3 Postgres databases and 5 pull request previews at a time'
    );
  });

  it('matches the starting spend caps in the billing guide', () => {
    const caps = [hobby, pro, scale].map(
      (plan) => `${plan.name} $${startingSpendCap(PLAN_CATALOG, plan)}`
    );
    expect(billing.replace(/\s+/g, ' ')).toContain(`overage: ${caps.join(', ')}.`);
  });

  it('matches the member limits in the account guide', () => {
    const { Hobby, Pro, Scale } = PLAN_MEMBERS;
    expect(account.replace(/\s+/g, ' ')).toContain(
      `Hobby seats ${Hobby} members, Pro ${Pro} and Scale ${Scale}.`
    );
    expect(Object.keys(PLAN_MEMBERS)).toEqual(PLAN_CATALOG.plans.map((plan) => plan.name));
  });

  it('prices setups that never pause and marks the cheapest plan that fits', () => {
    const rows = teamCostExamples(PLAN_CATALOG);
    expect(rows.map((row) => row.costs.map((entry) => entry.cost))).toEqual([
      [18.28, 30, 99],
      [36.56, 30, 99],
      [null, 125.13, 99],
      [null, null, 99],
    ]);
    expect(rows.map((row) => row.costs.find((entry) => entry.best)?.plan)).toEqual([
      'Hobby',
      'Pro',
      'Scale',
      'Scale',
    ]);
    expect(rows.map((row) => row.costs.map((entry) => entry.aboveStartingCap))).toEqual([
      [false, false, false],
      [true, false, false],
      [false, true, false],
      [false, false, false],
    ]);
  });

  it('says how long each plan keeps a small database awake', () => {
    expect(PLAN_CATALOG.plans.map(databaseHoursPerDay)).toEqual([0, 3, 10, 24]);
    expect(allDayDatabasePlan(PLAN_CATALOG)).toBe(scale);
    // Overage ends at twice the allowance, so it cannot make Pro an all-day plan.
    const doubled = {
      ...pro,
      postgres: {
        ...pro.postgres!,
        computeCuHoursPerMonth: pro.postgres!.computeCuHoursPerMonth * 2,
      },
    };
    expect(databaseHoursPerDay(doubled)).toBeLessThan(24);
  });

  it('finds where Scale costs less than Pro', () => {
    const point = breakEvenGbHours(PLAN_CATALOG, pro, scale);
    expect(point).toBe(2380);
    expect(pro.monthly + (point - pro.includedGbHours) * PLAN_CATALOG.overagePerGbHour).toBeCloseTo(
      scale.monthly
    );
  });

  it('writes whole gigabytes as GB', () => {
    expect([512, 1024, 2048].map(memoryLabel)).toEqual(['512 MB', '1 GB', '2 GB']);
  });
});
