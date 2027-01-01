import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Select, Textarea } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Panel } from '@/components/dashboard/primitives';
import { useApps } from '@/lib/api/queries';
import type { OutboundIntegration } from '@/lib/api/outbound';
import {
  compare,
  comparisonStatus,
  canaryStatus,
  changeCanary,
  type Comparison,
  type ModelRoute,
  type CanaryStatus,
  type CanarySettings,
  type ComparisonInput,
} from '@/lib/api/ai-comparisons';

type Props = {
  accountId: string;
  routes: ModelRoute[];
  integrations: OutboundIntegration[];
  refresh: () => void;
};
const dollars = (value: number) => '$' + (value / 100000).toFixed(5);
const grid = 'grid gap-3 sm:grid-cols-2';
const field = 'flex min-w-0 flex-col gap-1.5 text-sm font-medium';
const hint = 'text-sm text-muted-foreground';
const box = 'rounded-lg border p-4 space-y-3';
const message = (e: unknown) =>
  e instanceof Error ? e.message : 'Unable to complete this action.';

export function CompareModels(props: Props) {
  const [open, setOpen] = useState(false);
  const [id, setID] = useState('');
  const routes = props.routes.filter((route) => route.targets.length > 1);
  const active = routes.find((route) => route.id === id) ?? routes[0];
  return (
    <Panel
      title="Model playground"
      actions={
        <Button size="sm" variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Close playground' : 'Compare models'}
        </Button>
      }
    >
      {!open ? (
        <p className={hint}>
          Test a candidate against your current route before sending it live traffic.
        </p>
      ) : !active ? (
        <p className={hint}>Create a route with at least two targets to compare models.</p>
      ) : (
        <div className="space-y-4">
          <label className={field}>
            Route
            <Select value={active.id} onChange={(e) => setID(e.target.value)}>
              {routes.map((route) => (
                <option key={route.id} value={route.id}>
                  {route.name}
                </option>
              ))}
            </Select>
          </label>
          <Playground key={JSON.stringify([active.id, active.targets])} {...props} route={active} />
        </div>
      )}
    </Panel>
  );
}

