import { useState } from 'react';
import { formatPlanPrice, PLAN_CATALOG } from '@/lib/plan-catalog';

const fields = [
  ['apps', 'Deployed apps', '1', 1],
  ['ram', 'Largest app (MB of RAM)', '512', 64],
  ['databases', 'Databases before the restore', '1', 1],
  ['storage', 'Peak pooled storage (GiB)', '1', 0],
  ['appCompute', 'App GB-RAM-hours per month', '100', 0],
  ['dbCompute', 'Postgres CU-hours per month', '20', 0],
] as const;

function planFor(values: Record<string, string>, rollback: boolean) {
  const invalid = fields.find(([key, , , min]) => {
    const value = Number(values[key]);
    return (
      values[key] === '' ||
      !Number.isFinite(value) ||
      value < min ||
      (min > 0 && !Number.isSafeInteger(value))
    );
  });
  if (invalid)
    return {
      error:
        invalid[1] +
        ' must be ' +
        (invalid[3] ? 'a whole number of at least ' : 'at least ') +
        invalid[3] +
        '.',
    };

  const slots = Number(values.databases) + Number(rollback);
  const capacity = PLAN_CATALOG.plans.filter(
    (plan) =>
      plan.postgres &&
      plan.deployedApps >= Number(values.apps) &&
      plan.ramMb >= Number(values.ram) &&
      plan.postgres.databases >= slots
  );
  if (!capacity.length) {
    return {
      error:
        'No listed plan has enough app capacity, RAM or permanent database slots. Overage cannot raise those limits.',
    };
  }

  const databaseFits = capacity.filter(
    ({ postgres }) =>
      postgres &&
      postgres.storageGib >= Number(values.storage) &&
      postgres.computeCuHoursPerMonth >= Number(values.dbCompute)
  );
  const hours = Number(values.appCompute);
  const plan = databaseFits.find((p) => p.includedGbHours >= hours);
  const first = databaseFits[0];
  if (!plan || !plan.postgres) {
    return {
      error:
        'No listed plan includes all this usage. Check overage settings and spend caps before moving.',
    };
  }
  const extra = (hours - first.includedGbHours) * PLAN_CATALOG.overagePerGbHour;
  return {
    plan,
    database: plan.postgres,
    slots,
    first,
    extra,
    needsDbOverage: first !== capacity[0],
  };
}

export function MigrationCheck() {
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map(([key, , initial]) => [key, initial]))
  );
  const [rollback, setRollback] = useState(true);
  const [unsupported, setUnsupported] = useState(false);
  const result = planFor(values, rollback);
  return (
    <section
      aria-label="Migration plan estimate"
      className="my-8 rounded-2xl border border-border bg-card text-sm text-card-foreground"
    >
      <div className="p-5 sm:p-6">
        <p className="font-medium">Size an API with managed Postgres</p>
        <p className="mt-1 text-muted-foreground">
          Replace the example with account totals. Include any restored copy in peak storage. Your
          numbers stay in this browser.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {fields.map(([key, label, , min]) => (
            <label key={key}>
              {label}
              <input
                type="number"
                required
                min={min}
                step={min ? 1 : 'any'}
                value={values[key]}
                onChange={(event) => setValues({ ...values, [key]: event.target.value })}
                className="mt-1.5 block h-10 w-full rounded-lg border border-border bg-background px-3 text-base tabular-nums focus-visible:outline-brand"
              />
            </label>
          ))}
        </div>
        <label className="mt-5 flex items-start gap-2">
          <input
            type="checkbox"
            className="mt-1 accent-brand"
            checked={rollback}
            onChange={(event) => setRollback(event.target.checked)}
          />
          Reserve one permanent database slot for a coordinated rollback
        </label>
        <label className="mt-3 flex items-start gap-2">
          <input
            type="checkbox"
            className="mt-1 accent-brand"
            checked={unsupported}
            onChange={(event) => setUnsupported(event.target.checked)}
          />
          I need persistent local volumes, managed MySQL or managed MongoDB on the same host
        </label>
      </div>
      <div className="rounded-b-2xl border-t border-border bg-muted/40 p-5 sm:p-6">
        <div role="status" aria-atomic="true" className="space-y-2">
          {unsupported ? (
            <p>
              Gregale cannot host this setup as entered. Plan where to keep those services or files
              before moving.
            </p>
          ) : result.error ? (
            <p>{result.error}</p>
          ) : (
            result.plan && (
              <>
                <p className="text-lg font-medium">
                  {result.plan.name} · {formatPlanPrice(result.plan.monthly)}/month
                </p>
                <p>
                  First plan covering these inputs within the included allowances. You need{' '}
                  {result.slots} of {result.database.databases} permanent database slots
                  {rollback ? ' including the restored copy' : ''}. The plan includes{' '}
                  {result.database.storageGib} GiB, {result.database.computeCuHoursPerMonth}{' '}
                  CU-hours and {result.plan.includedGbHours} GB-RAM-hours.
                </p>
                {result.extra > 0 && result.first.monthly + result.extra < result.plan.monthly && (
                  <p>
                    {result.first.name} also has enough capacity with{' '}
                    {result.extra < 0.01 ? 'less than $0.01' : formatPlanPrice(result.extra)} in
                    additional app compute, if your spend cap permits it.
                  </p>
                )}
                {result.needsDbOverage && (
                  <p>
                    A lower tier would require Postgres overage. Check rates and your spend cap.
                  </p>
                )}
                <p className="text-muted-foreground">
                  Base price before tax. Check egress, restore history, build limits and concurrency
                  separately.
                </p>
              </>
            )
          )}
        </div>
        <a
          className="mt-3 inline-block font-medium text-brand underline underline-offset-4"
          href={
            unsupported ? '/docs/migrate-from-railway' : result.plan ? '/pricing' : '/docs/plans'
          }
        >
          {unsupported
            ? 'Review migration options'
            : result.plan
              ? 'Compare pricing and allowances'
              : 'Review plan limits and overages'}
        </a>
      </div>
    </section>
  );
}
