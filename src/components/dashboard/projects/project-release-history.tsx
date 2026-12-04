import { useId, useState } from 'react';
import { Link, useRouterState } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { CopyMorph, useCopy } from '@/components/ui/copy-button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/field';
import { Timestamp } from '@/components/ui/timestamp';
import { compactTime, parseTime } from '@/lib/time';
import { useWorkspaceTarget } from '@/lib/api/workspace-apps';
import {
  type LiveProjectReleaseChangeKind,
  type PinnedProjectReleaseReview,
  type ProjectActivationScope,
  type ProjectReleaseActivationDiff,
  type ProjectReleaseActivation,
  useProjectReleaseActivationDiff,
  useProjectReleaseActivations,
} from '@/lib/api/project-release-activations';
import { ErrorState, InlinePhase, Panel } from '../primitives';
import { sameDeploymentId } from '../release-page/panels';

import {
  matchesProjectReleaseActivationDiff,
  projectReleaseDeploymentLabel as deploymentLabel,
  ProjectReleaseImpact,
  ProjectWorkloadDiffLink,
} from './project-release-impact';
import { ProjectReleaseImpactTimeline } from './project-release-impact-timeline';
import { ProjectChangeTimeline } from './project-release-change-timeline';

type Scope = ProjectActivationScope;

type Props = Scope & {
  activation?: string;
  against?: string;
  before?: string;
  review?: PinnedProjectReleaseReview;
  onAgainstChange: (id?: string) => void;
};

