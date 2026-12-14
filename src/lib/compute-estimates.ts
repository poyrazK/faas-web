import type { CatalogPlan } from './plan-catalog-parser.ts';

// Plain TypeScript so the browser calculator and the Node prerender share the math.
// api.BillableRAMMB adds one overhead per instance. This model has no sidecars.
export const overheadMb = 8;
export const estimateDays = 30;
export const exampleSeconds = 1.75; // Eight isolated requests in the FastAPI study.
const secondsPerHour = 3600;
const secondsPerDay = 24 * secondsPerHour;

export function monthlyCompute(memoryMb: number, runningSecondsPerDay: number) {
  const seconds = estimateDays * Math.min(runningSecondsPerDay, secondsPerDay);
  return {
    hours: seconds / secondsPerHour,
    usage: (seconds * (memoryMb + overheadMb)) / (1024 * secondsPerHour),
  };
}

// A workload estimate, never an enforced request count. Round down only after
// calculating the full month's budget in MB-seconds.
export function freeDailyEstimate(free: CatalogPlan, memoryMb: number, billedSeconds: number) {
  const allowedSeconds = (free.includedGbHours * 1024 * secondsPerHour) / (memoryMb + overheadMb);
  if (allowedSeconds >= estimateDays * secondsPerDay) return null;
  return Math.floor(allowedSeconds / (estimateDays * billedSeconds));
}

export function freeApiExamples(free: CatalogPlan) {
  const meteredMb = free.ramMb + overheadMb;
  return {
    days: estimateDays,
    configuredMb: free.ramMb,
    overheadMb,
    meteredMb,
    billedSecondsPerRequest: exampleSeconds,
    includedGbRamHours: free.includedGbHours,
    maxDailyRequestsAtExampleRate: freeDailyEstimate(free, free.ramMb, exampleSeconds),
    formula: 'GB-RAM-hours = running hours × (configured MB + overhead MB) ÷ 1,024',
    assumptions:
      'One HTTP instance with evenly spaced requests, no sidecars, no database and no other usage. The estimate covers compute only.',
    examples: [1000, 5400, 6000].map((requestsPerDay) => {
      const { hours, usage } = monthlyCompute(free.ramMb, requestsPerDay * exampleSeconds);
      const estimate = encodeWorkload({
        worker: false,
        daily: String(requestsPerDay),
        seconds: String(exampleSeconds),
        memory: free.ramMb,
        postgres: false,
      });
      return {
        requestsPerDay,
        calculatorPath:
          '/articles/free-backend-hosting-tiers-compared?estimate=' + estimate + '#hosting-cost',
        runningHours: hours,
        gbRamHours: usage,
        withinFreeCompute: usage <= free.includedGbHours,
      };
    }),
  };
}

export type Workload = {
  worker: boolean;
  daily: string;
  seconds: string;
  memory: number;
  postgres: boolean;
};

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
