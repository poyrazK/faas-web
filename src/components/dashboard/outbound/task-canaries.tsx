import { useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/field';
import { Panel } from '@/components/dashboard/primitives';
import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { useApps } from '@/lib/api/queries';
import { AgentTrials } from './agent-trials';
import { FallbackAnalysis } from './fallback-analysis';
import { QualityCost, QualityProjection } from './quality-cost';

type Schema = components['schemas'];
type Review = Schema['AITaskRolloutReview'];
type Config = Schema['AITaskRolloutConfig'];
type LaunchRequest = Schema['AITaskRolloutLaunch'];
type Options = Schema['AITaskRolloutList'];
type Routes = Schema['OutboundAIRoute'][];
const path = '/v1/apps/{slug}/ai-rollouts';
const field = 'flex min-w-0 flex-col gap-1.5 text-sm font-medium';
const muted = 'text-sm text-muted-foreground';
const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 5,
});
const amount = (v: number | null) => (v === null ? '—' : usd.format(v / 100000));
const percent = (v: number | null) => (v === null ? '—' : v.toFixed(1) + '%');
const when = (v: string) => new Date(v).toLocaleString();

export function TaskCanaries({ accountId, routes }: { accountId: string; routes: Routes }) {
  const [open, setOpen] = useState(false);
  const [selected, select] = useState('');
  const apps = useApps({ enabled: open }, accountId);
  const slug = apps.data?.find((a) => a.slug === selected)?.slug ?? apps.data?.[0]?.slug;
  return (
    <Panel
      title="Task canaries"
      actions={
        <Button size="sm" variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Close canaries' : 'Review task canaries'}
        </Button>
      }
    >
      <p className={muted}>
        Measure a route change on 5% of tasks with a matched 5% control sample.
      </p>
      {open &&
        (apps.isError ? (
          <p role="alert">Apps unavailable.</p>
        ) : apps.isPending ? (
          <p role="status">Loading apps…</p>
        ) : !slug ? (
          <p>Create an app to measure a deployment.</p>
        ) : (
          <div className="mt-4 space-y-4">
            <label className={field}>
              Canary app
              <Select value={slug} onChange={(e) => select(e.target.value)}>
                {apps.data.map((a) => (
                  <option key={a.id} value={a.slug}>
                    {a.slug}
                  </option>
                ))}
              </Select>
            </label>
            <CanaryList key={slug} slug={slug} scope={accountId} routes={routes} />
          </div>
        ))}
    </Panel>
  );
}

export function DeploymentTaskCanaries({ slug, deployment }: { slug: string; deployment: string }) {
  const [show, toggle] = useState(false);
  return (
    <div className="space-y-3">
      <Button variant="outline" size="sm" aria-expanded={show} onClick={() => toggle(!show)}>
        {show ? 'Hide task decisions' : 'View task decisions'}
      </Button>
      {show && (
        <CanaryList key={deployment} slug={slug} scope={deployment} deployment={deployment} />
      )}
    </div>
  );
}

function CanaryList({
  slug,
  scope,
  routes,
  deployment,
}: {
  slug: string;
  scope: string;
  routes?: Routes;
  deployment?: string;
}) {
  const [selected, select] = useState('');
  const [creating, setCreating] = useState(false);
  const params = { path: { slug } };
  const key = ['task-canaries', scope, slug];
  const list = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => unwrap(api.GET(path, { params, signal })),
    retry: false,
  });
  const items =
    list.data?.items.filter((i) => !deployment || i.config.deployment_id === deployment) ?? [];
  const id = (items.find((i) => i.id === selected) ?? items[0])?.id;
  const launch = useMutation({
    mutationFn: (body: LaunchRequest) => unwrap(api.POST(path, { params, body })),
    onSuccess: async (r) => {
      select(r.id);
      await list.refetch();
      setCreating(false);
    },
  });
  if (list.isError) return <p role="alert">Canaries unavailable for this app.</p>;
  if (list.isPending) return <p role="status">Loading task canaries…</p>;
  return (
    <>
      {id && (
        <div className="flex flex-wrap items-end gap-3">
          <label className={field + ' flex-1'}>
            Canary
            <Select disabled={creating} value={id} onChange={(e) => select(e.target.value)}>
              {items.map((i) => (
                <option value={i.id} key={i.id}>
                  {i.config.task_type} · {i.id.slice(0, 8)} · {i.state}
                </option>
              ))}
            </Select>
          </label>
          {routes && (
            <Button
              variant="outline"
              size="sm"
              disabled={launch.isPending}
              onClick={() => {
                launch.reset();
                setCreating(!creating);
              }}
            >
              {creating ? 'Cancel' : 'New canary'}
            </Button>
          )}
        </div>
      )}
      {id && !creating ? (
        <LiveReview
          key={id}
          slug={slug}
          scope={scope}
          rollout={id}
          manage={!!routes}
          showFallback={!!list.data.fallback_analysis_enabled}
          refresh={() => list.refetch()}
        />
      ) : routes ? (
        <Launch
          slug={slug}
          options={list.data}
          routes={routes}
          start={launch.mutate}
          busy={launch.isPending}
          error={launch.error}
        />
      ) : (
        <p className={muted}>This deployment has no task canaries.</p>
      )}
    </>
  );
}

