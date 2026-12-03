import { formatPercent } from '@/lib/usage-format';
import { useState, type ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useCapabilityStage } from '@/lib/api/capabilities';
import { api, unwrap } from '@/lib/api/client';
import {
  deploymentScope,
  useReleaseDiff,
  useServingRows,
  type ReleaseDiff,
} from '@/lib/api/deployment-detail';
import type { Deployment } from '@/lib/api/queries';
import { ApiError, type Problem } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';
import { cliReleaseDiffCommand } from '@/lib/cli-commands';
import { Button } from '@/components/ui/button';
import { CopyMorph, useCopy } from '@/components/ui/copy-button';
import { Input } from '@/components/ui/input';
import { Timestamp } from '@/components/ui/timestamp';
import { CliCommand } from './cli-command';
import { InlinePhase, queryPhase } from './primitives';
import { ReleaseFeatureFlagChanges } from './release-feature-flag-changes';
import { ReleaseGatewayPolicyChanges } from './release-gateway-policy-changes';
import { ReleasePerformanceImpact } from './release-performance-impact';
import { SegmentedControl } from './tabs';
import { ReleaseBaselinePicker } from './release-page/baseline-picker';
import { ReleaseActivationPicker } from './release-page/activation-picker';
import { releaseLink } from './release-page/links';
import { sameDeploymentId } from './release-page/panels';
import type { SavedPerformance } from './release-page/performance-search';

type Package = ReleaseDiff['dependencies']['added'][number];
type ConfigKey = ReleaseDiff['config']['variables'][number];
type DatabaseRun = NonNullable<ReleaseDiff['database']['to_run']>;
const BASELINE_LABELS = {
  explicit_pair: 'Selected by you',
  recorded_at_first_traffic: 'Recorded at first traffic',
  recorded_at_project_activation: 'Recorded at project activation',
  inferred_from_history: 'Inferred from history',
} as const;
const CONFIG_EVIDENCE_LABELS = {
  recorded_at_startup: 'recorded at startup',
  inferred_from_history: 'inferred from app config history',
  unavailable: 'unavailable',
} as const;
const CONFIG_ORIGIN_LABELS = {
  app: 'App',
  project_environment: 'Project environment',
} as const;
const RUN_LABELS = {
  not_configured: 'No release command',
  pending: 'Waiting to run',
  not_run: 'Did not run',
  unavailable: 'Run evidence unavailable',
  queued: 'Queued',
  restoring: 'Starting',
  running: 'Running',
  succeeded: 'Succeeded',
  failed: 'Failed',
  timed_out: 'Timed out',
  cancelled: 'Cancelled',
} satisfies Record<DatabaseRun['status'], string>;

/** The release's customer handle: `v42` when it has one, else its short id. */
export function releaseLabel(side: { deployment_id: string; revision?: number }): string {
  return side.revision ? `v${side.revision}` : side.deployment_id.slice(0, 8);
}

/** The API only builds GitHub compare links (releasediff.go:97); anything else is not a link. */
function safeCompareUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && url.hostname === 'github.com' ? url.href : undefined;
  } catch {
    return undefined;
  }
}

const short = (commit?: string) => (commit ? commit.slice(0, 7) : '—');

export interface ReleaseDiffSelection {
  against?: string;
  activation?: string;
  onChange: (against?: string) => void;
  onActivationChange?: (activation?: string) => void;
  performance?: SavedPerformance;
  href: (against: string, performance?: SavedPerformance, activation?: string) => string;
}

