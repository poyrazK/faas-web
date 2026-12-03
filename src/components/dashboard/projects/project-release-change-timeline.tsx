import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Timestamp } from '@/components/ui/timestamp';
import {
  isLiveProjectReleaseChangeKind,
  type LiveProjectReleaseChangeKind,
  type ProjectActivationScope,
  useProjectReleaseActivationDiff,
} from '@/lib/api/project-release-activations';
import type { components } from '@/lib/api/schema';
import { ErrorState, InlinePhase } from '../primitives';
import { ReleaseFeatureFlagChanges } from '../release-feature-flag-changes';
import { ReleaseGatewayPolicyChanges } from '../release-gateway-policy-changes';
import { ProjectActivationTransition } from './project-activation-transition';
import { ProjectGatewayRolloutEvidence } from './project-gateway-rollout-evidence';
import {
  ProjectEnvironmentConfigChanges,
  ProjectEffectiveConfigChanges,
  ProjectReleaseEnvironmentConfig,
  ProjectWorkloadConfigChanges,
  ProjectWorkloadConfigNetChanges,
} from './project-release-environment-config';
import { matchesProjectReleaseActivationDiff } from './project-release-impact';
import { ProjectTimelinePagination } from './project-timeline-pagination';
import {
  ProjectRuntimeConfigAdoption,
  ProjectWorkloadConfigAdoption,
} from './project-runtime-config-adoption';
import { ProjectReleaseReviewCopyActions } from './project-release-review-copy-actions';
import { ProjectSealedVariableSummary } from './project-sealed-variable-summary';

type Kind = components['schemas']['ProjectReleaseChangeKind'];
type Event = components['schemas']['ProjectReleaseChangeEvent'];
type GatewayPolicy = components['schemas']['ProjectReleaseGatewayEditBatch'];

const labels = {
  activation: 'Activations',
  config: 'Environment configuration',
  flag: 'Feature flags',
  gateway: 'Gateway policy',
  sealed: 'Sealed variables',
  workload_config: 'Workload configuration',
} satisfies Record<Kind, string>;

const coverageLabels = {
  complete: 'Complete',
  partial: 'Partial',
  unavailable: 'Unavailable',
  not_applicable: 'Not applicable',
} satisfies Record<components['schemas']['ProjectReleaseChangeSource']['coverage'], string>;