export function ProjectReleaseHistory({
  accountId,
  slug,
  environment,
  activation,
  against,
  before,
  review,
  onAgainstChange,
}: Props) {
  const workspace = useWorkspaceTarget(accountId);
  const org = review ? review.org : workspace.org;
  const scope = { accountId, slug, environment, org: review?.org };
  const history = useProjectReleaseActivations(scope);
  const events = history.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(15rem,1fr)_minmax(0,2fr)]">
      {events[0] || review ? (
        <ProjectChangesSinceActivation
          key={JSON.stringify([accountId, slug, environment, org, review])}
          scope={scope}
          latest={events[0]}
          review={review}
          org={org}
          refreshLatest={async () => {
            const refreshed = await history.refetch();
            return refreshed.isSuccess ? refreshed.data.pages[0]?.items[0] : undefined;
          }}
        />
      ) : null}
      <Panel
        title="Release activations"
        actions={<span className="text-sm text-muted-foreground">{environment}</span>}
      >
        {history.isPending ? (
          <InlinePhase phase="loading" loadingMessage="Loading release activations…" />
        ) : history.isError && !events.length ? (
          <ErrorState error={history.error} onRetry={() => void history.refetch()} />
        ) : !events.length ? (
          <p className="text-sm text-muted-foreground">No recorded release activations.</p>
        ) : (
          <ul aria-label="Release activations" className="flex min-w-0 flex-col gap-1">
            {events.map((event) => (
              <li key={event.id}>
                <Link
                  to="/dashboard/projects/$projectSlug"
                  params={{ projectSlug: slug }}
                  search={(current) => ({
                    ...current,
                    tab: 'releases',
                    projectActivation: event.id,
                    projectAgainstActivation: undefined,
                    projectInterveningBefore: undefined,
                  })}
                  resetScroll={false}
                  aria-current={sameDeploymentId(event.id, activation) ? 'true' : undefined}
                  className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-md px-2 py-1.5 text-sm hover:bg-muted aria-[current=true]:bg-muted"
                >
                  <span>{event.rollback_source_release_id ? 'Rollback' : 'Activation'}</span>
                  <Timestamp
                    value={event.recorded_at}
                    mode="absolute"
                    className="text-muted-foreground"
                  />
                  <span
                    className="basis-full font-mono text-xs text-muted-foreground"
                    title={event.release_id}
                  >
                    {event.release_id.slice(0, 8)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {history.isFetchNextPageError && (
          <p role="status" className="mt-2 text-sm text-muted-foreground">
            Older activations could not be loaded.
          </p>
        )}
        {history.hasNextPage && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="mt-3 self-start"
            busy={history.isFetchingNextPage}
            onClick={() => void history.fetchNextPage()}
          >
            Load older activations
          </Button>
        )}
      </Panel>
      {activation && (
        <ProjectActivationChanges
          key={`${activation}:${against ?? ''}:${before ?? ''}`}
          scope={scope}
          activation={activation}
          against={against}
          before={before}
          events={events}
          onAgainstChange={onAgainstChange}
        />
      )}
    </div>
  );
}

function ProjectChangesSinceActivation({
  scope,
  latest,
  review,
  org,
  refreshLatest,
}: {
  scope: Scope;
  latest?: ProjectReleaseActivation;
  review?: PinnedProjectReleaseReview;
  org: string | null;
  refreshLatest: () => Promise<ProjectReleaseActivation | undefined>;
}) {
  const [selection, setSelection] = useState<
    | {
        activation: string;
        through?: string;
        kind?: LiveProjectReleaseChangeKind;
      }
    | undefined
  >(review);
  const title = useId();
  const content = useId();
  return (
    <section className="min-w-0 xl:col-span-2" aria-labelledby={title}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        id={title}
        aria-expanded={selection !== undefined}
        aria-controls={content}
        onClick={() =>
          setSelection((previous) =>
            previous ? undefined : (review ?? (latest ? { activation: latest.id } : undefined))
          )
        }
      >
        Changes since last activation
      </Button>
      <div id={content} hidden={selection === undefined}>
        {review && selection ? (
          <p className="mt-2 text-xs text-muted-foreground">Workspace {review.org ?? 'Personal'}</p>
        ) : null}
        {selection ? (
          <ProjectChangeTimeline
            key={selection.activation}
            scope={scope}
            activation={selection.activation}
            initialThrough={selection.through}
            initialKind={selection.kind}
            shareOrg={org}
            onRefreshActivation={async (kind) => {
              const refreshed = await refreshLatest();
              if (!refreshed) return false;
              setSelection({ activation: refreshed.id, kind });
              return true;
            }}
          />
        ) : null}
      </div>
    </section>
  );
}

const changeLabels = { added: 'Added', changed: 'Updated', removed: 'Removed' } as const;

function ProjectActivationChanges({
  scope,
  activation,
  against,
  before,
  events,
  onAgainstChange,
}: {
  scope: Scope;
  activation: string;
  against?: string;
  before?: string;
  events: ProjectReleaseActivation[];
  onAgainstChange: (id?: string) => void;
}) {
  const query = useProjectReleaseActivationDiff(scope, activation, { against, before });
  const location = useRouterState({ select: (state) => state.location.href });
  const { copy, copied } = useCopy();
  const [manualLink, setManualLink] = useState<string>();
  const diff = query.data;
  const matches = matchesProjectReleaseActivationDiff(scope, diff, activation, against);
  const baselineGraph =
    diff?.against_activation?.release_id ?? diff?.activation.previous_release_id;
  const targetIndex = events.findIndex((event) => sameDeploymentId(event.id, activation));
  const targetTime = diff && matches ? Date.parse(diff.activation.recorded_at) : Number.NaN;
  const earlier =
    targetIndex >= 0
      ? events.slice(targetIndex + 1)
      : events.filter((event) => Date.parse(event.recorded_at) < targetTime);
  const selectedOption = earlier.find((event) => sameDeploymentId(event.id, against));

  return (
    <Panel
      title="Activation changes"
      actions={
        <label className="flex flex-wrap items-center gap-2 text-sm">
          Compare from
          <Select
            value={selectedOption?.id ?? against ?? ''}
            onChange={(event) => onAgainstChange(event.target.value || undefined)}
            className="h-8 max-w-full text-sm"
          >
            <option value="">Previous graph</option>
            {against && !selectedOption && (
              <option value={against}>Activation {against.slice(0, 8)}</option>
            )}
            {earlier.map((event) => {
              const time = parseTime(event.recorded_at);
              return (
                <option key={event.id} value={event.id}>
                  {event.rollback_source_release_id ? 'Rollback' : 'Activation'}{' '}
                  {event.release_id.slice(0, 8)}
                  {time !== undefined && ` · ${compactTime(time)}`}
                </option>
              );
            })}
          </Select>
        </label>
      }
    >
      {query.isPending ? (
        <InlinePhase phase="loading" loadingMessage="Loading activation changes…" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !matches || !diff ? (
        <p role="alert" className="text-sm text-destructive">
          The activation response does not match this selection.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              {diff.activation.rollback_source_release_id ? 'Rollback' : 'Activation'} ·{' '}
              <Timestamp value={diff.activation.recorded_at} mode="absolute" />
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={async () => {
                const href = new URL(location, window.location.origin).href;
                setManualLink((await copy(href)) ? undefined : href);
              }}
            >
              <CopyMorph copied={copied} />
              <span aria-live="polite">{copied ? 'Link copied' : 'Copy activation link'}</span>
            </Button>
          </div>
          {manualLink && (
            <label className="flex flex-col gap-1 text-xs">
              Activation link
              <Input readOnly value={manualLink} onFocus={(event) => event.target.select()} />
            </label>
          )}
          {baselineGraph && (
            <p className="my-2 font-mono text-xs text-muted-foreground">
              <span title={baselineGraph}>{baselineGraph.slice(0, 8)}</span>
              {' → '}
              <span title={diff.activation.release_id}>
                {diff.activation.release_id.slice(0, 8)}
              </span>
            </p>
          )}
          {diff.membership === 'partial' && (
            <p className="my-2 text-sm text-muted-foreground">
              {against
                ? 'This comparison shows workloads recorded at both activations. Some workload history is missing.'
                : 'Membership coverage is partial. This view shows recorded workload switches.'}
            </p>
          )}
          {diff.workloads.length ? (
            <div className="overflow-x-auto">
              <table aria-label="Workload changes" className="w-full text-left text-sm">
                <thead className="border-b text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="py-2 pr-3">
                      Workload
                    </th>
                    <th scope="col" className="py-2 pr-3">
                      Change
                    </th>
                    <th scope="col" className="py-2 pr-3">
                      Before
                    </th>
                    <th scope="col" className="py-2 pr-3">
                      After
                    </th>
                    <th scope="col" className="py-2">
                      <span className="sr-only">Details</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {diff.workloads.map((row) => (
                    <tr key={row.app_id} className="border-b last:border-0">
                      <th scope="row" className="py-2 pr-3 font-medium">
                        {row.app_slug || row.app_id.slice(0, 8)}
                      </th>
                      <td className="py-2 pr-3">{changeLabels[row.change]}</td>
                      <td className="py-2 pr-3 font-mono">{deploymentLabel(row.from)}</td>
                      <td className="py-2 pr-3 font-mono">{deploymentLabel(row.to)}</td>
                      <td className="py-2">
                        {row.diff_available && row.app_slug && row.to ? (
                          <ProjectWorkloadDiffLink
                            scope={scope}
                            diff={diff}
                            row={row}
                            label={`View changes for ${row.app_slug}`}
                          />
                        ) : against && row.from && row.to ? (
                          <span className="text-xs text-muted-foreground">Diff unavailable</span>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="py-2 text-sm text-muted-foreground">
              {against ? 'No verified net workload changes.' : 'No verified workload changes.'}
            </p>
          )}
          <ProjectReleaseImpact scope={scope} diff={diff} />
          {diff.unchanged_count !== undefined && (
            <p className="mt-2 text-sm text-muted-foreground">
              {diff.unchanged_count} unchanged{against && ' at the endpoints'}
            </p>
          )}
          {Boolean(diff.restored_workloads?.length) && (
            <section className="mt-4 flex flex-col gap-1">
              <h3 className="text-sm font-medium">Back at baseline</h3>
              <ul className="text-sm">
                {diff.restored_workloads?.map((row) => (
                  <li key={row.app_id}>
                    {row.app_slug || row.app_id.slice(0, 8)} · {deploymentLabel(row.release)}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {diff.intervening && (
            <InterveningActivations slug={scope.slug} page={diff.intervening} before={before} />
          )}
          {diff.against_activation && <ProjectReleaseImpactTimeline scope={scope} diff={diff} />}
        </>
      )}
    </Panel>
  );
}

function InterveningActivations({
  slug,
  page,
  before,
}: {
  slug: string;
  page: NonNullable<ProjectReleaseActivationDiff['intervening']>;
  before?: string;
}) {
  return (
    <section className="mt-4 flex flex-col gap-1">
      <h3 className="text-sm font-medium">Intervening activations</h3>
      {page.items.length ? (
        <ul className="text-sm">
          {page.items.map((event) => (
            <li key={event.id}>
              <Link
                to="/dashboard/projects/$projectSlug"
                params={{ projectSlug: slug }}
                search={(current) => ({
                  ...current,
                  tab: 'releases',
                  projectActivation: event.id,
                  projectAgainstActivation: undefined,
                  projectInterveningBefore: undefined,
                })}
                className="text-brand underline underline-offset-4"
              >
                {event.rollback_source_release_id ? 'Rollback' : 'Activation'}{' '}
                {event.release_id.slice(0, 8)} ·{' '}
                <Timestamp value={event.recorded_at} mode="absolute" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No intervening activations on this page.</p>
      )}
      <div className="flex flex-wrap gap-3">
        {before && (
          <Link
            to="/dashboard/projects/$projectSlug"
            params={{ projectSlug: slug }}
            search={(current) => ({ ...current, projectInterveningBefore: undefined })}
            resetScroll={false}
            className="text-sm text-brand underline underline-offset-4"
          >
            Newest intervening activations
          </Link>
        )}
        {page.next_before && (
          <Link
            to="/dashboard/projects/$projectSlug"
            params={{ projectSlug: slug }}
            search={(current) => ({ ...current, projectInterveningBefore: page.next_before })}
            resetScroll={false}
            className="text-sm text-brand underline underline-offset-4"
          >
            Older intervening activations
          </Link>
        )}
      </div>
    </section>
  );
}