/** Compare one release with its predecessor, a current serving release or a selected deployment. */
export function DeploymentDiff({
  deploymentId,
  slug,
  deployment,
  selection,
  canChooseActivation,
}: {
  deploymentId: string;
  /** With the release itself, enables comparing with what serves now. */
  slug?: string;
  deployment?: Deployment;
  selection?: ReleaseDiffSelection;
  canChooseActivation?: boolean;
}) {
  const stage = useCapabilityStage('deploy-diff');
  const [picked, setPicked] = useState<{ against?: string; activation?: string }>({});
  const [picker, setPicker] = useState<'release' | 'activation'>();
  const { against, activation } = selection ?? picked;
  const onChange = selection?.onChange ?? ((id) => setPicked({ against: id }));
  const onActivationChange =
    selection?.onActivationChange ?? ((id) => setPicked({ activation: id }));
  const query = useReleaseDiff(deploymentId, against, activation);
  const diff = query.data;
  const from = diff?.from;
  const baseline = diff?.baseline;
  const projectActivation = baseline?.project_activation;
  const showActivationPicker = Boolean(
    (canChooseActivation || projectActivation || activation) &&
    (!selection || selection.onActivationChange)
  );
  const recorded =
    baseline?.source === 'recorded_at_first_traffic' ||
    baseline?.source === 'recorded_at_project_activation';
  const previousServing = recorded ? (baseline.serving_before ?? []) : [];
  const servingRead = useServingRows(
    slug ?? '',
    deployment ? deploymentScope(deployment) : 'default',
    { enabled: Boolean(slug && deployment) }
  );
  const serving = slug && deployment ? servingRead.data : undefined;
  const others = (serving?.rows ?? []).filter((row) => !sameDeploymentId(row.id, deploymentId));
  const predecessor = against || recorded ? undefined : from?.deployment_id;
  const choices = others.filter((row) => !sameDeploymentId(row.id, predecessor));
  const phase = queryPhase({ error: query.error, loading: query.isPending, isEmpty: !diff });
  const split = (serving?.rows.length ?? 0) > 1;
  const soleServing =
    serving?.complete && serving.rows.length === 1 && serving.rows[0].traffic_percent === 100
      ? serving.rows[0].id
      : undefined;
  const predecessorServes = Boolean(
    predecessor && others.some((row) => sameDeploymentId(row.id, predecessor))
  );
  const command =
    slug && diff
      ? cliReleaseDiffCommand(
          slug,
          diff.to.deployment_id,
          from?.deployment_id,
          projectActivation?.id
        )
      : undefined;

  return (
    <section aria-label="What changed" className="well rounded-xl bg-muted/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 label-mono text-muted-foreground">
          What changed
          {stage && <span className="rounded-full bg-muted px-2 py-0.5">{stage}</span>}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {(choices.length > 0 || against) && (
            <SegmentedControl
              label="Compare with"
              value={choices.find((row) => sameDeploymentId(row.id, against))?.id ?? against ?? ''}
              options={[
                {
                  key: '',
                  label: activation ? 'Recorded activation' : 'Default comparison',
                },
                ...choices.map((row) => ({
                  key: row.id,
                  label: `Serving ${releaseLabel({ deployment_id: row.id, revision: row.revision })}${split ? ` · ${formatPercent(row.traffic_percent ?? 0)}` : ''}`,
                })),
              ]}
              onChange={(id) => onChange(id || undefined)}
            />
          )}
          {selection && slug && (
            <Button
              type="button"
              size="xs"
              variant="outline"
              aria-expanded={picker === 'release'}
              onClick={() => setPicker((value) => (value === 'release' ? undefined : 'release'))}
            >
              Choose a release
            </Button>
          )}
          {showActivationPicker && (
            <Button
              type="button"
              size="xs"
              variant="outline"
              aria-expanded={picker === 'activation'}
              onClick={() =>
                setPicker((value) => (value === 'activation' ? undefined : 'activation'))
              }
            >
              Choose activation
            </Button>
          )}
          {phase === 'ready' && selection && (from || projectActivation) && (
            <CopyComparisonLink
              key={projectActivation?.id ?? from?.deployment_id}
              href={selection.href(from?.deployment_id ?? '', undefined, projectActivation?.id)}
            />
          )}
        </div>
      </div>
      {picker === 'release' && slug && (
        <ReleaseBaselinePicker
          slug={slug}
          deploymentId={deploymentId}
          against={against}
          onSelect={onChange}
        />
      )}
      {picker === 'activation' && (
        <ReleaseActivationPicker
          deploymentId={deploymentId}
          selected={projectActivation?.id ?? activation}
          explicit={Boolean(activation)}
          onSelect={(id) => {
            onActivationChange(id);
            setPicker(undefined);
          }}
        />
      )}
      {!against && predecessorServes && from && (
        <p className="mt-1 text-xs text-muted-foreground">
          {releaseLabel(from)} serves now, so this is what the release would change.
        </p>
      )}
      {!against && !recorded && serving && !serving.complete && others.length === 0 && (
        <p className="mt-1 text-xs text-muted-foreground">
          What serves now is not in the releases read from the app’s history.
        </p>
      )}
      {phase !== 'ready' || !diff ? (
        <div className="mt-3">
          <InlinePhase
            phase={phase}
            error={query.error}
            loadingMessage="Comparing releases…"
            emptyMessage="No comparison is available."
            onRetry={() => void query.refetch()}
          />
        </div>
      ) : (
        <>
          {baseline && (
            <p className="mt-3 text-xs text-muted-foreground">
              {BASELINE_LABELS[baseline.source]}
              {projectActivation && <> · {projectActivation.environment}</>}
              {projectActivation && baseline.recorded_at && (
                <>
                  {' '}
                  · <Timestamp value={baseline.recorded_at} mode="absolute" />
                </>
              )}
            </p>
          )}
          <DiffBody diff={diff} slug={slug} />
          {from && !sameDeploymentId(from.deployment_id, diff.to.deployment_id) && (
            <Section title="Performance impact">
              <ReleasePerformanceImpact
                key={JSON.stringify([
                  diff.app,
                  from.deployment_id,
                  diff.to.deployment_id,
                  projectActivation?.id,
                  selection?.performance,
                ])}
                saved={selection?.performance}
                renderShare={
                  selection &&
                  ((performance) => (
                    <CopyComparisonLink
                      href={selection.href(from.deployment_id, performance, projectActivation?.id)}
                      label="Copy performance link"
                      inputLabel="Performance link"
                    />
                  ))
                }
                slug={diff.app}
                baselineId={from.deployment_id}
                baselineLabel={releaseLabel(from)}
                targetId={diff.to.deployment_id}
                targetLabel={releaseLabel(diff.to)}
              />
            </Section>
          )}
          {slug && from && (
            <RollbackImpact
              key={`${slug}:${diff.to.deployment_id}:${from.deployment_id}`}
              slug={slug}
              from={from}
              to={diff.to}
              soleServing={soleServing}
            />
          )}
          {previousServing.length > 1 && (
            <ul
              aria-label={
                projectActivation
                  ? 'Serving before project activation'
                  : 'Serving before first traffic'
              }
              className="mt-3 flex flex-wrap gap-2"
            >
              {previousServing
                .filter((release) => !sameDeploymentId(release.deployment_id, deploymentId))
                .map((release) => (
                  <li key={release.deployment_id}>
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => onChange(release.deployment_id)}
                    >
                      Compare with {releaseLabel(release)} · {release.scope} ·{' '}
                      {formatPercent(release.traffic_percent)}
                    </Button>
                  </li>
                ))}
            </ul>
          )}
        </>
      )}
      {phase === 'ready' && diff && command && (from || projectActivation || !recorded) && (
        <div className="mt-4">
          <CliCommand
            command={command}
            label="The same comparison from the CLI"
            copyLabel={`release diff command for ${releaseLabel(diff.to)}`}
          />
        </div>
      )}
    </section>
  );
}