export function ProjectChangeTimeline({
  scope,
  activation,
  against,
  initialThrough,
  initialKind,
  shareOrg,
  onRefreshActivation,
}: {
  scope: ProjectActivationScope;
  activation: string;
  against?: string;
  initialThrough?: string;
  initialKind?: LiveProjectReleaseChangeKind;
  shareOrg?: string | null;
  onRefreshActivation?: (kind?: LiveProjectReleaseChangeKind) => Promise<boolean>;
}) {
  const filterId = useId();
  const [kind, setKind] = useState<Kind | ''>(initialKind ?? '');
  const [cursors, setCursors] = useState<string[]>([]);
  const [through, setThrough] = useState(initialThrough);
  const [windowRevision, setWindowRevision] = useState(0);
  const [refreshingWindow, setRefreshingWindow] = useState(false);
  const sinceActivation = onRefreshActivation !== undefined;
  const query = useProjectReleaseActivationDiff(scope, activation, {
    against,
    review: 'timeline',
    changeKind: kind || undefined,
    changeBefore: cursors.at(-1),
    sinceActivation,
    changeThrough: through,
    changeWindowRevision: windowRevision,
  });
  const result = query.data;
  const page = result?.change_timeline;
  const gatewayPolicy = result?.gateway_policy;
  const matches =
    matchesProjectReleaseActivationDiff(scope, result, activation, against) &&
    (!sinceActivation || (Boolean(page?.through) && (!through || page?.through === through)));
  const next = matches ? page?.next_before : undefined;
  const batches = new Map(page?.gateway_policies?.map((policy) => [policy.id, policy]));
  const changeKinds = Object.entries(labels).filter(([value]) =>
    sinceActivation ? value !== 'activation' : value !== 'workload_config'
  );

  function pinWindow() {
    if (sinceActivation && !through && matches && page?.through) {
      setThrough(page.through);
    }
  }

  function refreshEvidence() {
    if (sinceActivation && !through && matches && page?.through) {
      setThrough(page.through);
    } else {
      void query.refetch();
    }
  }

  async function refreshWindow() {
    setRefreshingWindow(true);
    try {
      if (await onRefreshActivation?.(isLiveProjectReleaseChangeKind(kind) ? kind : undefined)) {
        setCursors([]);
        setThrough(undefined);
        setWindowRevision((previous) => previous + 1);
      }
    } finally {
      setRefreshingWindow(false);
    }
  }

  return (
    <div className="mt-3 space-y-3">
      <div className="flex flex-wrap items-baseline gap-2 text-sm">
        <label htmlFor={filterId}>Change type</label>
        <select
          id={filterId}
          value={kind}
          className="rounded-md border bg-background px-2 py-1"
          onChange={(event) => {
            pinWindow();
            setKind(event.currentTarget.value as Kind | '');
            setCursors([]);
          }}
        >
          <option value="">All changes</option>
          {changeKinds.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {sinceActivation ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refreshWindow()}
            busy={refreshingWindow}
            disabled={query.isFetching}
          >
            Refresh changes
          </Button>
        ) : null}
        {matches && page?.items.some((event) => event.gateway?.rollout) ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={refreshEvidence}
            disabled={query.isFetching}
          >
            {query.isFetching ? 'Refreshing gateway rollout…' : 'Refresh gateway rollout'}
          </Button>
        ) : null}
      </div>
      {sinceActivation && matches && result && page?.through ? (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">
            After <Timestamp value={result.activation.recorded_at} mode="absolute" /> · Through{' '}
            <Timestamp value={page.through} mode="absolute" />
          </p>
          {!query.isError ? (
            <ProjectReleaseReviewCopyActions
              key={JSON.stringify([result.activation.id, page.through, kind])}
              scope={scope}
              review={{
                activation: result.activation.id,
                through: page.through,
                kind: isLiveProjectReleaseChangeKind(kind) ? kind : undefined,
                org: shareOrg ?? null,
              }}
            />
          ) : null}
        </div>
      ) : null}
      {query.isPending ? (
        <InlinePhase phase="loading" loadingMessage="Loading recorded changes…" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !matches || !page ? (
        <p role="alert" className="text-sm text-destructive">
          The timeline response is unavailable for this comparison.
        </p>
      ) : (
        <>
          {sinceActivation &&
            result &&
            (result.environment_config ||
              result.feature_flags ||
              gatewayPolicy ||
              page.effective_config ||
              page.workload_config) && (
              <section aria-label="Net changes" className="space-y-3 rounded-md border p-3">
                <h4 className="text-sm font-semibold">Net changes</h4>
                {result.environment_config && (
                  <ProjectReleaseEnvironmentConfig
                    config={result.environment_config}
                    heading="h5"
                  />
                )}
                {page.effective_config && (
                  <ProjectEffectiveConfigChanges summary={page.effective_config} />
                )}
                {page.workload_config && (
                  <ProjectWorkloadConfigNetChanges summary={page.workload_config} />
                )}
                {result.feature_flags && (
                  <div className="space-y-1">
                    <h5 className="text-sm font-medium">Published feature flags</h5>
                    <ReleaseFeatureFlagChanges flags={result.feature_flags} />
                  </div>
                )}
                {gatewayPolicy && (
                  <div className="space-y-2">
                    <h5 className="text-sm font-medium">Gateway policy</h5>
                    {gatewayPolicy.workloads.length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        {gatewayPolicy.coverage === 'complete'
                          ? 'No gateway policy changes.'
                          : 'Gateway policy comparison unavailable.'}
                      </p>
                    )}
                    {gatewayPolicy.workloads.map((workload) => (
                      <div className="space-y-1" key={workload.app_id}>
                        <h6 className="break-words text-xs font-medium">{workload.app_slug}</h6>
                        {workload.baseline_version !== undefined &&
                          workload.target_version !== undefined && (
                            <p className="text-xs text-muted-foreground">
                              Version {workload.baseline_version} → {workload.target_version}
                            </p>
                          )}
                        <ReleaseGatewayPolicyChanges policy={workload.diff} showSnapshots={false} />
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          {sinceActivation && result?.sealed_variables ? (
            <ProjectSealedVariableSummary summary={result.sealed_variables} />
          ) : null}
          <details
            className="text-xs"
            open={page.sources.some(
              (source) => source.coverage === 'partial' || source.coverage === 'unavailable'
            )}
          >
            <summary className="cursor-pointer text-muted-foreground">Evidence coverage</summary>
            <dl className="mt-2 space-y-1">
              {page.sources.map((source) => (
                <div key={source.kind} className="flex flex-wrap gap-x-2">
                  <dt>{labels[source.kind]}</dt>
                  <dd className="text-muted-foreground">
                    {coverageLabels[source.coverage]}
                    {source.coverage === 'partial' && source.available_from && (
                      <>
                        {' · History available from '}
                        <Timestamp value={source.available_from} mode="absolute" />
                      </>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </details>
          {page.runtime_config_adoption && (
            <ProjectRuntimeConfigAdoption
              adoption={page.runtime_config_adoption}
              refreshing={query.isFetching}
              onRefresh={refreshEvidence}
            />
          )}
          {page.workload_config_adoption && (
            <ProjectWorkloadConfigAdoption
              adoption={page.workload_config_adoption}
              refreshing={query.isFetching}
              onRefresh={refreshEvidence}
            />
          )}
          {page.items.length > 0 ? (
            <ol aria-label="Release changes in time order" className="divide-y">
              {page.items.map((event) => (
                <li key={`${event.kind}:${event.id}`} className="py-2">
                  <ChangeRow
                    scope={scope}
                    event={event}
                    gatewayPolicy={batches.get(event.gateway?.policy_batch_id ?? '')}
                  />
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-muted-foreground">No recorded changes on this page.</p>
          )}
        </>
      )}
      <ProjectTimelinePagination
        label="changes"
        onNewer={
          cursors.length > 0 ? () => setCursors((previous) => previous.slice(0, -1)) : undefined
        }
        onOlder={
          next && !query.isError
            ? () => {
                pinWindow();
                setCursors((previous) => [...previous, next]);
              }
            : undefined
        }
      />
    </div>
  );
}

function ChangeRow({
  scope,
  event,
  gatewayPolicy,
}: {
  scope: ProjectActivationScope;
  event: Event;
  gatewayPolicy?: GatewayPolicy;
}) {
  const time = <Timestamp value={event.recorded_at} mode="absolute" />;
  if (event.activation)
    return <ProjectActivationTransition scope={scope} item={event.activation} />;
  if (event.sealed) {
    const label = { added: 'Added', rotated: 'Rotated', removed: 'Removed' }[
      event.sealed.operation
    ];
    return (
      <p className="break-words text-sm">
        <span className="font-medium">{label} sealed variable</span> ·{' '}
        <code>{event.sealed.key}</code> · {time}
      </p>
    );
  }
  if (event.config) {
    return (
      <details className="text-sm">
        <summary className="cursor-pointer font-medium">
          Environment configuration version {event.config.version} · {time}
        </summary>
        <div className="mt-2">
          <ProjectEnvironmentConfigChanges
            changes={event.config.changes}
            coverage={event.config.coverage}
          />
        </div>
      </details>
    );
  }
  if (event.workload_config) {
    const change = event.workload_config;
    return (
      <details className="text-sm">
        <summary className="cursor-pointer break-words font-medium">
          {change.app_slug} workload configuration revision {change.to_revision} · {time}
        </summary>
        <div className="mt-2">
          <ProjectWorkloadConfigChanges diff={change} />
        </div>
      </details>
    );
  }
  if (event.flag) {
    return (
      <details className="text-sm">
        <summary className="cursor-pointer font-medium">
          Feature flag version {event.flag.version} · {time}
        </summary>
        <div className="mt-2">
          {event.flag.restored_from !== undefined && (
            <p>Restored from version {event.flag.restored_from}</p>
          )}
          <ReleaseFeatureFlagChanges flags={event.flag.diff} />
        </div>
      </details>
    );
  }
  if (event.gateway) {
    const operation = { created: 'Created', updated: 'Updated', deleted: 'Deleted' }[
      event.gateway.operation
    ];
    return (
      <details className="text-sm">
        <summary className="cursor-pointer font-medium">
          {operation} gateway rule · {event.gateway.app_slug || event.gateway.app_id.slice(0, 8)} ·{' '}
          {time}
        </summary>
        <div className="mt-2 space-y-1">
          <p className="break-all text-xs text-muted-foreground">
            Rule <code>{event.gateway.rule_id}</code>
          </p>
          <ProjectGatewayRolloutEvidence rollout={event.gateway.rollout} />
          {gatewayPolicy?.app_id === event.gateway.app_id ? (
            <ReleaseGatewayPolicyChanges policy={gatewayPolicy.diff} showSnapshots={false} />
          ) : (
            <p className="text-xs text-muted-foreground">Policy details unavailable.</p>
          )}
        </div>
      </details>
    );
  }
  return (
    <p className="text-sm text-muted-foreground">
      {labels[event.kind]} · {time}
    </p>
  );
}
