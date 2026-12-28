import { useState, useSyncExternalStore } from 'react';
import { CopyButton } from '@/components/docs/copy-button';
import {
  encodeWorkload,
  decodeWorkload,
  estimateHosting,
  memoryOptions,
  presets,
  type Workload,
} from '@/lib/hosting-estimate';
import { exampleSeconds, freeDailyEstimate, overheadMb } from '@/lib/compute-estimates';
import { formatPlanPrice, FREE_PLAN, PLAN_CATALOG } from '@/lib/plan-catalog';

function subscribe(notify: () => void) {
  window.addEventListener('popstate', notify);
  return () => window.removeEventListener('popstate', notify);
}

const field =
  'mt-1.5 block h-10 w-full rounded-lg border border-border bg-background px-3 text-base tabular-nums focus-visible:outline-brand';
const link = 'text-brand underline underline-offset-4';
const amount = (n: number) => (n > 0 && n < 0.01 ? '<0.01' : n.toFixed(2));

export function HostingEstimate({ discord }: { discord: boolean }) {
  // Hydrate the same example as the static HTML before reading a shared estimate.
  const query = useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => ''
  );
  const shared = decodeWorkload(new URLSearchParams(query).get('estimate'));
  const initial = shared ?? (discord ? presets.Webhook : presets.API);
  return <Calculator key={encodeWorkload(initial)} initial={initial} discord={discord} />;
}

