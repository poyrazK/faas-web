import { useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/field';
import { Panel } from '@/components/dashboard/primitives';
import { useApps } from '@/lib/api/queries';
import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Schemas = components['schemas'];
type Props = { accountId: string; routes: Schemas['OutboundAIRoute'][] };
type Metrics = Schemas['AITaskMetrics'];
const studies = '/v1/apps/{slug}/ai-task-studies';
const detail = '/v1/apps/{slug}/ai-task-studies/{study}';
const field = 'flex min-w-0 flex-col gap-1.5 text-sm font-medium';
const note = 'text-sm text-muted-foreground';
const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 5,
});
const money = (v: number | null) => (v === null ? '—' : usd.format(v / 100000));
const percent = (v: number | null) => (v === null ? '—' : v.toFixed(1) + '%');
const latency = (v: number | null) => (v === null ? '—' : v.toLocaleString() + ' ms');

export function TaskOutcomes({ accountId, routes }: Props) {
  const [open, setOpen] = useState(false);
  const [choice, choose] = useState('');
  const apps = useApps({ enabled: open }, accountId);
  const slug = apps.data?.find((a) => a.slug === choice)?.slug ?? apps.data?.[0]?.slug;
  return (
    <Panel
      title="Task outcomes"
      actions={
        <Button size="sm" variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Close report' : 'Compare task outcomes'}
        </Button>
      }
    >
      <p className={note}>
        Compare AI spend per completed task, including failed tasks and fallback calls.
      </p>
      {open &&
        (apps.isError ? (
          <p role="alert">Apps unavailable.</p>
        ) : apps.isPending ? (
          <p role="status">Loading apps…</p>
        ) : !slug ? (
          <p>Create an app to start measuring tasks.</p>
        ) : (
          <div className="mt-4 space-y-4">
            <label className={field}>
              App
              <Select value={slug} onChange={(e) => choose(e.target.value)}>
                {apps.data.map((a) => (
                  <option key={a.id} value={a.slug}>
                    {a.slug}
                  </option>
                ))}
              </Select>
            </label>
            <Studies key={slug} accountId={accountId} slug={slug} routes={routes} />
          </div>
        ))}
    </Panel>
  );
}