function configFrom(form: FormData): Config {
  const value = (name: string) => String(form.get(name) ?? '').trim();
  const num = (name: string) => Number(value(name));
  return {
    ...(value('max_pass_loss_pp') ? { max_pass_loss_pp: num('max_pass_loss_pp') } : {}),
    deployment_id: value('deployment_id'),
    prompt_id: value('prompt_id'),
    prompt_version: num('prompt_version'),
    task_type: value('task_type'),
    success_rule: value('success_rule'),
    control_route: value('control'),
    candidate_route: value('candidate'),
    min_completion_percent: num('completion'),
    min_quality_percent: num('quality'),
    max_p95_ms: num('latency'),
    deadline_minutes: num('deadline'),
    enrollment_minutes: num('enrollment'),
  };
}

export function Launch({
  slug,
  options,
  routes,
  start,
  busy,
  error,
}: {
  routes: Routes;
  slug: string;
  options: Options;
  start: (v: LaunchRequest) => void;
  busy: boolean;
  error: Error | null;
}) {
  const [trialRevision, setTrialRevision] = useState(0);
  const [volume, setVolume] = useState(1000);
  const [margin, setMargin] = useState('');
  const compareQuality = options.quality_cost_enabled && margin !== '';
  const params = { path: { slug } };
  const plan = useMutation({
    mutationFn: (body: Schema['AITaskPlanRequest']) =>
      unwrap(api.POST('/v1/apps/{slug}/ai-rollouts/plan', { params, body })),
    retry: false,
  });
  const pins = useMutation({
    mutationFn: (body: Config) =>
      unwrap(api.POST('/v1/apps/{slug}/ai-rollouts/agent-pins', { params, body })),
    retry: false,
  });
  function forecast(element: HTMLFormElement) {
    const data = new FormData(element);
    const unit = (key: string) =>
      data.get(key) ? Math.round(Number(data.get(key)) * 100000) : undefined;
    plan.mutate({
      config: configFrom(data),
      eligible_per_day: volume,
      expected_completion_percent: Number(data.get('expected')),
      quality_failures: Number(data.get('misses')),
      ...(compareQuality ? { control_quality_failures: Number(data.get('control_misses')) } : {}),
      control_millicents: unit('control_cost'),
      candidate_millicents: unit('candidate_cost'),
      history_id: String(data.get('history') || '') || undefined,
    });
  }
  const choices = routes.filter(
    (r) => r.format === 'openai' && r.strategy === 'ordered' && r.targets.every((t) => t.model)
  );
  if (choices.length < 2)
    return <p>Bind two ordered OpenAI routes with explicit target models to the app.</p>;
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const body: LaunchRequest = configFrom(form);
    if (options.agent_checks_enabled)
      body.agent_receipt = String(form.get('agent_receipt') ?? '').trim();
    start(body);
  }
  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={submit}
      onChange={(e) => {
        if (e.target.closest('[data-trials]')) return;
        const fieldName = e.target.getAttribute('name');
        if (fieldName === 'agent_receipt' || fieldName === 'approval') return;
        if (options.agent_trials_enabled) setTrialRevision((n) => n + 1);
        if (options.planner_enabled) plan.reset();
        if (options.agent_checks_enabled) pins.reset();
      }}
    >
      <label className={field}>
        Task type
        <Input name="task_type" required defaultValue="support_ticket" />
      </label>
      <label className={field}>
        Success rule ID
        <Input name="success_rule" required defaultValue="resolved_without_escalation" />
      </label>
      <label className={field}>
        Live deployment ID
        <Input name="deployment_id" required />
      </label>
      <label className={field}>
        Managed prompt ID
        <Input name="prompt_id" required />
      </label>
      {['Control', 'Candidate'].map((name, i) => (
        <label className={field} key={name}>
          {name} route
          <Select required name={name.toLowerCase()} defaultValue={choices[i].id}>
            {choices.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </label>
      ))}
      {(
        [
          ['prompt_version', 'Live prompt version', 1, 2147483647],
          ['enrollment', 'Enrollment window (min)', 1440, 10080],
          ['completion', 'Minimum completion (%)', 80, 100],
          ['quality', 'Minimum quality (%)', 90, 100],
          ['latency', 'Maximum p95 (ms)', 30000, 604800000],
          ['deadline', 'Outcome deadline (min)', 60, 10080],
        ] as const
      ).map(([name, label, value, max]) => (
        <label key={name} className={field}>
          {label}
          <Input name={name} type="number" required min={1} max={max} defaultValue={value} />
        </label>
      ))}
      {options.agent_trials_enabled && (
        <AgentTrials slug={slug} revision={trialRevision} configFrom={configFrom} />
      )}
      {options.quality_cost_enabled && (
        <div className="space-y-1 sm:col-span-2">
          <label className={field}>
            Maximum pass-rate drop (percentage points)
            <Input
              type="number"
              name="max_pass_loss_pp"
              placeholder="Optional"
              min={0}
              max={100}
              step="any"
              value={margin}
              onChange={(e) => setMargin(e.target.value)}
            />
          </label>
          <p className={muted}>
            Compare quality passes per 100 assigned tasks against control. This limit is fixed at
            launch and only affects the proposed recommendation. Leave blank for metrics only.
          </p>
        </div>
      )}
      <label className={field}>
        Eligible tasks per day
        <Input
          type="number"
          min={1}
          max={options.planner_enabled ? 10000000 : undefined}
          required
          value={volume || ''}
          onChange={(e) => setVolume(Number(e.target.value))}
        />
      </label>
      {options.planner_enabled ? (
        <>
          <label className={field}>
            Expected completion per group (%)
            <Input type="number" name="expected" min={1} max={100} defaultValue={90} required />
          </label>
          {compareQuality && (
            <label className={field}>
              Control quality failures
              <Input
                type="number"
                name="control_misses"
                min={0}
                max={100}
                defaultValue={0}
                required
              />
            </label>
          )}
          <label className={field}>
            Candidate quality failures
            <Input type="number" name="misses" min={0} max={100} defaultValue={0} required />
          </label>
          <label className={field}>
            Prior canary for simulation
            <Select name="history" defaultValue="">
              <option value="">Sample requirements only</option>
              {options.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.config.task_type} · {item.id.slice(0, 8)} · {when(item.starts_at)}
                </option>
              ))}
            </Select>
          </label>
          {['Control', 'Candidate'].map((side) => (
            <label className={field} key={side}>
              {side} spend per task (USD)
              <Input
                name={side.toLowerCase() + '_cost'}
                type="number"
                min={0}
                max={1000}
                step={0.00001}
                placeholder="Optional"
              />
            </label>
          ))}
          <div className="space-y-3 sm:col-span-2">
            <Button
              type="button"
              variant="outline"
              disabled={plan.isPending}
              onClick={(e) => forecast(e.currentTarget.form!)}
            >
              {plan.isPending ? 'Calculating…' : 'Estimate sample and spend'}
            </Button>
            {plan.isError && (
              <p role="alert">
                Check the IDs, thresholds and expected volume. A prior canary must match the
                workload, deadline and revisions.
              </p>
            )}
            {plan.data && (
              <Forecast
                result={plan.data}
                history={!!plan.variables?.history_id}
                margin={plan.variables?.config.max_pass_loss_pp}
              />
            )}
          </div>
        </>
      ) : (
        <p className={muted}>
          At this volume, expect about {volume > 0 ? (1000 / volume).toFixed(1) : '—'} days to reach
          50 candidate tasks. Allow extra time for results. You may need more tasks to measure
          savings.
        </p>
      )}
      {options.agent_checks_enabled && (
        <div className="space-y-2 sm:col-span-2">
          <Button
            type="button"
            variant="outline"
            disabled={pins.isPending}
            onClick={(e) => pins.mutate(configFrom(new FormData(e.currentTarget.form!)))}
          >
            {pins.isPending ? 'Checking…' : 'Get revisions for CI'}
          </Button>
          {pins.isError && (
            <p role="alert">Check the live deployment, build, commit, prompt and route bindings.</p>
          )}
          {pins.data && (
            <label className={field}>
              CI input · pins.json
              <textarea
                readOnly
                rows={4}
                className="rounded-md border p-2 font-mono text-xs"
                value={JSON.stringify(pins.data, null, 2)}
              />
            </label>
          )}
          <label className={field}>
            Signed agent rehearsal receipt
            <Input name="agent_receipt" autoComplete="off" required maxLength={3072} />
          </label>
          <p className={muted}>
            Use a passing simulated rehearsal from the last 24 hours for this exact deployment and
            route pair.
          </p>
        </div>
      )}
      <label className="flex gap-2 text-sm sm:col-span-2">
        <input name="approval" required type="checkbox" /> I approve 5% candidate exposure for tasks
        sent through this canary. The prompt must point to control.
      </label>
      {error && (
        <p className="sm:col-span-2" role="alert">
          {options.agent_checks_enabled
            ? error.message
            : 'Check the deployment, live prompt version, route bindings and conflicting canaries.'}
        </p>
      )}
      <Button type="submit" disabled={busy}>
        {busy ? 'Starting…' : 'Start task canary'}
      </Button>
    </form>
  );
}