function Playground({ route, integrations, accountId, refresh }: Props & { route: ModelRoute }) {
  const [target, setTarget] = useState(2);
  const [model, setModel] = useState('');
  const [judge, setJudge] = useState(route.targets[0].integration_id);
  const [judgeModel, setJudgeModel] = useState(route.targets[0].model ?? '');
  const [source, setSource] = useState('fixtures');
  const [app, setApp] = useState('');
  const [captureModel, setCaptureModel] = useState('');
  const [feature, setFeature] = useState('');
  const [text, setText] = useState('');
  const [required, setRequired] = useState(false);
  const [expected, setExpected] = useState('');
  const [budget, setBudget] = useState('0.10');
  const [loss, setLoss] = useState('20');
  const [ids, setIDs] = useState<string[]>([]);
  const [result, setResult] = useState<Comparison>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [inspection, setInspection] = useState<Comparison>();
  const captured = source === 'captures';
  const apps = useApps({ enabled: captured }, accountId);
  const first = route.targets[0],
    second = route.targets[target - 1];
  const name = (id: string) => integrations.find((i) => i.id === id)?.name ?? id;
  const waiting = result?.state === 'pending' || result?.state === 'running';
  const runID = result?.id;
  useEffect(() => {
    if (!waiting || !runID) return;
    const ctrl = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const next = await comparisonStatus(route.id, runID!, ctrl.signal);
        if (ctrl.signal.aborted) return;
        if (next.state === 'pending' || next.state === 'running') timer = setTimeout(poll, 1500);
        else setResult(next);
      } catch (e) {
        if (!ctrl.signal.aborted) {
          setError(message(e));
          setResult(undefined);
        }
      }
    }
    timer = setTimeout(poll, 850);
    return () => {
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [route.id, runID, waiting]);
  async function submit(action: 'inspect' | 'estimate' | 'run') {
    setError('');
    setBusy(true);
    try {
      let fields: ComparisonInput['expected'];
      if (required && expected.trim()) {
        fields = JSON.parse(expected);
        if (!fields || typeof fields !== 'object' || Array.isArray(fields))
          throw new Error('Expected fields must be a JSON object.');
      }
      if (action === 'run' && !result?.quote) throw new Error('Review the cost estimate first.');
      const reply = await compare(route.id, {
        target,
        model: model.trim() || undefined,
        judge_integration_id: judge,
        judge_model: judgeModel.trim(),
        budget_millicents: Math.round(Number(budget) * 100000),
        max_loss_rate: Number(loss),
        ...(captured
          ? {
              app_id: app,
              capture_model: captureModel.trim() || undefined,
              feature: feature.trim(),
              capture_ids: action === 'inspect' ? [] : ids,
            }
          : { fixtures: text.split(/\n---\r?\n/).map((s) => s.trim()) }),
        require_json: required,
        expected: fields,
        quote: action === 'run' ? result?.quote : undefined,
      });
      if (action === 'inspect') {
        setInspection(reply);
        setIDs([]);
        setResult(undefined);
      } else setResult(reply);
    } catch (e) {
      setError(message(e));
      setResult(undefined);
    } finally {
      setBusy(false);
    }
  }
  const estimate = result
    ? result.baseline.estimate_millicents +
      result.candidate.estimate_millicents +
      result.judge.estimate_millicents
    : 0;
  function resetSelection() {
    setIDs([]);
    setInspection(undefined);
  }
  return (
    <>
      <fieldset
        disabled={busy || waiting}
        className="min-w-0 space-y-4"
        onChange={() => {
          setResult(undefined);
          setError('');
        }}
      >
        <div className={grid}>
          <div className={field}>
            Baseline
            <div className="rounded-md border bg-muted/40 px-3 py-2 text-sm break-words">
              {name(first.integration_id)} · {first.model || model || 'Request model'}
            </div>
          </div>
          <label className={field}>
            Candidate
            <Select value={target} onChange={(e) => setTarget(Number(e.target.value))}>
              {route.targets.slice(1).map((t, i) => (
                <option value={i + 2} key={i}>
                  {name(t.integration_id)} · {t.model || 'Request model'}
                </option>
              ))}
            </Select>
          </label>
          {(!first.model || !second.model) && (
            <label className={field}>
              Request model
              <Input
                value={model}
                onChange={(e) => {
                  setModel(e.target.value);
                  resetSelection();
                }}
              />
            </label>
          )}
          <label className={field}>
            Judge provider
            <Select
              value={judge}
              onChange={(e) => {
                setJudge(e.target.value);
                setJudgeModel('');
              }}
            >
              {integrations
                .filter((i) => i.enabled)
                .map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
            </Select>
          </label>
          <label className={field}>
            Judge model
            <Input value={judgeModel} onChange={(e) => setJudgeModel(e.target.value)} />
          </label>
        </div>
        <div className={box}>
          <label className={field}>
            Test source
            <Select
              value={source}
              onChange={(e) => {
                setSource(e.target.value);
                resetSelection();
              }}
            >
              <option value="fixtures">Text examples</option>
              <option value="captures">Redacted captures</option>
            </Select>
          </label>
          {!captured ? (
            <label className={field}>
              Test examples
              <Textarea
                rows={5}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Enter a question for both models"
              />
              <span className={hint}>
                Separate up to 10 cases with --- on its own line. Use recorded tool results as text.
                No tools will run.
              </span>
            </label>
          ) : (
            <>
              <div className={grid}>
                <label className={field}>
                  Application
                  <Select
                    value={app}
                    onChange={(e) => {
                      setApp(e.target.value);
                      resetSelection();
                    }}
                  >
                    <option value="">Choose an app</option>
                    {apps.data?.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.slug}
                      </option>
                    ))}
                  </Select>
                </label>
                <label className={field}>
                  Logged baseline model
                  <Input
                    value={captureModel}
                    placeholder={first.model || model}
                    onChange={(e) => {
                      setCaptureModel(e.target.value);
                      resetSelection();
                    }}
                  />
                  <span className={hint}>
                    Leave blank to match the baseline model. Enter an exact version if the provider
                    logs a different name.
                  </span>
                </label>
                <label className={field}>
                  Feature tag (optional)
                  <Input
                    value={feature}
                    onChange={(e) => {
                      setFeature(e.target.value);
                      resetSelection();
                    }}
                  />
                </label>
              </div>
              {apps.isError && <p role="alert">{message(apps.error)}</p>}
              <Button variant="outline" disabled={!app} onClick={() => void submit('inspect')}>
                Find captures
              </Button>
              {inspection && (
                <>
                  <p className={hint}>
                    {inspection.eligible?.length ?? 0} eligible in the last 100 matching calls ·{' '}
                    {ids.length} selected
                  </p>
                  {Object.entries(inspection.excluded ?? {}).map(([k, n]) => (
                    <p className={hint} key={k}>
                      {n} excluded · {k.replaceAll('_', ' ')}
                    </p>
                  ))}
                  <div className="max-h-44 overflow-auto">
                    {inspection.eligible?.map((id) => (
                      <label key={id} className="flex items-center gap-2 py-1 font-mono text-xs">
                        <input
                          type="checkbox"
                          checked={ids.includes(id)}
                          disabled={!ids.includes(id) && ids.length >= 10}
                          onChange={(e) =>
                            setIDs(e.target.checked ? [...ids, id] : ids.filter((v) => v !== id))
                          }
                        />
                        <span className="min-w-0 break-words">
                          {inspection.previews?.[id] && (
                            <span className="block font-sans text-sm">
                              {inspection.previews[id]}
                            </span>
                          )}
                          {id}
                        </span>
                      </label>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
          <label className="flex gap-2 text-sm">
            <input
              type="checkbox"
              checked={required}
              onChange={(e) => setRequired(e.target.checked)}
            />
            Require a JSON object
          </label>
          {required && (
            <label className={field}>
              Required field values (optional)
              <Input
                placeholder='{"total":42}'
                value={expected}
                onChange={(e) => setExpected(e.target.value)}
              />
            </label>
          )}
        </div>
        <div className={grid}>
          <label className={field}>
            Test budget (USD)
            <Input
              type="number"
              min="0.00001"
              max="10"
              step="0.00001"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
            />
          </label>
          <label className={field}>
            Maximum loss rate (%)
            <Input
              type="number"
              min="0"
              max="100"
              value={loss}
              onChange={(e) => setLoss(e.target.value)}
            />
          </label>
        </div>
        <Button
          variant="outline"
          disabled={
            !judgeModel.trim() ||
            ((!first.model || !second.model) && !model.trim()) ||
            !(Number(budget) > 0) ||
            !loss ||
            (captured ? !ids.length : !text.trim())
          }
          onClick={() => void submit('estimate')}
        >
          Estimate cost
        </Button>
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {(busy || waiting) && (
        <p role="status" className={hint}>
          {waiting ? 'Comparison in progress…' : 'Preparing comparison…'}
        </p>
      )}
      {result?.state === 'ready' && result.quote && (
        <div className={box}>
          <h3 className="font-medium">Estimated test cost · {dollars(estimate)}</h3>
          {(['baseline', 'candidate', 'judge'] as const).map((k) => (
            <p key={k} className="flex justify-between gap-2 text-sm">
              <span className="break-all capitalize">
                {k} · {result[k].provider} / {result[k].model}
              </span>
              <span>{dollars(result[k].estimate_millicents)}</span>
            </p>
          ))}
          <p className={hint}>
            {captured
              ? 'The candidate receives the selected redacted inputs. The baseline uses recorded answers.'
              : 'Both models receive your examples.'}{' '}
            The judge receives the questions and paired answers. Calls use your provider accounts.
          </p>
          {estimate > Math.round(+budget * 100000) ? (
            <p role="alert">Estimate exceeds your test budget.</p>
          ) : (
            <Button disabled={busy} onClick={() => void submit('run')}>
              Approve and run comparison
            </Button>
          )}
        </div>
      )}
      {result?.verdict && <Results result={result} />}
      <Rollout
        route={route}
        refresh={refresh}
        passed={result?.verdict === 'pass' ? result : undefined}
      />
    </>
  );
}

function Results({ result }: { result: Comparison }) {
  const judged = (result.pairs ?? []).filter(
    (pair) =>
      pair.verdict === 'win' ||
      pair.verdict === 'tie' ||
      (pair.verdict === 'loss' && pair.candidate.valid !== false)
  ).length;
  return (
    <section className={box} aria-live="polite">
      <h3 className="text-base font-semibold capitalize">
        {result.verdict}
        {result.reason && ' · ' + result.reason.replaceAll('_', ' ')}
      </h3>
      <p className={hint}>
        {result.scored} of {result.pairs?.length ?? 0} scored · {judged} judged · {result.losses}{' '}
        losses · {dollars(result.spent_millicents)} test spend
      </p>
      {result.pairs?.map((pair) => (
        <div className="space-y-2 border-t pt-3" key={pair.id}>
          <p className="text-sm font-medium break-all">
            {pair.id} · {pair.verdict.replaceAll('_', ' ')}
          </p>
          <div className={grid}>
            {(['baseline', 'candidate'] as const).map((k) => {
              const a = pair[k];
              return (
                <div key={k} className="min-w-0 rounded-md bg-muted/40 p-3">
                  <strong className="text-sm capitalize">{k}</strong>
                  <p className="text-xs text-muted-foreground">
                    {dollars(a.cost_millicents)} ·{' '}
                    {a.ttfb_ms == null ? 'Timing unavailable' : a.ttfb_ms + ' ms to first byte'}
                    {a.valid != null && (a.valid ? ' · JSON passed' : ' · JSON failed')}
                  </p>
                  <p className="mt-2 max-h-64 overflow-auto text-sm whitespace-pre-wrap break-words">
                    {a.error ? 'Provider error' : a.text || 'No answer'}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}

function Rollout({
  route,
  passed,
  refresh,
}: {
  route: ModelRoute;
  passed?: Comparison;
  refresh: () => void;
}) {
  const [live, setLive] = useState<CanaryStatus>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [cost, setCost] = useState('20');
  const [flags, setFlags] = useState('2');
  const [confirm, setConfirm] = useState(false);
  const [revision, setRevision] = useState(0);
  const hasCanary = Boolean(route.canary);
  useEffect(() => {
    if (!hasCanary) return;
    const c = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const status = await canaryStatus(route.id, c.signal);
        if (c.signal.aborted) return;
        setLive(status);
        if (status.canary.state === 'active') timer = setTimeout(load, 5000);
      } catch (e) {
        if (!c.signal.aborted) setError(message(e));
      }
    }
    void load();
    return () => {
      c.abort();
      clearTimeout(timer);
    };
  }, [route.id, hasCanary, revision, route.canary?.started_at]);
  async function change(action: CanarySettings | 'stop' | 'promote') {
    setError('');
    setPending(true);
    try {
      await changeCanary(route.id, action);
      setConfirm(false);
      setLive(undefined);
      refresh();
      setRevision((r) => r + 1);
    } catch (e) {
      setError(message(e));
    } finally {
      setPending(false);
    }
  }
  if (!hasCanary && !passed && !error) return null;
  const rule = live?.canary ?? route.canary;
  return (
    <section className={box}>
      <h3 className="font-medium">Live canary</h3>
      {error && <p role="alert">{error}</p>}
      {rule ? (
        <div className="space-y-3">
          <p className="text-sm">
            {rule.state === 'active' ? 'Monitoring' : 'Rolled back'} · {rule.percent}% to target{' '}
            {rule.target} {rule.reason && ' · ' + rule.reason.replaceAll('_', ' ')}
          </p>
          <p className={hint}>
            {rule.window_minutes} minute window · {rule.min_calls} calls per side · errors +
            {rule.max_error_rate_increase} pp
            {rule.max_latency_increase_percent != null &&
              ' · latency +' + rule.max_latency_increase_percent + '%'}
            {rule.max_cost_increase_percent != null &&
              ' · cost +' + rule.max_cost_increase_percent + '%'}
            {rule.max_flagged_rate_increase != null &&
              ' · flagged +' + rule.max_flagged_rate_increase + ' pp'}
          </p>
          {live && (
            <>
              <div className={grid}>
                {[live.baseline, live.canary_stats].map((s, i) => (
                  <div key={s.target} className="rounded-md bg-muted/40 p-3 text-sm">
                    <strong>
                      {i ? 'Candidate' : 'Baseline'} ·{' '}
                      {route.targets[s.target - 1]?.model || 'Request model'} · {s.calls} calls
                    </strong>
                    <p>
                      {s.errors} errors · {s.flagged_calls ?? '—'} flagged
                    </p>
                    <p>
                      {s.calls ? dollars(s.cost_millicents / s.calls) : '—'} per call ·{' '}
                      {s.mean_ttfb_ms ?? '—'} ms
                    </p>
                  </div>
                ))}
              </div>
              {rule.state === 'active' &&
                Math.min(live.baseline.calls, live.canary_stats.calls) < rule.min_calls && (
                  <p role="status" className={hint}>
                    Waiting for enough samples on both sides.
                  </p>
                )}
            </>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={pending} onClick={() => void change('stop')}>
              {rule.state === 'active' ? 'Stop canary' : 'Clear result'}
            </Button>
            {rule.state === 'active' && live && (
              <Button
                disabled={
                  pending || Math.min(live.baseline.calls, live.canary_stats.calls) < rule.min_calls
                }
                onClick={() => (confirm ? void change('promote') : setConfirm(true))}
              >
                {confirm ? 'Confirm promotion to all traffic' : 'Promote candidate'}
              </Button>
            )}
          </div>
        </div>
      ) : (
        passed && (
          <>
            <p className={hint}>
              Send 5% of live traffic to {passed.candidate.provider} / {passed.candidate.model}{' '}
              (target {passed.target}). Roll back after 50 calls per side in 30 minutes if errors
              increase by over 5 percentage points, latency by over 30%, or either limit below is
              exceeded. Promotion stays manual.
            </p>
            <div className={grid}>
              <label className={field}>
                Cost increase (%)
                <Input
                  type="number"
                  min="1"
                  max="1000"
                  value={cost}
                  onChange={(e) => setCost(e.target.value)}
                />
              </label>
              <label className={field}>
                Flagged answers (percentage points)
                <Input
                  type="number"
                  min="1"
                  max="100"
                  value={flags}
                  onChange={(e) => setFlags(e.target.value)}
                />
              </label>
            </div>
            <Button
              disabled={
                !passed.id ||
                pending ||
                !(+cost >= 1 && +cost <= 1000 && +flags >= 1 && +flags <= 100)
              }
              onClick={() =>
                void change({
                  comparison_id: passed.id,
                  target: passed.target,
                  percent: 5,
                  max_error_rate_increase: 5,
                  max_latency_increase_percent: 30,
                  max_cost_increase_percent: Number(cost),
                  max_flagged_rate_increase: Number(flags),
                  min_calls: 50,
                  window_minutes: 30,
                })
              }
            >
              Approve 5% live canary
            </Button>
          </>
        )
      )}
    </section>
  );
}
