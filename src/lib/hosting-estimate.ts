import { encodeWorkload, exampleSeconds, monthlyCompute, type Workload } from './compute-estimates';
import { FREE_PLAN, PLAN_CATALOG } from './plan-catalog';

export { encodeWorkload, type Workload } from './compute-estimates';

export const presets = {
  Webhook: {
    worker: false,
    daily: '100',
    seconds: String(exampleSeconds),
    memory: FREE_PLAN.ramMb,
    postgres: false,
  },
  API: {
    worker: false,
    daily: '1000',
    seconds: String(exampleSeconds),
    memory: FREE_PLAN.ramMb,
    postgres: false,
  },
  'Always-on bot': {
    worker: true,
    daily: '0',
    seconds: String(exampleSeconds),
    memory: FREE_PLAN.ramMb,
    postgres: false,
  },
} satisfies Record<string, Workload>;

export const memoryOptions = PLAN_CATALOG.plans.map((p) => p.ramMb);

// One instance. Count overlapping awake intervals at most once, as if requests
// arrived evenly. For a busy service with multiple replicas use the usage report.
export function estimateHosting(input: Workload) {
  const { daily, seconds, worker, memory, postgres } = input;
  if (!memoryOptions.includes(memory)) return null;
  if (
    !worker &&
    (!/^\d{1,7}$/.test(daily) ||
      Number(daily) > 1000000 ||
      !/^\d{1,2}(\.\d{1,3})?$/.test(seconds) ||
      Number(seconds) < 0.001 ||
      Number(seconds) > 30)
  )
    return null;
  const { hours, usage } = monthlyCompute(
    memory,
    worker ? 24 * 3600 : Number(daily) * Number(seconds)
  );
  const reasons = [];
  if (worker) reasons.push('a continuously running worker');
  if (memory > FREE_PLAN.ramMb) reasons.push(memory + ' MB of RAM');
  if (postgres) reasons.push('managed Postgres');
  if (usage > FREE_PLAN.includedGbHours)
    reasons.push('more than ' + FREE_PLAN.includedGbHours + ' GB-RAM-hours');
  const plan = PLAN_CATALOG.plans.find(
    (p) => p.ramMb >= memory && (!postgres || p.postgres) && (p !== FREE_PLAN || !reasons.length)
  );
  if (!plan) return null;
  const extra = Math.max(0, usage - plan.includedGbHours) * PLAN_CATALOG.overagePerGbHour;
  return { usage, hours, plan, extra, total: plan.monthly + extra, reasons };
}

export function decodeWorkload(value: string | null) {
  if (!value || value.length > 40) return null;
  const [mode, daily, seconds, memory, db] = value.split('-');
  const input = {
    worker: mode === 'worker',
    daily,
    seconds,
    memory: Number(memory),
    postgres: db === 'pg',
  };
  if (encodeWorkload(input) !== value || !estimateHosting(input)) return null;
  return input;
}
