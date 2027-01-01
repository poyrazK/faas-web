import type { components } from '@/lib/api/schema';

type Schema = components['schemas'];
type Review = Schema['AITaskRolloutReview'];
type Metrics = Pick<
  Schema['AITaskMetrics'],
  'tasks' | 'quality_passed' | 'ai_spend_millicents' | 'provider_attempts'
>;
export type Evidence = Pick<Review, 'fallback_analysis' | 'open_calls' | 'targets'> & {
  report: { control: Metrics; candidate: Metrics };
};
type Exposure = {
  key: string;
  model: string;
  integration: string;
  control: number;
  candidate: number;
};

const count = (n: number) => Number.isSafeInteger(n) && n >= 0;

export function priceOptions({ fallback_analysis: data, report, open_calls, targets }: Evidence) {
  const incomplete = 'Price scenarios need settled calls and complete charges on both routes.';
  if (!data || open_calls !== 0) return incomplete;

  const options = new Map<string, Exposure>();
  const recorded = { control: 0, candidate: 0 };
  let preferred: string | undefined;
  for (const {
    arm,
    position,
    integration_id: integration,
    model,
    ai_spend_millicents: spend,
  } of targets) {
    if ((arm !== 'control' && arm !== 'candidate') || !count(spend)) return incomplete;
    recorded[arm] += spend;
    if (!spend) continue;
    // A price applies to the same model on the same integration in every position.
    const key = JSON.stringify([integration, model]);
    const option = options.get(key) ?? { key, integration, model, control: 0, candidate: 0 };
    option[arm] += spend;
    options.set(key, option);
    if (arm === 'candidate' && position > 1) preferred ??= key;
  }
  for (const side of ['control', 'candidate'] as const) {
    const arm = data[side];
    const groups = [arm.primary_only, arm.with_fallback, arm.unverified];
    const { tasks, quality_passed, ai_spend_millicents } = report[side];
    if (
      arm.incomplete_settlements !== 0 ||
      arm.unverified.tasks !== 0 ||
      !count(ai_spend_millicents) ||
      recorded[side] !== ai_spend_millicents ||
      groups.reduce((n, g) => n + g.recorded_millicents, 0) !== ai_spend_millicents ||
      groups.reduce((n, g) => n + g.tasks, 0) !== tasks
    )
      return incomplete;
    if (groups.some((g) => g.unreported !== 0))
      return 'Price scenarios need outcomes for all assigned tasks.';
    if (
      !count(quality_passed) ||
      !quality_passed ||
      groups.reduce((n, g) => n + g.passed, 0) !== quality_passed
    )
      return 'Price scenarios need at least one quality pass on each route.';
  }
  if (!options.size) return 'There are no recorded charges to reprice.';
  return { options: [...options.values()], preferred };
}

// Work in integer millicents and basis points until display. Cross-multiplying
// keeps the break-even test exact even with different numbers of passes.
export function priceScenario(report: Evidence['report'], exposure: Exposure, change: string) {
  if (!/^[+-]?(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(change)) return null;
  const bp = Math.round(Number(change) * 100);
  if (!Number.isSafeInteger(bp) || bp < -10000) return null;

  const p = BigInt(report.control.quality_passed);
  const q = BigInt(report.candidate.quality_passed);
  const control = BigInt(report.control.ai_spend_millicents);
  const candidate = BigInt(report.candidate.ai_spend_millicents);
  const c = BigInt(exposure.control);
  const d = BigInt(exposure.candidate);
  const gap = control * q - candidate * p;
  const slope = d * p - c * q;
  const ratio = (x: bigint, y: bigint) => Number(x) / Number(y);

  function breakEven(): number | 'always' | 'never' {
    if (slope === 0n) return gap === 0n ? 'always' : 'never';
    // A crossing below -100% would require a negative price.
    if ((gap + slope) * slope < 0n) return 'never';
    return ratio(100n * gap, slope);
  }

  function costs(delta: bigint) {
    const left = control * 10000n + c * delta;
    const right = candidate * 10000n + d * delta;
    const difference = left * q - right * p;
    return {
      control: ratio(left, p * 10000n),
      candidate: ratio(right, q * 10000n),
      savings: ratio(difference, p * q * 10000n),
      percent: left === 0n ? null : ratio(100n * difference, left * q),
    };
  }
  return { current: costs(0n), revised: costs(BigInt(bp)), breakEven: breakEven() };
}
