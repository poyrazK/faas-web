import { Timestamp } from '@/components/ui/timestamp';
import { useAppInstances } from '@/lib/api/queries';
import type { components } from '@/lib/api/schema';

type ResourceSample = components['schemas']['AppInstanceResources'];

const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 });

function memoryLoad(sample: ResourceSample) {
  return sample.memory_limit_mb ? sample.memory_mb / sample.memory_limit_mb : -1;
}

export function AppResourceUsage({ slug }: { slug: string }) {
  const query = useAppInstances(slug, { resources: true });
  const active = (query.data ?? []).filter(
    ({ state }) => state === 'running' || state === 'draining'
  );
  const reporting = active.flatMap((instance) => (instance.resources ? [instance.resources] : []));
  // One loaded replica can run out of memory while the app-wide average is low.
  reporting.sort((a, b) => memoryLoad(b) - memoryLoad(a) || b.memory_mb - a.memory_mb);
  const busiest = reporting[0];

  let message: string | undefined;
  if (query.error || query.isPaused) message = 'Resource usage is temporarily unavailable.';
  else if (query.isPending) message = 'Loading resource usage…';
  else if (active.length === 0) message = 'No running replicas.';
  else if (!busiest) message = 'No recent samples from running replicas.';

  return (
    <section
      aria-labelledby="app-resource-usage"
      className="min-w-0 surface rounded-[1.25rem] bg-card p-5 sm:p-6"
    >
      <h2 id="app-resource-usage" className="text-sm font-medium">
        Resource usage
      </h2>
      {message ? (
        <p className="mt-2 text-sm text-muted-foreground">{message}</p>
      ) : (
        busiest && (
          <>
            <div className="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <p>
                {active.length > 1 ? 'Busiest reporting replica · ' : ''}
                {reporting.length} of {active.length} reporting
              </p>
              <p>
                Sampled <Timestamp value={busiest.sampled_at} />
              </p>
            </div>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2 sm:gap-6">
              <div>
                <dt className="text-xs text-muted-foreground">Memory</dt>
                <MemoryReading sample={busiest} />
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Recent CPU peak</dt>
                <dd className="mt-1 text-xl font-medium tabular-nums">
                  {busiest.cpu_peak_cores === undefined ? (
                    <span className="text-sm font-normal text-muted-foreground">
                      No recent CPU sample
                    </span>
                  ) : (
                    `${number.format(busiest.cpu_peak_cores)} ${busiest.cpu_peak_cores === 1 ? 'core' : 'cores'}`
                  )}
                </dd>
              </div>
            </dl>
          </>
        )
      )}
    </section>
  );
}

function MemoryReading({ sample }: { sample: ResourceSample }) {
  const used = number.format(sample.memory_mb);
  const limit = sample.memory_limit_mb;
  if (!limit) {
    return (
      <dd className="mt-1 text-xl font-medium tabular-nums">
        {used} MiB{' '}
        <span className="text-xs font-normal text-muted-foreground">Limit unavailable</span>
      </dd>
    );
  }
  const percent = Math.round(memoryLoad(sample) * 100);
  const cap = number.format(limit);

  return (
    <dd className="mt-1">
      <p className="text-xl font-medium tabular-nums">
        {used} / {cap} MiB <span className="text-muted-foreground">· {percent}%</span>
      </p>
      <div
        role="meter"
        aria-label="Memory used"
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={Math.min(sample.memory_mb, limit)}
        aria-valuetext={`${used} of ${cap} MiB used, ${percent}%`}
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <div
          className={`h-full rounded-full ${percent >= 90 ? 'bg-[color:var(--status-warning)]' : 'bg-brand'}`}
          style={{ width: `${Math.min(memoryLoad(sample) * 100, 100)}%` }}
        />
      </div>
    </dd>
  );
}