function Forecast({
  result: v,
  history,
  margin,
}: {
  result: Schema['AITaskPlan'];
  history: boolean;
  margin?: number;
}) {
  const labels = {
    in_reach: 'Sample and rate thresholds are in reach',
    short_sample: 'The projected sample is too small',
    beyond_window: 'The projected sample needs more than seven days',
    above_cap: 'The projected sample exceeds the 50,000-task cap',
    impossible_threshold: 'A 100% lower confidence bound is unattainable',
    completion_assumption: 'Expected completion must exceed the required lower bound',
  };
  const s = v.simulation;
  return (
    <section role="status" className="space-y-2 rounded-lg border p-4 text-sm tabular-nums">
      <h3 className="font-medium">{labels[v.status]}</h3>
      <p>
        {v.eligible_tasks.toLocaleString()} eligible tasks{v.capped ? ' (cap reached)' : ''} · About{' '}
        {v.assignments_per_arm} assigned and {v.completions_per_arm} completed in each group.
      </p>
      <p>
        Candidate completions needed for quality · {v.quality_minimum ?? 'Unattainable'} · With one
        more failure · {v.quality_minimum_one_more ?? 'Unattainable'}
      </p>
      <p>
        95% lower bounds · Completion {percent(v.completion_lower_percent)} · Quality{' '}
        {percent(v.quality_lower_percent)}
      </p>
      <p>
        {v.minimum_enrollment_minutes !== null && (
          <>
            First projected qualifying window · {v.minimum_enrollment_minutes.toLocaleString()}{' '}
            min.{' '}
          </>
        )}
        Review with current settings after {v.review_after_minutes.toLocaleString()} min.
      </p>
      <p>
        {margin === undefined ? 'Measured spend' : 'Projected spend for measured groups'} · Control{' '}
        {amount(v.control_spend_millicents)} · Candidate {amount(v.candidate_spend_millicents)}
      </p>
      {v.quality_cost && (
        <div className="space-y-1 border-t pt-2">
          <h4 className="font-medium">Projected cost per quality pass</h4>
          <QualityProjection data={v.quality_cost} />
          {margin !== undefined && v.quality_cost.pass_gap_pp !== null && (
            <p>
              Projected pass-rate change · {v.quality_cost.pass_gap_pp.toFixed(2)} pp.
              {v.quality_cost.pass_gap_pp < -margin
                ? ' The projected drop exceeds the ' + margin + ' point limit.'
                : ' The point estimate is within the ' + margin + ' point limit.'}
            </p>
          )}
          <p className={muted}>
            These estimates use your assumptions. The proposed rule also requires confidence
            intervals from observed tasks.
          </p>
        </div>
      )}
      {margin !== undefined && !v.quality_cost && (
        <p>
          Quality projections need at least as many completed tasks as assumed failures in each
          group.
        </p>
      )}
      {s ? (
        <p>
          {s.clear} of {s.trials} simulations cleared the decision checks using historical outcomes
          and spend from {s.control_tasks} control and {s.candidate_tasks} candidate tasks.
          {s.quality_cost_clear !== undefined && (
            <>
              {' '}
              The proposed cost-per-pass rule cleared {s.quality_cost_clear} of the same {s.trials}{' '}
              simulations.
            </>
          )}
        </p>
      ) : (
        history && (
          <p>
            Simulation unavailable. Use a mature canary with settled charges and at least 50
            reported tasks per group.
          </p>
        )
      )}
      <p className={muted}>
        {v.status !== 'in_reach' && 'Consider an offline rehearsal. '}Assignments vary. Promotion
        requires a live review of outcomes, latency and savings.
      </p>
    </section>
  );
}