type RollbackPair = {
  current: ReleaseDiff['to'];
  target: ReleaseDiff['to'];
};

type RestorePreview = components['schemas']['RollbackDatabaseRestorePreview'];

function RollbackImpact({
  slug,
  from,
  to,
  soleServing,
}: {
  slug: string;
  from: ReleaseDiff['to'];
  to: ReleaseDiff['to'];
  soleServing?: string;
}) {
  const check = useMutation({
    mutationFn: async ({ pair, restore }: { pair: RollbackPair; restore: boolean }) => {
      const params = {
        path: { slug },
        query: {
          expected_current_deployment_id: pair.current.deployment_id,
          target_deployment_id: pair.target.deployment_id,
        },
      };
      if (restore) {
        return {
          preview: await unwrap(
            api.GET('/v1/apps/{slug}/database-switches/rollback-preview', { params })
          ),
        };
      }
      return { warnings: await unwrap(api.GET('/v1/apps/{slug}/rollbacks/preflight', { params })) };
    },
  });
  const pair =
    check.variables?.pair ??
    (sameDeploymentId(from.deployment_id, soleServing)
      ? { current: from, target: to }
      : { current: to, target: from });
  const problem = check.error instanceof ApiError ? check.error.problem : undefined;
  const stale = problem?.code === 'rollback_deployment_changed';
  const crossed = problem?.crossed_releases ?? [];
  const checkingRestore = check.variables?.restore;
  const blocked = problem?.status === 409 || problem?.code === 'managed_postgres_quota_exceeded';
  return (
    <Section title="Rollback impact">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Button
          size="xs"
          variant="outline"
          onClick={() => check.mutate({ pair, restore: false })}
          disabled={check.isPending}
        >
          {check.isPending && !checkingRestore
            ? 'Checking rollback impact…'
            : check.isIdle || checkingRestore
              ? 'Check rollback impact'
              : 'Check again'}
        </Button>
        <Button
          size="xs"
          variant="outline"
          onClick={() => check.mutate({ pair, restore: true })}
          disabled={check.isPending}
        >
          {check.isPending && checkingRestore
            ? 'Checking database restore…'
            : 'Preview database restore'}
        </Button>
        <span className="text-muted-foreground">
          {releaseLabel(pair.current)} → {releaseLabel(pair.target)}
        </span>
      </div>
      {(check.isSuccess || check.isError) && (
        <div role="status" className="mt-2 space-y-1 text-xs">
          {check.data?.preview ? (
            <RestoreImpactDetails preview={check.data.preview} slug={slug} />
          ) : check.isSuccess ? (
            <>
              <p className="font-medium">Rollback preflight passed</p>
              <p>This rollback crosses no release tasks.</p>
              {check.data.warnings && check.data.warnings.length > 0 && (
                <ul className="list-disc pl-4">
                  {check.data.warnings.map((warning) => (
                    <li key={`${warning.code}:${warning.deployment_id ?? ''}`}>
                      {warning.message}
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <>
              <p className="font-medium">
                {stale
                  ? 'Serving release changed'
                  : checkingRestore
                    ? blocked
                      ? 'Database restore blocked'
                      : 'Database restore preview unavailable'
                    : blocked
                      ? 'Rollback blocked'
                      : 'Rollback check unavailable'}
              </p>
              <p>
                {stale
                  ? 'Refresh the comparison against the release that now serves traffic.'
                  : crossed.length > 0 && !checkingRestore
                    ? 'Any database changes from these tasks remain in place during a code rollback.'
                    : problem?.detail ||
                      problem?.title ||
                      'Could not read the rollback check. Try again.'}
              </p>
              {checkingRestore && !stale && problem?.hint && (
                <p className="text-muted-foreground">{problem.hint}</p>
              )}
              {crossed.length > 0 && <RollbackReleaseTasks runs={crossed} slug={slug} />}
            </>
          )}
        </div>
      )}
    </Section>
  );
}

function RestoreImpactDetails({ preview, slug }: { preview: RestorePreview; slug: string }) {
  return (
    <div className="space-y-2">
      <p className="font-medium">Database restore preview</p>
      <dl className="grid gap-1 sm:grid-cols-[auto_1fr] sm:gap-x-3">
        <dt className="text-muted-foreground">Source database</dt>
        <dd className="font-mono">{preview.source_database.name}</dd>
        <dt className="text-muted-foreground">Restored copy</dt>
        <dd className="font-mono">{preview.target_name}</dd>
        <dt className="text-muted-foreground">Restore point (UTC)</dt>
        <dd className="font-mono">
          <time dateTime={preview.restore_point}>{preview.restore_point}</time>
        </dd>
      </dl>
      <p>
        Writes after the restore point remain in the original database. The app would use the
        restored copy.
      </p>
      <p className="font-medium">Release tasks the restore would roll back past</p>
      <RollbackReleaseTasks runs={preview.undone_releases} slug={slug} />
    </div>
  );
}

function RollbackReleaseTasks({
  runs,
  slug,
}: {
  runs: NonNullable<Problem['crossed_releases']>;
  slug: string;
}) {
  return (
    <>
      <ul className="list-disc pl-4">
        {runs.map((run) => (
          <li key={run.deployment_id}>
            <Link
              {...releaseLink(run.deployment_id, { slug, panel: 'release-command' })}
              className="text-brand underline underline-offset-4"
            >
              {releaseLabel(run)}
            </Link>
            {' · '}
            {run.status.replaceAll('_', ' ')}
            {' · '}
            <Timestamp value={run.started_at} mode="absolute" />
          </li>
        ))}
      </ul>
      {runs.some((run) => run.status === 'failed' || run.status === 'timed_out') && (
        <p className="text-muted-foreground">
          A failed or timed-out task may have committed changes.
        </p>
      )}
    </>
  );
}

function CopyComparisonLink({
  href,
  label = 'Copy comparison link',
  inputLabel = 'Comparison link',
}: {
  href: string;
  label?: string;
  inputLabel?: string;
}) {
  const { copied, copy } = useCopy();
  const [manualLink, setManualLink] = useState('');
  async function copyLink() {
    const url = new URL(href, window.location.origin).href;
    setManualLink((await copy(url)) ? '' : url);
  }
  return (
    <>
      <Button type="button" size="xs" variant="outline" onClick={() => void copyLink()}>
        <CopyMorph copied={copied} />
        <span aria-live="polite">{copied ? 'Link copied' : label}</span>
      </Button>
      {manualLink && (
        <label className="flex w-full flex-col gap-1 text-xs font-medium">
          {inputLabel}
          <Input readOnly value={manualLink} onFocus={(event) => event.currentTarget.select()} />
        </label>
      )}
    </>
  );
}

const retainedSectionLabels: Record<string, string> = {
  code: 'Code',
  config: 'Configuration',
  dependencies: 'Packages',
  api_contract: 'API contract',
  route_policy: 'Gateway policy',
  feature_flags: 'Feature flags',
  database: 'Release command comparison',
  bindings: 'PostgreSQL bindings',
};

function DiffBody({ diff, slug }: { diff: ReleaseDiff; slug?: string }) {
  const compare = safeCompareUrl(diff.code.compare_url);
  const retained = diff.retained_baseline;
  const from = diff.from ?? retained?.release;
  const unavailable = retained?.unavailable_sections;
  return (
    <div className="mt-2 flex flex-col gap-4">
      <p className="text-sm">
        {from ? (
          <>
            <span className="font-mono">{releaseLabel(diff.to)}</span> against{' '}
            <span className="font-mono">{releaseLabel(from)}</span>: {diff.summary}
          </>
        ) : diff.baseline?.source === 'recorded_at_first_traffic' ||
          diff.baseline?.source === 'recorded_at_project_activation' ? (
          <>
            <span className="font-mono">{releaseLabel(diff.to)}</span> · {diff.summary}
          </>
        ) : (
          <>
            <span className="font-mono">{releaseLabel(diff.to)}</span> is the app&apos;s first
            release, so there is nothing earlier to compare with.
          </>
        )}
      </p>
      {retained && (
        <div role="status" className="text-xs text-muted-foreground">
          <p>The baseline deployment was pruned. This comparison uses retained evidence.</p>
          {unavailable && unavailable.length > 0 && (
            <p>
              Evidence unavailable for{' '}
              {unavailable
                .map((key) => retainedSectionLabels[key] ?? key.replaceAll('_', ' '))
                .join(', ')}
              .
            </p>
          )}
        </div>
      )}
      {from && (
        <>
          <Section
            title="Code"
            unknown={
              unavailable?.includes('code')
                ? 'Comparable code identity was unavailable.'
                : undefined
            }
          >
            {diff.code.changed || diff.code.image_changed ? (
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <span className="font-mono">
                  {short(diff.code.from_commit)} → {short(diff.code.to_commit)}
                </span>
                {diff.code.image_changed && (
                  <span className="text-muted-foreground">The image changed.</span>
                )}
                {compare && (
                  <a
                    href={compare}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="text-brand underline underline-offset-4"
                  >
                    Compare on GitHub
                  </a>
                )}
              </p>
            ) : (
              <Unchanged />
            )}
          </Section>
          {diff.api_contract && <APIContractDiff contract={diff.api_contract} />}
          {diff.route_policy && <GatewayPolicyDiff policy={diff.route_policy} />}
          {diff.feature_flags && <FeatureFlagsDiff flags={diff.feature_flags} />}
          <Section
            title="Configuration"
            hint={
              <>
                <span className="block">Variables and secrets by key. Values are never shown.</span>
                {diff.config.from_evidence && diff.config.to_evidence && (
                  <span className="block">
                    Baseline {CONFIG_EVIDENCE_LABELS[diff.config.from_evidence.source]} · Target{' '}
                    {CONFIG_EVIDENCE_LABELS[diff.config.to_evidence.source]}
                  </span>
                )}
              </>
            }
            unknown={diff.config.known ? undefined : diff.config.note}
          >
            {diff.config.variables.length + diff.config.secrets.length === 0 ? (
              <Unchanged />
            ) : (
              <ul className="flex flex-col gap-1 text-xs">
                {diff.config.variables.map((key) => (
                  <KeyChange key={`v-${key.key}`} configKey={key} kind="variable" />
                ))}
                {diff.config.secrets.map((key) => (
                  <KeyChange key={`s-${key.key}`} configKey={key} kind="secret" />
                ))}
              </ul>
            )}
          </Section>
          <Section
            title="Packages"
            hint={
              diff.dependencies.truncated
                ? 'From the two builds’ SBOMs. Lists are cut at most 100 per list.'
                : 'From the two builds’ SBOMs.'
            }
            unknown={diff.dependencies.known ? undefined : diff.dependencies.note}
          >
            <Packages deps={diff.dependencies} />
          </Section>
          <Section
            title="Runtime settings"
            hint={retained ? `Verified fields · ${retained.runtime_fields.join(', ')}` : undefined}
          >
            {diff.runtime.length === 0 ? (
              <Unchanged />
            ) : (
              <dl className="grid gap-1 text-xs">
                {diff.runtime.map((field) => (
                  <div key={field.field} className="flex min-w-0 flex-wrap gap-x-2">
                    <dt className="font-mono">{field.field}</dt>
                    <dd className="min-w-0 font-mono text-muted-foreground [overflow-wrap:anywhere]">
                      {field.from || '—'} → {field.to || '—'}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </Section>
        </>
      )}
      <DatabaseDiff diff={diff} slug={slug} />
      {diff.bindings && (
        <Section title="PostgreSQL bindings">
          <div className="flex flex-col gap-3 text-xs">
            <PostgresBindingGroup
              label="Runtime"
              group={diff.bindings.runtime}
              hasBaseline={Boolean(from)}
            />
            <PostgresBindingGroup
              label="Migration task"
              group={diff.bindings.migration}
              hasBaseline={Boolean(from)}
            />
          </div>
        </Section>
      )}
    </div>
  );
}

type APIContract = components['schemas']['ReleaseDiffAPIContract'];
type ContractFinding = components['schemas']['ReleaseDiffContractFinding'];

const contractSourceLabels = {
  deployment_document: 'Deployment OpenAPI document',
  deployment_snapshot: 'Captured OpenAPI snapshot',
  unavailable: 'Unavailable',
} satisfies Record<APIContract['baseline']['source'], string>;

const contractFindingLabels: Record<string, string> = {
  operation_removed: 'Endpoint removed',
  response_removed: 'Response removed',
  path_added: 'Endpoint added',
  method_added: 'Method added',
  field_removed: 'Response field removed',
  parameter_required: 'Input is now required',
  property_required: 'Request field is now required',
  request_body_required: 'Request body is now required',
  compatible_request_change: 'Compatible request change',
  response_comparison_incomplete: 'Response comparison incomplete',
  request_comparison_incomplete: 'Request comparison incomplete',
};

function APIContractDiff({ contract }: { contract: APIContract }) {
  const { status, request_status, breaking_count, addition_count, unknown_count } = contract;
  return (
    <Section title="API contract">
      <div className="space-y-2 text-xs">
        <dl className="grid gap-x-2 gap-y-1 sm:grid-cols-[auto_1fr]">
          {(['baseline', 'target'] as const).map((side) => {
            const evidence = contract[side];
            return (
              <div className="contents" key={side}>
                <dt className="capitalize text-muted-foreground">{side}</dt>
                <dd>
                  {contractSourceLabels[evidence.source]}
                  {evidence.document_source &&
                    (evidence.document_source === 'cold_boot'
                      ? ' · Cold boot capture'
                      : ' · Manual upload')}
                  {evidence.captured_at && (
                    <>
                      {' '}
                      · <Timestamp value={evidence.captured_at} mode="absolute" />
                    </>
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
        {status === 'unavailable' ? (
          <p>
            API contract comparison unavailable. It requires matching records for both releases.
          </p>
        ) : (
          <>
            {status === 'partial' && (
              <p>
                API contract comparison incomplete.
                {request_status === 'unavailable' && ' Request input evidence is unavailable.'}
              </p>
            )}
            {status === 'complete' && breaking_count + addition_count === 0 && (
              <p>No API contract changes found.</p>
            )}
            {breaking_count > 0 && (
              <div>
                <h4 className="font-medium">Breaking changes ({breaking_count})</h4>
                <ContractFindings findings={contract.breaking} />
              </div>
            )}
            {addition_count > 0 && (
              <details>
                <summary className="cursor-pointer font-medium">
                  Compatible additions ({addition_count})
                </summary>
                <ContractFindings findings={contract.additions} />
              </details>
            )}
            {unknown_count > 0 && (
              <details>
                <summary className="cursor-pointer font-medium">
                  Unclassified findings ({unknown_count})
                </summary>
                <ContractFindings findings={contract.unknowns} />
              </details>
            )}
            {contract.truncated && (
              <p className="text-muted-foreground">Showing up to 100 findings per list.</p>
            )}
          </>
        )}
      </div>
    </Section>
  );
}

function ContractFindings({ findings }: { findings: ContractFinding[] }) {
  return (
    <ul className="space-y-1 border-l border-border pl-3">
      {findings.map(
        ({ kind, path, method, response_status, location, side, before, after }, index) => (
          <li
            key={`${kind}:${path}:${method}:${response_status}:${location}:${index}`}
            className="flex flex-wrap gap-x-2 [overflow-wrap:anywhere]"
          >
            {path && <span className="font-mono">{[method, path].filter(Boolean).join(' ')}</span>}
            <span>{contractFindingLabels[kind] ?? kind.replaceAll('_', ' ')}</span>
            {response_status && <span>HTTP {response_status}</span>}
            {side && <span className="capitalize">{side}</span>}
            {location && <code className="text-muted-foreground">{location}</code>}
            {before !== undefined && after !== undefined && (
              <span className="text-muted-foreground">
                {kind === 'parameter_required' ||
                kind === 'property_required' ||
                kind === 'request_body_required'
                  ? 'Optional → Required'
                  : `${String(before)} → ${String(after)}`}
              </span>
            )}
          </li>
        )
      )}
    </ul>
  );
}

function FeatureFlagsDiff({ flags }: { flags: components['schemas']['ReleaseDiffFeatureFlags'] }) {
  return (
    <Section title="Feature flags" hint="Published environment bundles captured at first traffic.">
      <ReleaseFeatureFlagChanges flags={flags} />
    </Section>
  );
}

function GatewayPolicyDiff({
  policy,
}: {
  policy: components['schemas']['ReleaseDiffRoutePolicy'];
}) {
  return (
    <Section
      title="Gateway policy"
      hint="App-owned edge rules captured when each release first went live."
    >
      <ReleaseGatewayPolicyChanges policy={policy} />
    </Section>
  );
}

function PostgresBindingGroup({
  label,
  group,
  hasBaseline,
}: {
  label: string;
  group: components['schemas']['ReleaseDiffPostgresBindings'];
  hasBaseline: boolean;
}) {
  return (
    <div className="space-y-1">
      <h4 className="font-medium">{label}</h4>
      {hasBaseline && !group.from_known && (
        <p className="text-muted-foreground">Baseline binding unknown</p>
      )}
      {!group.to_known && <p className="text-muted-foreground">Target binding unknown</p>}
      {group.to_known && group.items.length === 0 && (
        <p className="text-muted-foreground">No recorded target bindings</p>
      )}
      {group.items.length > 0 && (
        <ul className="space-y-1">
          {group.items.map((item) => (
            <li key={item.key} className="flex flex-wrap gap-x-2">
              <span className="font-mono">{item.key}</span>
              <span>
                {!hasBaseline || item.change === 'unchanged'
                  ? postgresBindingName(item.to)
                  : `${postgresBindingName(item.from)} → ${postgresBindingName(item.to)}`}
              </span>
              {item.database_changed && (
                <span className="text-muted-foreground">Database switched</span>
              )}
              {item.access_changed && <span className="text-muted-foreground">Access changed</span>}
              {item.credential_change && (
                <span className="text-muted-foreground">Credentials {item.credential_change}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function postgresBindingName(ref: components['schemas']['ReleaseDiffPostgresRef'] | undefined) {
  if (!ref) return '—';
  return `${ref.database_name || ref.database_id} (${ref.access.replaceAll('_', ' ')})`;
}

function DatabaseDiff({ diff, slug }: { diff: ReleaseDiff; slug?: string }) {
  const db = diff.database;
  const { from, to } = diff;
  const hasCommand = Boolean(db.from_release_command || db.to_release_command);
  const hasEvidence = hasCommand && Boolean(db.from_run || db.to_run);
  const targetStatus = db.to_run?.status;
  const targetFailure = targetStatus === 'failed' || targetStatus === 'timed_out';
  return (
    <Section title="Release command" hint="The step that runs database migrations.">
      {db.changed || (!from && hasCommand) ? (
        <p className="font-mono text-xs [overflow-wrap:anywhere]">
          {from ? `${db.from_release_command || '—'} → ` : ''}
          {db.to_release_command || '—'}
        </p>
      ) : hasEvidence ? (
        <p className="text-xs">
          Command unchanged
          {targetFailure &&
            ` · ${releaseLabel(to)} release task ${RUN_LABELS[targetStatus].toLowerCase()}`}
        </p>
      ) : (
        <Unchanged />
      )}
      {hasEvidence && (
        <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
          {from && db.from_run && (
            <DatabaseRunDetails label="Baseline" side={from} run={db.from_run} slug={slug} />
          )}
          {db.to_run && <DatabaseRunDetails label="Target" side={to} run={db.to_run} slug={slug} />}
        </dl>
      )}
    </Section>
  );
}

function DatabaseRunDetails({
  label,
  side,
  run,
  slug,
}: {
  label: string;
  side: ReleaseDiff['to'];
  run: DatabaseRun;
  slug?: string;
}) {
  const name = releaseLabel(side);
  return (
    <div className="min-w-0">
      <dt className="font-medium">
        {label} {name}
      </dt>
      <dd>
        {RUN_LABELS[run.status] ?? RUN_LABELS.unavailable}
        {run.started_at && (
          <span className="block text-muted-foreground">
            Started <Timestamp value={run.started_at} mode="absolute" />
          </span>
        )}
        {run.finished_at && (
          <span className="block text-muted-foreground">
            Finished <Timestamp value={run.finished_at} mode="absolute" />
          </span>
        )}
        {run.task_id && slug && (
          <Link
            {...releaseLink(side.deployment_id, { slug, panel: 'release-command' })}
            className="text-brand underline underline-offset-4"
            aria-label={`View ${name} release task details`}
          >
            View run details
          </Link>
        )}
      </dd>
    </div>
  );
}

function Section({
  title,
  hint,
  unknown,
  children,
}: {
  title: string;
  hint?: ReactNode;
  unknown?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 border-t border-border pt-3">
      <p className="text-sm font-medium">{title}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      <div className="mt-2">
        {unknown !== undefined ? (
          <p className="text-xs text-muted-foreground">Unknown{unknown ? `: ${unknown}.` : '.'}</p>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

function Unchanged() {
  return <p className="text-xs text-muted-foreground">Unchanged.</p>;
}

function KeyChange({ configKey, kind }: { configKey: ConfigKey; kind: string }) {
  const from = configKey.from_origin && CONFIG_ORIGIN_LABELS[configKey.from_origin];
  const to = configKey.to_origin && CONFIG_ORIGIN_LABELS[configKey.to_origin];
  const origin = from && to && from !== to ? `${from} → ${to}` : (to ?? from);
  return (
    <li className="flex flex-wrap gap-x-2">
      <span className="font-mono">{configKey.key}</span>
      <span className="text-muted-foreground">
        {kind} {configKey.change}
      </span>
      {origin && <span className="text-muted-foreground">{origin}</span>}
    </li>
  );
}

function Packages({ deps }: { deps: ReleaseDiff['dependencies'] }) {
  const rows: [string, Package[]][] = [
    ['Added', deps.added],
    ['Removed', deps.removed],
    ['Upgraded', deps.changed],
  ];
  if (rows.every(([, list]) => list.length === 0)) return <Unchanged />;
  return (
    <div className="flex flex-col gap-2 text-xs">
      {rows
        .filter(([, list]) => list.length > 0)
        .map(([label, list]) => (
          <div key={label}>
            <p className="text-muted-foreground">
              {label} ({list.length})
            </p>
            <ul className="mt-1 flex flex-col gap-0.5">
              {list.map((pkg) => (
                <li key={pkg.name} className="font-mono [overflow-wrap:anywhere]">
                  {pkg.name}{' '}
                  <span className="text-muted-foreground">
                    {pkg.from && pkg.to ? `${pkg.from} → ${pkg.to}` : (pkg.to ?? pkg.from ?? '')}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
    </div>
  );
}
