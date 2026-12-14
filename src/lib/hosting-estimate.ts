import { FREE_PLAN, PLAN_CATALOG } from './plan-catalog';

export type Workload = {
  worker: boolean;
  daily: string;
  seconds: string;
  memory: number;
  postgres: boolean;
};

export const presets = {
  Webhook: { worker: false, daily: '100', seconds: '1.75', memory: 256, postgres: false },
  API: { worker: false, daily: '1000', seconds: '1.75', memory: 256, postgres: false },
  'Always-on bot': { worker: true, daily: '0', seconds: '1.75', memory: 256, postgres: false },
} satisfies Record<string, Workload>;

export const memoryOptions = PLAN_CATALOG.plans.map((p) => p.ramMb);
export const overheadMb = 8;
const hoursInMonth = 30 * 24;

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
  const hours = worker
    ? hoursInMonth
    : Math.min(hoursInMonth, (Number(daily) * 30 * Number(seconds)) / 3600);
  const usage = ((memory + overheadMb) * hours) / 1024;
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

// Only the bounded calculator inputs belong in shared links.
export function encodeWorkload(input: Workload) {
  return [
    input.worker ? 'worker' : 'http',
    input.worker ? '0' : input.daily,
    input.worker ? '0' : input.seconds,
    input.memory,
    input.postgres ? 'pg' : 'app',
  ].join('-');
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