function LiveReview({
  slug,
  scope,
  rollout,
  manage,
  showFallback,
  refresh,
}: {
  slug: string;
  scope: string;
  rollout: string;
  manage: boolean;
  showFallback: boolean;
  refresh: () => Promise<unknown>;
}) {
  const [approve, setApprove] = useState<number>();
  const params = { path: { slug, rollout } };
  const report = useQuery({
    queryKey: ['task-canaries', scope, slug, rollout],
    queryFn: ({ signal }) =>
      unwrap(api.GET('/v1/apps/{slug}/ai-rollouts/{rollout}', { params, signal })),
    retry: false,
  });
  const change = useMutation({
    mutationFn: (body: Schema['AITaskRolloutDecision']) =>
      unwrap(api.POST('/v1/apps/{slug}/ai-rollouts/{rollout}/decision', { params, body })),
    onSettled: async () => {
      setApprove(undefined);
      await Promise.all([report.refetch(), refresh()]);
    },
  });
  if (report.isError) return <p role="alert">Could not load the deployment decision.</p>;
  if (!report.data) return <p role="status">Loading live results…</p>;
  const v = report.data;
  const r = v.rollout;
  const ready = r.state === 'running' && v.report.recommendation.action === 'suggest_candidate';
  const busy = change.isPending || report.isFetching;
  return (
    <div className="space-y-3">
      <Decision review={v} />
      {showFallback && <FallbackAnalysis key={r.revision} review={v} />}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => {
            setApprove(undefined);
            void report.refetch();
          }}
        >
          Refresh decision
        </Button>
        {manage && r.state !== 'stopped' && (
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => change.mutate({ action: 'stop', revision: r.revision })}
          >
            Stop new candidate tasks
          </Button>
        )}
        {manage &&
          ready &&
          (approve !== r.revision ? (
            <Button size="sm" disabled={busy} onClick={() => setApprove(r.revision)}>
              Review promotion
            </Button>
          ) : (
            <>
              <span className="text-sm">Use the candidate for all new tasks on this canary?</span>
              <Button
                size="sm"
                disabled={busy}
                onClick={() => change.mutate({ action: 'promote', revision: approve })}
              >
                Confirm promotion
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => setApprove(undefined)}
              >
                Cancel
              </Button>
            </>
          ))}
      </div>
      {change.isError && (
        <p role="alert">Decision rejected. Check the latest results and your permissions.</p>
      )}
    </div>
  );
}

