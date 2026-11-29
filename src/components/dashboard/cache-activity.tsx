import { useState } from 'react';
import { CacheCheckDialog } from '@/components/dashboard/edge-rules/cache-check-dialog';
import { EdgeRuleDialog } from '@/components/dashboard/edge-rules/dialog';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { useCacheActivity, useCacheAwakeComparison } from '@/lib/api/cache-activity';
import { useCacheDeployPlan, useCacheWakeRefillImpact } from '@/lib/api/cache-refresh';
import { errorMessage } from '@/lib/api/errors';
import { ruleAction } from '@/lib/api/edge-rules';
import { useApp, useAppEdgeRules } from '@/lib/api/queries';
import type { components } from '@/lib/api/schema';
import { PurgeCacheControl } from './app-lifecycle';
import { CacheRefreshDialog, canRefreshOnPublish } from './cache-refresh-dialog';
import { CacheDeployPlanDialog } from './cache-deploy-plan';
import { InlinePhase, Panel, queryPhase } from './primitives';

type Row = components['schemas']['EdgeRuleCacheActivityRow'];
type Rule = components['schemas']['EdgeRuleResponse'];
const isActive = (rule: Rule) => rule.enabled && !rule.expired && rule.mode !== 'log';
type Action = 'check' | 'refresh' | 'purge' | 'publish' | 'refill-impact';
type RefillEvidence = components['schemas']['CacheWakeRefillEvidence'];
const count = (value: number | undefined) => value?.toLocaleString() ?? '—';
const exactPath = (path: string) => path.startsWith('/') && !/[?*[\]\\]/u.test(path);

function bypassReason(row: Row | undefined) {
  if (!row || (!row.bypass_request && !row.bypass_credentials)) return '—';
  if (row.bypass_credentials >= row.bypass_request)
    return `Credentials or cookies (${count(row.bypass_credentials)})`;
  return `Request ineligible (${count(row.bypass_request)})`;
}

function WakeRefillActivity({
  row,
  evidence,
  paused,
}: {
  row?: Row;
  evidence?: RefillEvidence;
  paused?: boolean;
}) {
  const hasRefill = Boolean(
    row?.wake_refilled || row?.wake_refill_skipped || row?.wake_refill_used
  );
  const wakesPerThousand = row?.eligible_gets
    ? (((row.route_wakes ?? 0) / row.eligible_gets) * 1000).toLocaleString(undefined, {
        maximumFractionDigits: 1,
      })
    : null;
  if (!hasRefill && wakesPerThousand == null && !evidence) return '—';
  return (
    <>
      {hasRefill && (
        <>
          <div>{count(row?.wake_refilled ?? 0)} refreshed</div>
          {row?.wake_refill_used != null && (
            <div>{count(row.wake_refill_used)} used while fresh</div>
          )}
          <div className="text-muted-foreground">
            {count(row?.wake_refill_skipped ?? 0)} skipped ·{' '}
            {count(row?.wake_refill_origin_requests ?? 0)} extra origin GETs
          </div>
        </>
      )}
      {evidence && (
        <div className="mt-1">
          {count(evidence.used)} of {count(evidence.completed)} completed refills were used while
          fresh in the last 7 days
          {!paused && evidence.suggest_pause && (
            <div className="text-muted-foreground">Consider pausing after-wake refill</div>
          )}
        </div>
      )}
      {wakesPerThousand != null && (
        <div className="text-muted-foreground">{wakesPerThousand} wakes / 1k GETs</div>
      )}
    </>
  );
}