function Calculator({ initial, discord }: { initial: Workload; discord: boolean }) {
  const slug = discord
    ? 'discord-bot-interactions-endpoint-serverless'
    : 'free-docker-container-hosting';
  // A shared worker link omits HTTP fields. Seed them for the first switch to slash commands.
  const [input, setInput] = useState(() =>
    discord && initial.worker
      ? { ...initial, daily: presets.Webhook.daily, seconds: presets.Webhook.seconds }
      : initial
  );
  const result = estimateHosting(input);
  const dailyLimit =
    result && !input.worker && !input.postgres && input.memory <= FREE_PLAN.ramMb
      ? freeDailyEstimate(FREE_PLAN, input.memory, Number(input.seconds))
      : null;
  // Both 5,319 and 5,320 requests at the example rate round to 20.00.
  const nearLimit = result && Math.abs(result.usage - FREE_PLAN.includedGbHours) < 0.005;
  const update = (values: Partial<Workload>) => setInput({ ...input, ...values });
  const options = discord
    ? [
        { name: 'Slash commands', selected: !input.worker, values: { worker: false } },
        { name: 'Gateway bot', selected: input.worker, values: { worker: true } },
      ]
    : Object.entries(presets).map(([name, values]) => ({
        name,
        selected: encodeWorkload(input) === encodeWorkload(values),
        values,
      }));
  return (
    <section
      id="hosting-cost"
      aria-labelledby="hosting-cost-title"
      className="my-9 scroll-mt-24 overflow-hidden rounded-2xl border border-border bg-card text-sm text-card-foreground"
    >
      <div className="p-5 sm:p-6">
        <h2 id="hosting-cost-title" className="text-2xl font-medium tracking-tight">
          {discord
            ? 'Estimate Discord bot hosting on Gregale'
            : 'Estimate your Gregale hosting cost'}
        </h2>
        <p className="mt-1 text-muted-foreground">
          {discord
            ? 'Compare an HTTP interactions endpoint with a worker that stays connected for 30 days.'
            : 'One instance for 30 days. Start with an example, then adjust the numbers.'}
        </p>
        <div
          className="mt-5 flex flex-wrap gap-2"
          role="group"
          aria-label={discord ? 'Discord connection' : 'Workload examples'}
        >
          {options.map(({ name, selected, values }) => (
            <button
              key={name}
              type="button"
              aria-pressed={selected}
              className="rounded-full border border-border px-3.5 py-2 font-medium hover:border-brand focus-visible:outline-brand aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
              onClick={() => update(values)}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          {input.worker ? (
            <p className="self-center leading-relaxed text-muted-foreground sm:col-span-2">
              {discord
                ? 'The Gateway worker runs for all 720 hours, even with no commands. Gregale Free only supports HTTP apps.'
                : 'An always-on worker runs for all 720 hours. Choose Webhook for HTTP requests.'}
            </p>
          ) : (
            <>
              <label>
                {discord ? 'Interactions per day' : 'Requests per day'}
                <input
                  className={field}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={1000000}
                  value={input.daily}
                  onChange={(e) => update({ daily: e.target.value })}
                />
              </label>
              <label>
                Billed seconds per request
                <input
                  className={field}
                  type="number"
                  inputMode="decimal"
                  min={0.001}
                  max={30}
                  step={0.001}
                  value={input.seconds}
                  onChange={(e) => update({ seconds: e.target.value })}
                />
              </label>
            </>
          )}
          <label>
            Instance RAM
            <select
              className={field}
              value={input.memory}
              onChange={(e) => update({ memory: Number(e.target.value) })}
            >
              {memoryOptions.map((m) => (
                <option key={m} value={m}>
                  {m} MB
                </option>
              ))}
            </select>
          </label>
        </div>
        {discord && !input.worker && (
          <p className="mt-3 leading-relaxed text-muted-foreground">
            Discord needs a reply or deferral within 3 seconds, including wake time. Billed time
            also includes the delay before pausing. The default of {exampleSeconds} seconds comes
            from a{' '}
            <a className={link} href="/research/intermittent-fastapi-cost-2026-11-24">
              FastAPI test
            </a>
            . Use your own app’s billed time if available.
          </p>
        )}
        <label className="mt-4 flex items-center gap-2">
          <input
            type="checkbox"
            className="size-4 accent-brand"
            checked={input.postgres}
            onChange={(e) => update({ postgres: e.target.checked })}
          />
          Include one managed Postgres database
        </label>
      </div>
      <div className="border-t border-border bg-muted/40 p-5 sm:p-6">
        <div aria-live="polite" aria-atomic="true">
          {result ? (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-xl font-medium">{result.plan.name} plan</h3>
                <p>
                  <strong className="text-3xl font-medium tracking-tight tabular-nums">
                    {formatPlanPrice(result.total)}
                  </strong>{' '}
                  / month
                </p>
              </div>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-border" aria-hidden="true">
                <div
                  className="h-full rounded-full bg-brand"
                  style={{
                    width: Math.min(100, (100 * result.usage) / result.plan.includedGbHours) + '%',
                  }}
                />
              </div>
              <p className="mt-2 tabular-nums">
                {nearLimit ? result.usage.toFixed(4) : amount(result.usage)} of{' '}
                {result.plan.includedGbHours} included GB-RAM-hours · {amount(result.hours)} running
                hours
              </p>
              {dailyLimit !== null && (
                <p className="mt-2 leading-relaxed">
                  At {input.seconds} billed seconds per request, the Free compute allowance covers
                  up to{' '}
                  <strong className="font-medium tabular-nums">
                    {dailyLimit.toLocaleString('en-US')} requests a day
                  </strong>{' '}
                  for 30 days. This assumes evenly spaced requests and no other usage.
                </p>
              )}
              <p className="mt-2 leading-relaxed text-muted-foreground">
                {result.reasons.length
                  ? 'Free cannot cover ' + result.reasons.join(', ') + '.'
                  : 'Within Free compute limits. The app stops at the allowance.'}
                {result.extra > 0 &&
                  ' Includes ' +
                    formatPlanPrice(result.extra) +
                    ' of compute overage at ' +
                    formatPlanPrice(PLAN_CATALOG.overagePerGbHour) +
                    ' per GB-RAM-hour.'}
                {input.postgres &&
                  result.plan.postgres &&
                  ' Assumes database use within ' +
                    result.plan.postgres.storageGib +
                    ' GiB and ' +
                    result.plan.postgres.computeCuHoursPerMonth +
                    ' CU-hours.'}
              </p>
            </>
          ) : (
            <p>
              Enter 0 to 1,000,000 whole requests per day and 0.001 to 30 billed seconds per
              request, with up to three decimal places.
            </p>
          )}
        </div>
        {result && (
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
            <a
              href={
                discord && input.worker ? '#if-you-need-the-gateway' : '/pricing#free-api-compute'
              }
              className={link}
            >
              See the calculation
            </a>
            <CopyButton
              key={encodeWorkload(input)}
              label="Copy estimate link"
              className="focus-visible:ring-2 focus-visible:ring-brand"
              text={
                'https://gregale.dev/articles/' +
                slug +
                '?estimate=' +
                encodeWorkload(input) +
                '#hosting-cost'
              }
            />
          </div>
        )}
      </div>
      <details className="border-t border-border px-5 py-4 sm:px-6">
        <summary className="cursor-pointer font-medium">How the estimate works</summary>
        <p className="mt-3 leading-relaxed">
          Compute equals running hours × (configured MB + {overheadMb} MB) ÷ 1,024. The HTTP example
          uses {exampleSeconds} billed seconds per isolated request, including the delay before
          pausing, from{' '}
          <a href="/research/intermittent-fastapi-cost-2026-11-24" className={link}>
            eight measured FastAPI requests
          </a>
          . Enter your own billed time if known. Even spacing is assumed and running time is capped
          at 720 hours. Bursts can share time. Background work can keep an app awake.
        </p>
        <p className="mt-2 leading-relaxed">
          Estimate in USD before tax, assuming no other workloads or extra services. Check request
          timeouts, outbound traffic, storage, database limits and spend caps separately.{' '}
          <a className={link} href="/research/paas-intermittent-api-cost-model-2026-11-25">
            Compare published pricing models
          </a>
          .
        </p>
      </details>
    </section>
  );
}