function outcomes(m: Schema['AITaskMetrics'], fallback: number) {
  return {
    Tasks: m.tasks,
    Completed: m.completed,
    Completion: percent(m.completion_percent),
    Quality: percent(m.quality_percent),
    'p95 time': m.p95_completion_ms === null ? '—' : m.p95_completion_ms + ' ms',
    Coverage: percent(m.outcome_coverage_percent),
    Pending: m.pending,
    Missing: m.missing,
    'AI spend': amount(m.ai_spend_millicents),
    'Per completion': amount(m.ai_millicents_per_completion),
    'Fallback share': percent(fallback),
  };
}

function Decision({ review: v }: { review: Review }) {
  const r = v.rollout;
  const c = r.config;
  const d = v.report.recommendation;
  const control = outcomes(v.report.control, v.control_fallback_percent);
  const candidate = outcomes(v.report.candidate, v.candidate_fallback_percent);
  const title =
    r.state === 'stopped'
      ? 'Stopped'
      : r.state === 'promoted'
        ? 'Candidate promoted'
        : d.action === 'suggest_candidate'
          ? 'Ready for manual promotion'
          : 'Keep control';
  const labels: Record<string, string> = {
    insufficient_sample: 'Each arm needs 50 tasks and 10 completions',
    low_coverage: 'Outcome coverage is below 95%',
    pending_tasks: 'Some tasks are still pending',
    incomplete_spend: 'Some charges are missing or estimated',
    unsettled_calls: 'Some calls are still open',
    completion_threshold: 'Completion is below the required confidence threshold',
    quality_threshold: 'Quality is below the required confidence threshold',
    latency_threshold: 'The candidate exceeds the p95 limit',
    unbalanced_traffic: 'The traffic split or time windows are not comparable',
    savings_not_established: 'The savings interval includes zero or a loss',
    operator_stop: 'An operator stopped the canary',
    enrollment_open: 'Enrollment is open',
    awaiting_outcomes: 'Waiting for the outcome deadline',
    route_mismatch: 'Pinned deployment, prompt or routes changed',
    operational_regression: 'Operational threshold exceeded',
    late_evidence: 'A late task result reversed the promotion',
    agent_evidence_changed: 'The rehearsal expired or its signed results no longer match',
    evidence_unavailable: 'Required release checks are unavailable',
  };
  return (
    <>
      <div className="space-y-2 rounded-lg border p-4">
        <h3 className="font-medium">{title}</h3>
        <p className={muted}>
          {d.reasons.map((reason) => labels[reason] ?? reason.replaceAll('_', ' ')).join(' · ')}
        </p>
        <p className="text-sm">
          {d.estimated_savings_millicents_per_completion === null ? (
            'There are no savings estimates yet.'
          ) : (
            <>
              Estimated savings per completion{' '}
              {amount(d.estimated_savings_millicents_per_completion)} · 95% interval{' '}
              {amount(d.lower_95_millicents)} to {amount(d.upper_95_millicents)}
            </>
          )}
        </p>
        <p className={muted}>
          Enrollment ends {when(r.closes_at)} · Review after {when(v.matures_at)}
        </p>
      </div>
      {v.quality_cost && (
        <QualityCost
          data={v.quality_cost}
          live={d.action}
          margin={c.max_pass_loss_pp}
          labels={labels}
        />
      )}
      <p className={muted + ' break-all'}>
        Canary {r.id} · Deployment {c.deployment_id} · {r.prompt} v{c.prompt_version} ·{' '}
        {c.success_rule}
      </p>
      <p className={muted + ' break-all'}>
        Restore control {c.control_route} at {r.control_revision} · Candidate {c.candidate_route} at{' '}
        {r.candidate_revision}
      </p>
      <p className={muted}>
        Prelaunch checks · CI{' '}
        {r.agent_run
          ? 'verified rehearsal ' + r.agent_run
          : c.ci
            ? 'run ' + c.ci.run + ' (operator attested)'
            : 'unlinked'}{' '}
        · Comparison {c.comparison_id ?? 'unlinked'}
      </p>
      <p className={muted}>
        Minimum completion {c.min_completion_percent}% · Minimum quality {c.min_quality_percent}% ·
        p95 limit {c.max_p95_ms} ms
      </p>
      <h4 className="text-sm font-medium">
        Live outcomes · {v.eligible_tasks} eligible tasks · {v.open_calls} unfinished calls
      </h4>
      <div className="overflow-x-auto">
        <table aria-label="Live task canary" className="w-full text-left text-sm tabular-nums">
          <thead>
            <tr>
              {['Metric', 'Control', 'Candidate'].map((l) => (
                <th key={l} className="py-2 pr-4">
                  {l}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(Object.keys(control) as (keyof typeof control)[]).map((label) => (
              <tr className="border-t" key={label}>
                <th scope="row" className="py-1.5 pr-4 font-normal">
                  {label}
                </th>
                <td className="pr-4">{control[label]}</td>
                <td className="pr-4">{candidate[label]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {v.targets.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm">Serving targets</summary>
          {v.targets.map((t) => (
            <p
              key={[t.arm, t.position, t.integration_id, t.model].join('/')}
              className={muted + ' break-all'}
            >
              {t.arm} · {t.position > 1 ? 'fallback' : 'primary'} · {t.model} · {t.integration_id} ·{' '}
              {t.calls} calls · {t.failures} errors · {amount(t.ai_spend_millicents)}
            </p>
          ))}
        </details>
      )}
    </>
  );
}