function Studies({ accountId, slug, routes }: Props & { slug: string }) {
  const [choice, choose] = useState('');
  const [creating, setCreating] = useState(false);
  const params = { path: { slug } };
  const key = ['ai-task-studies', accountId, slug];
  const list = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => unwrap(api.GET(studies, { params, signal })),
    retry: false,
  });
  const current = list.data?.items.find((s) => s.id === choice) ?? list.data?.items[0];
  const study = current?.id ?? '';
  const report = useQuery({
    queryKey: [...key, study],
    enabled: Boolean(study) && !creating && !list.isError,
    queryFn: ({ signal }) => unwrap(api.GET(detail, { params: { path: { slug, study } }, signal })),
    retry: false,
  });
  const create = useMutation({
    mutationFn: (body: Schemas['AITaskConfig']) => unwrap(api.POST(studies, { params, body })),
    onSuccess: async (result) => {
      choose(result.id);
      await list.refetch();
      setCreating(false);
    },
  });
  if (list.isError) return <p role="alert">Task reports are unavailable for this app.</p>;
  if (list.isPending) return <p role="status">Loading studies…</p>;
  const newStudy = creating || !current;
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    create.mutate({
      task_type: String(form.get('task_type')),
      control_route: String(form.get('control_route')),
      candidate_route: String(form.get('candidate_route')),
      min_quality_percent: Number(form.get('quality')),
      min_completion_percent: Number(form.get('completion')),
      max_p95_ms: Number(form.get('latency')),
      deadline_minutes: Number(form.get('deadline')),
    });
  }
  return (
    <>
      {current && (
        <div className="flex flex-wrap items-end gap-3">
          <label className={field + ' flex-1'}>
            Study
            <Select disabled={newStudy} value={study} onChange={(e) => choose(e.target.value)}>
              {list.data.items.map((s) => (
                <option value={s.id} key={s.id}>
                  {s.task_type} · {s.id.slice(0, 8)}
                </option>
              ))}
            </Select>
          </label>
          {!newStudy && (
            <Button
              size="sm"
              variant="outline"
              disabled={report.isFetching}
              onClick={() => void report.refetch()}
            >
              Refresh report
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            disabled={create.isPending}
            onClick={() => {
              create.reset();
              setCreating(!creating);
            }}
          >
            {creating ? 'Cancel' : 'New study'}
          </Button>
        </div>
      )}
      {newStudy ? (
        routes.length < 2 ? (
          <p>Bind two compatible routes to this app to create a study.</p>
        ) : (
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={submit}>
            <label className={field + ' sm:col-span-2'}>
              Task type
              <Input
                required
                pattern="[a-z][a-z0-9_\-]{0,47}"
                maxLength={48}
                name="task_type"
                placeholder="support_resolution"
              />
            </label>
            {(['Control', 'Candidate'] as const).map((label, i) => (
              <label key={label} className={field}>
                {label} route
                <Select required name={label.toLowerCase() + '_route'} defaultValue={routes[i]?.id}>
                  {routes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </Select>
              </label>
            ))}
            <label className={field}>
              Minimum completion (%)
              <Input name="completion" type="number" min={1} max={100} required defaultValue={80} />
            </label>
            <label className={field}>
              Minimum quality (%)
              <Input name="quality" type="number" min={1} max={100} required defaultValue={90} />
            </label>
            <label className={field}>
              Maximum p95 completion time (ms)
              <Input
                name="latency"
                type="number"
                min={1}
                max={604800000}
                required
                defaultValue={30000}
              />
            </label>
            <label className={field}>
              Mark missing after (minutes)
              <Input name="deadline" type="number" min={1} max={10080} required defaultValue={60} />
            </label>
            <p className={note + ' sm:col-span-2'}>
              The app requests an assignment before each task. Creating a study leaves live traffic
              unchanged.
            </p>
            {create.isError && (
              <p role="alert" className="sm:col-span-2">
                Check write access, thresholds and two distinct routes with matching formats and app
                bindings.
              </p>
            )}
            <Button disabled={create.isPending} type="submit">
              {create.isPending ? 'Creating…' : 'Create study'}
            </Button>
          </form>
        )
      ) : report.isError ? (
        <p role="alert">Could not load this study.</p>
      ) : report.data ? (
        <Results key={study} report={report.data} routes={routes} slug={slug} />
      ) : (
        <p role="status">Loading report…</p>
      )}
    </>
  );
}

const reasons: Record<string, string> = {
  route_mismatch: 'A route changed or a task used another route.',
  insufficient_sample: 'Each arm needs 50 tasks and 10 completions.',
  pending_tasks: 'Some tasks are still pending.',
  low_coverage: 'Outcome coverage is below 95%.',
  incomplete_spend: 'Some tasks lack settled calls or reliable prices.',
  unbalanced_traffic: 'The traffic split or time windows are not comparable.',
  completion_threshold: 'Completion is below the required confidence threshold.',
  quality_threshold: 'Quality is below the required confidence threshold.',
  latency_threshold: 'The candidate exceeds the p95 time limit.',
  savings_not_established: 'The results do not show a clear cost saving.',
};
function Results({
  report,
  routes,
  slug,
}: {
  slug: string;
  report: Schemas['AITaskReport'];
  routes: Props['routes'];
}) {
  const { study, control, candidate, recommendation: d } = report;
  const route = (id: string) => routes.find((r) => r.id === id)?.name ?? id;
  const [dimension, select] = useState('model');
  const [view, setView] = useState('Overview');
  const columns = view === 'Outcomes' ? outcomes : view === 'Traffic' ? traffic : overview;
  const [count, show] = useState(20);
  const groups = report.groups.filter((g) => g.dimension === dimension);
  return (
    <div className="space-y-4">
      <p className={note + ' break-all'}>
        Study ID <code>{study.id}</code> · Updated {new Date(report.as_of).toLocaleString()}
      </p>
      <div className="space-y-2 rounded-lg border p-4">
        <h3 className="font-medium">
          {d.action === 'suggest_candidate'
            ? 'Consider ' + route(study.candidate_route)
            : 'Keep the control route'}
        </h3>
        <p className={note}>
          Minimum completion {study.min_completion_percent}% · Minimum quality{' '}
          {study.min_quality_percent}% · p95 limit {latency(study.max_p95_ms)}
        </p>
        {d.estimated_savings_millicents_per_completion !== null && (
          <p>
            Estimated AI savings per completion{' '}
            {money(d.estimated_savings_millicents_per_completion)} · Approximate 95% interval{' '}
            {money(d.lower_95_millicents)} to {money(d.upper_95_millicents)}
          </p>
        )}
        {d.reasons.length > 0 && (
          <ul className={note + ' list-disc pl-4'}>
            {d.reasons.map((r) => (
              <li key={r}>{reasons[r] ?? r}</li>
            ))}
          </ul>
        )}
      </div>
      {control.tasks + candidate.tasks === 0 ? (
        <p className={note}>
          Start each task with a fresh UUID using{' '}
          <code className="break-all">
            PUT /v1/apps/{slug}/ai-task-studies/{study.id}/tasks/{'{uuid}'}
          </code>
          . Send its trace as X-Gregale-AI-Trace on every call, then PUT the result to the task’s
          /outcome endpoint.
        </p>
      ) : (
        <>
          <div role="group" aria-label="Report metrics" className="flex gap-2">
            {['Overview', 'Outcomes', 'Traffic'].map((mode) => (
              <Button
                size="sm"
                key={mode}
                variant={view === mode ? 'default' : 'outline'}
                aria-pressed={view === mode}
                onClick={() => setView(mode)}
              >
                {mode}
              </Button>
            ))}
          </div>
          <MetricsTable
            columns={columns}
            caption="Assigned routes"
            rows={[
              { label: 'Control · ' + route(study.control_route), data: control },
              { label: 'Candidate · ' + route(study.candidate_route), data: candidate },
            ]}
          />
          <label className={field}>
            Breakdown
            <Select
              value={dimension}
              onChange={(e) => {
                select(e.target.value);
                show(20);
              }}
            >
              <option value="model">Model</option>
              <option value="prompt_version">Prompt version</option>
              <option value="deployment">Deployment</option>
            </Select>
          </label>
          <p className={note}>
            Each task is grouped by its first call. Coverage is the share of tasks with a reported
            outcome. Unreported tasks become missing after {study.deadline_minutes} minutes.
          </p>
          <MetricsTable
            columns={columns}
            caption={'Tasks by ' + dimension.replace('_', ' ')}
            rows={groups.slice(0, count).map((g) => ({ label: g.arm + ' · ' + g.value, data: g }))}
          />
          {count < groups.length && (
            <Button variant="outline" onClick={() => show(count + 20)}>
              Show more
            </Button>
          )}
        </>
      )}
    </div>
  );
}

type MetricColumn = { name: string; read: (m: Metrics) => string | number };
const overview: MetricColumn[] = [
  { name: 'AI cost / completion', read: (m) => money(m.ai_millicents_per_completion) },
  { name: 'AI spend', read: (m) => money(m.ai_spend_millicents) },
  { name: 'Completed', read: (m) => m.completed + ' / ' + m.tasks },
  { name: 'Completion', read: (m) => percent(m.completion_percent) },
  { name: 'Quality', read: (m) => percent(m.quality_percent) },
  { name: 'p95 time', read: (m) => latency(m.p95_completion_ms) },
  { name: 'Coverage', read: (m) => percent(m.outcome_coverage_percent) },
];
const outcomes: MetricColumn[] = [
  { name: 'Tasks', read: (m) => m.tasks },
  { name: 'Completed', read: (m) => m.completed },
  { name: 'Passed quality', read: (m) => m.quality_passed },
  { name: 'Failed', read: (m) => m.failed },
  { name: 'Pending', read: (m) => m.pending },
  { name: 'Missing', read: (m) => m.missing },
  { name: 'Median time', read: (m) => latency(m.p50_completion_ms) },
  { name: 'p95 time', read: (m) => latency(m.p95_completion_ms) },
];
const traffic: MetricColumn[] = [
  { name: 'Calls', read: (m) => m.gateway_calls },
  { name: 'Attempts', read: (m) => m.provider_attempts },
  { name: 'Failed calls', read: (m) => m.failed_calls },
  { name: 'Unpriced or estimated', read: (m) => m.uncertain_spend_tasks },
  { name: 'Without calls', read: (m) => m.without_calls },
  { name: 'Off route', read: (m) => m.off_route_tasks },
];

function MetricsTable({
  rows,
  columns,
  caption,
}: {
  rows: { label: string; data: Metrics }[];
  columns: MetricColumn[];
  caption: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full whitespace-nowrap text-right text-sm tabular-nums">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th className="px-3 py-2 text-left font-medium" scope="col">
              Group
            </th>
            {columns.map(({ name }) => (
              <th className="px-3 py-2 font-medium" key={name} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label, data }) => (
            <tr key={label} className="border-t">
              <th
                scope="row"
                className="max-w-60 whitespace-normal break-words p-3 text-left font-medium"
              >
                {label}
              </th>
              {columns.map(({ name, read }) => (
                <td className="p-3" key={name}>
                  {read(data)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