export function CacheActivityPanel({ slug, accountId }: { slug: string; accountId: string }) {
  const rulesQuery = useAppEdgeRules(slug, accountId);
  const activity = useCacheActivity(slug, accountId);
  const { plan, pause } = useCacheDeployPlan(slug, accountId);
  const app = useApp(slug, undefined, accountId).data;
  const [compareRule, setCompareRule] = useState<string>();
  const [showDeployPlan, setShowDeployPlan] = useState(false);
  const [dialog, setDialog] = useState<{ ruleId: string; action: Action }>();
  const rules = (rulesQuery.data ?? []).filter(
    (rule) => rule.kind === 'cache' && rule.account_id === accountId
  );
  const selected = rules.find((rule) => rule.id === dialog?.ruleId && isActive(rule));
  const comparing = rules.find((rule) => rule.id === compareRule && isActive(rule));
  const metrics = new Map((activity.data?.rules ?? []).map((row) => [row.rule_id, row]));
  const phase = queryPhase({
    error: rulesQuery.error,
    loading: rulesQuery.isPending,
    isEmpty: !rules.length,
  });

  function close() {
    setDialog(undefined);
  }

  return (
    <Panel
      title="Cache activity"
      help="Counts from gateway telemetry over the last 24 hours. Edge responses include stale copies. Origin requests include retries and refreshes."
      actions={
        <Button variant="outline" onClick={() => setShowDeployPlan(true)}>
          Refresh after deploy
        </Button>
      }
    >
      {showDeployPlan && (
        <CacheDeployPlanDialog
          slug={slug}
          accountId={accountId}
          rules={rules}
          onClose={() => setShowDeployPlan(false)}
        />
      )}
      {phase !== 'ready' ? (
        <InlinePhase
          phase={phase}
          error={rulesQuery.error}
          emptyMessage="Add a cache rule to see how much traffic it serves."
          loadingMessage="Reading cache activity…"
          onRetry={() => void rulesQuery.refetch()}
        />
      ) : (
        <div className="space-y-4">
          {activity.isPending ? (
            <p className="text-sm text-muted-foreground">Reading gateway observations…</p>
          ) : !activity.data?.available ? (
            <p className="text-sm text-muted-foreground">
              Cache telemetry is temporarily unavailable.{' '}
              <button type="button" className="underline" onClick={() => void activity.refetch()}>
                Retry
              </button>
            </p>
          ) : !metrics.size ? (
            <p className="text-sm text-muted-foreground">
              Waiting for gateway observations in this window.
            </p>
          ) : null}
          {pause.error && <p role="alert">{errorMessage(pause.error)}</p>}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <caption className="caption-top text-left text-xs text-muted-foreground">
                Last 24 hours
              </caption>
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="py-2 font-medium">
                    Cache rule
                  </th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">
                    Edge responses
                  </th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">
                    Origin requests
                  </th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">
                    Refresh wakes
                  </th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">
                    After a wake
                  </th>
                  <th scope="col" className="py-2 font-medium">
                    Top bypass reason
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rules.map((rule) => {
                  const row = metrics.get(rule.id);
                  const planned =
                    plan.data?.refill_after_wake && plan.data.rule_ids?.includes(rule.id);
                  const control = plan.data?.wake_refill_controls?.[rule.id];
                  const paused = control?.paused ?? false;
                  const active = isActive(rule);
                  const refreshOnlyWhenAwake = (
                    ruleAction(rule) as { refresh_only_when_awake?: boolean } | undefined
                  )?.refresh_only_when_awake;
                  return (
                    <tr key={rule.id}>
                      <th scope="row" className="py-3 pr-4 font-normal">
                        <div className="font-mono text-xs">
                          {rule.match_methods?.join(', ') || 'GET, HEAD'} {rule.match_path}
                        </div>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {rule.match_host === '@app' ? 'App hostnames' : rule.match_host}
                        </div>
                        {active ? (
                          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                            <button
                              type="button"
                              className="underline"
                              onClick={() => setDialog({ ruleId: rule.id, action: 'check' })}
                            >
                              Test this URL
                            </button>
                            <button
                              type="button"
                              className="underline"
                              onClick={() => setCompareRule(rule.id)}
                            >
                              Compare awake time
                            </button>
                            {Boolean(row?.refresh_wakes) && !refreshOnlyWhenAwake && (
                              <button
                                type="button"
                                className="underline"
                                onClick={() => setDialog({ ruleId: rule.id, action: 'refresh' })}
                              >
                                Review refresh settings
                              </button>
                            )}
                            {canRefreshOnPublish(rule) && (
                              <button
                                type="button"
                                className="underline"
                                onClick={() => setDialog({ ruleId: rule.id, action: 'publish' })}
                              >
                                Refresh on publish
                              </button>
                            )}
                            {planned && (
                              <button
                                type="button"
                                className="underline"
                                disabled={pause.isPending}
                                onClick={() => pause.mutate({ rule_id: rule.id, paused: !paused })}
                              >
                                {paused ? 'Resume after-wake refill' : 'Pause after-wake refill'}
                              </button>
                            )}
                            {planned && paused && (
                              <button
                                type="button"
                                className="underline"
                                onClick={() =>
                                  setDialog({ ruleId: rule.id, action: 'refill-impact' })
                                }
                              >
                                Compare pause impact
                              </button>
                            )}
                            {exactPath(rule.match_path) && app?.id && (
                              <button
                                type="button"
                                className="underline"
                                onClick={() => setDialog({ ruleId: rule.id, action: 'purge' })}
                              >
                                Purge this path
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="mt-1 block text-xs text-muted-foreground">Inactive</span>
                        )}
                      </th>
                      <td className="py-3 pr-3 text-right tabular-nums">
                        {count(row?.edge_responses)}
                      </td>
                      <td className="py-3 pr-3 text-right tabular-nums">
                        {count(row?.origin_requests)}
                      </td>
                      <td className="py-3 pr-3 text-right tabular-nums">
                        {count(row?.refresh_wakes)}
                      </td>
                      <td className="py-3 pr-3 text-right text-xs tabular-nums">
                        <WakeRefillActivity
                          row={row}
                          evidence={plan.data?.wake_refill_evidence?.[rule.id]}
                          paused={paused}
                        />
                      </td>
                      <td className="py-3 text-xs">{bypassReason(row)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {comparing && (
            <AwakeComparison
              key={comparing.id}
              slug={slug}
              accountId={accountId}
              rule={comparing}
            />
          )}
        </div>
      )}

      {selected && dialog?.action === 'check' && (
        <CacheCheckDialog
          key={selected.id}
          slug={slug}
          rule={selected}
          appURL={app?.url}
          onClose={close}
        />
      )}
      {selected && dialog?.action === 'refresh' && (
        <EdgeRuleDialog
          key={selected.id}
          open
          rule={selected}
          slug={slug}
          apps={[{ slug }]}
          nextPriority={selected.priority}
          onClose={close}
        />
      )}
      {selected && dialog?.action === 'publish' && canRefreshOnPublish(selected) && (
        <CacheRefreshDialog
          key={selected.id}
          slug={slug}
          accountId={accountId}
          rule={selected}
          availableRules={rules}
          appURL={app?.url}
          onClose={close}
        />
      )}
      {selected && dialog?.action === 'refill-impact' && (
        <WakeRefillPauseComparison
          slug={slug}
          accountId={accountId}
          rule={selected}
          pausedAt={plan.data?.wake_refill_controls?.[selected.id]?.changed_at}
          onClose={close}
        />
      )}
      {selected && dialog?.action === 'purge' && app?.id && (
        <Modal
          open
          title="Purge this path"
          description={selected.match_path}
          onClose={close}
          footer={
            <Button
              variant="outline"
              onClick={() => setDialog({ ruleId: selected.id, action: 'check' })}
            >
              Test this URL
            </Button>
          }
        >
          <PurgeCacheControl
            key={selected.match_path}
            slug={slug}
            appId={app.id}
            fixedPath={selected.match_path}
          />
        </Modal>
      )}
    </Panel>
  );
}

function WakeRefillPauseComparison({
  slug,
  accountId,
  rule,
  pausedAt,
  onClose,
}: {
  slug: string;
  accountId: string;
  rule: Rule;
  pausedAt?: string;
  onClose: () => void;
}) {
  const comparison = useCacheWakeRefillImpact(slug, accountId, rule.id, pausedAt);
  const result = comparison.data;
  const number = (value: number) => value.toLocaleString(undefined, { maximumFractionDigits: 1 });
  const signed = (value: number) => `${value > 0 ? '+' : ''}${number(value)}`;
  const wakeRate = (window: components['schemas']['CacheWakeRefillWindow']) =>
    (window.wakes / window.eligible_gets) * 1000;
  return (
    <Modal open title="After-wake pause impact" description={rule.match_path} onClose={onClose}>
      <div className="space-y-3 text-sm" aria-live="polite">
        {comparison.isPending && <p>Reading refill and wake activity…</p>}
        {(comparison.error || result?.state === 'unavailable') && (
          <p>
            Gateway observations are unavailable for both windows.{' '}
            <button type="button" className="underline" onClick={() => void comparison.refetch()}>
              Retry
            </button>
          </p>
        )}
        {result?.state === 'baseline_unavailable' && (
          <p>
            The comparison needs a full day with after-wake refill enabled for the current plan and
            rule before the pause.
          </p>
        )}
        {result?.state === 'collecting' && (
          <p>Gregale is collecting the first full day after the pause.</p>
        )}
        {result?.state === 'low_traffic' && result.before && result.after && (
          <p>
            Each window needs at least 20 eligible GETs. Before {count(result.before.eligible_gets)}{' '}
            · After {count(result.after.eligible_gets)}.
          </p>
        )}
        {result?.state === 'ready' && result.before && result.after && (
          <>
            <table className="w-full text-left">
              <caption className="pb-2 text-left text-xs text-muted-foreground">
                Two 24-hour windows, excluding the hour of the pause
              </caption>
              <thead>
                <tr>
                  <th scope="col">Metric</th>
                  <th scope="col">Before</th>
                  <th scope="col">After</th>
                  <th scope="col">Change</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row" className="font-normal">
                    Extra origin GETs
                  </th>
                  <td>{count(result.before.extra_origin_gets)}</td>
                  <td>{count(result.after.extra_origin_gets)}</td>
                  <td>
                    {signed(result.after.extra_origin_gets - result.before.extra_origin_gets)}
                  </td>
                </tr>
                <tr>
                  <th scope="row" className="font-normal">
                    Wakes per 1,000 eligible GETs
                  </th>
                  <td>{number(wakeRate(result.before))}</td>
                  <td>{number(wakeRate(result.after))}</td>
                  <td>{signed(wakeRate(result.after) - wakeRate(result.before))}</td>
                </tr>
              </tbody>
            </table>
            <p className="text-xs text-muted-foreground">
              Before {count(result.before.eligible_gets)} eligible GETs · After{' '}
              {count(result.after.eligible_gets)}. Traffic and release changes can also affect these
              observations.
            </p>
          </>
        )}
      </div>
    </Modal>
  );
}

function AwakeComparison({
  slug,
  accountId,
  rule,
}: {
  slug: string;
  accountId: string;
  rule: Rule;
}) {
  const comparison = useCacheAwakeComparison(slug, accountId, rule);
  const result = comparison.data;
  return (
    <div className="space-y-2 rounded-md border border-border p-3 text-sm" aria-live="polite">
      <p className="font-medium">App awake time around enabling {rule.match_path}</p>
      {comparison.isPending && <p>Reading the rule history and awake time…</p>}
      {comparison.error && (
        <p>
          Awake time comparison is unavailable.{' '}
          <button type="button" className="underline" onClick={() => void comparison.refetch()}>
            Retry
          </button>
        </p>
      )}
      {result?.state === 'unknown-enable' && (
        <p>
          The retained history doesn’t confirm when this rule was enabled for its current match.
        </p>
      )}
      {result?.state === 'collecting' && (
        <p>Gregale needs a full 24-hour window of settled telemetry after the change.</p>
      )}
      {result?.state === 'unavailable' && (
        <p>Both 24-hour windows need complete request telemetry and billed awake time.</p>
      )}
      {result?.state === 'different-traffic' && (
        <p>
          Traffic volumes differ across the two windows, or there were too few requests to compare.
          Before {count(result.before.requests)} · After {count(result.after.requests)}.
        </p>
      )}
      {result?.state === 'comparable' && (
        <>
          <p>
            24 hours before {result.before.awake.gb_hours.toFixed(2)} GB-h (
            {count(result.before.requests)} requests)
          </p>
          <p>
            24 hours after {result.after.awake.gb_hours.toFixed(2)} GB-h (
            {count(result.after.requests)} requests)
          </p>
          <p className="text-xs text-muted-foreground">
            App-wide billed awake time, including other routes and background work.
          </p>
          <AwakeSources awake={result.after.awake} />
        </>
      )}
    </div>
  );
}

function AwakeSources({ awake }: { awake: components['schemas']['RouteAwakeResponse'] }) {
  const sources = [
    ...awake.routes.map((route) => ({
      name: `${route.method} ${route.route}`,
      gbHours: route.gb_hours,
    })),
    ...awake.sources.map((source) => ({
      name: source.name || source.source.replaceAll('_', ' '),
      gbHours: source.gb_hours,
    })),
  ]
    .filter((source) => source.gbHours > 0)
    .sort((a, b) => b.gbHours - a.gbHours)
    .slice(0, 3);
  if (!sources.length) return null;
  return (
    <p className="text-xs text-muted-foreground">
      Largest attributed contributors in the after window{' '}
      {sources.map((source) => `${source.name} (${source.gbHours.toFixed(2)} GB-h)`).join(', ')}
    </p>
  );
}
