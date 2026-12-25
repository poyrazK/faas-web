import { useEffect, useState, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { CopyableId } from '@/components/ui/copyable-id';
import { Timestamp } from '@/components/ui/timestamp';
import { useCapabilityAccess } from '@/lib/api/capabilities';
import { useReleaseDiff } from '@/lib/api/deployment-detail';
import { useAppHealth } from '@/lib/api/queries';
import { assessmentCurrent } from '../app-health';
import { releaseLink } from './links';
import { releaseName } from './release-header';
import type { ReleaseContext } from './release-page';

type ReleaseProps = Pick<ReleaseContext, 'slug' | 'deployment' | 'build' | 'summary'>;

function fact(label: string, value: string | undefined | null) {
  return value ? (
    <div className="flex flex-wrap items-center gap-x-2">
      <span className="text-muted-foreground">{label}</span>
      <CopyableId value={value} label={label.toLowerCase()} />
    </div>
  ) : null;
}

function ReleaseReference({ slug, id, label }: { slug: string; id: string; label?: string }) {
  return (
    <Link
      {...releaseLink(id, { slug })}
      className="font-mono text-brand underline-offset-4 hover:underline"
      title={id}
    >
      {label ?? id.slice(0, 8)}
    </Link>
  );
}

function Stage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className="min-w-0 space-y-2 px-0 py-3 sm:px-4 sm:first:pl-0 sm:last:pr-0">
      <h3 className="label-mono text-muted-foreground">{title}</h3>
      <div className="space-y-1.5 text-xs">{children}</div>
    </li>
  );
}

const hexId = (id: string) => id.replaceAll('-', '').toLowerCase();
const sameId = (a: string, b: string) =>
  a === b || (/^[a-f0-9]{32}$/.test(hexId(a)) && hexId(a) === hexId(b));

export function ReleaseVerification({
  slug,
  deployment,
  build,
  summary,
  buildLoading,
  onOpenChanges,
}: ReleaseProps & { buildLoading: boolean; onOpenChanges: () => void }) {
  const { access } = useCapabilityAccess('app-health');
  const scope = deployment.scope || 'default';
  const defaultScope = scope === 'default';
  // The first slice only asserts default-scope HTTP routing. A PR preview
  // or named environment must never borrow the production health result.
  const canRead = defaultScope && deployment.kind !== 'preview' && access === 'on';
  const health = useAppHealth(canRead ? slug : '');
  const diff = useReleaseDiff(deployment.id);
  const config = diff.error ? undefined : diff.data?.config;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!canRead) return;
    const clock = window.setInterval(() => setNow(Date.now()), 5_000);
    return () => window.clearInterval(clock);
  }, [canRead]);

  const data = health.data;
  const observed =
    canRead &&
    !health.error &&
    data &&
    sameId(data.app_id, deployment.app_id) &&
    data.scope === 'default' &&
    assessmentCurrent(data, now)
      ? data
      : undefined;
  const targets = observed?.serving_deployment_ids ?? [];
  const isTarget = targets.some((id) => sameId(id, deployment.id));
  const acceptedBuild = build && sameId(build.deployment_id, deployment.id) ? build : undefined;
  const rollback = canRead ? summary?.rollback_target_id : undefined;

  return (
    <section aria-labelledby="release-verification-title" className="space-y-2">
      <div>
        <h2 id="release-verification-title" className="text-base font-medium">
          What’s actually live?
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Compare this release with the app’s recorded routing. This view never wakes or probes it.
        </p>
      </div>
      <ol className="grid divide-y divide-border border-y border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <Stage title="Requested">
          <p className="font-medium">{releaseName(deployment)}</p>
          {fact('Commit', deployment.commit_sha)}
          {fact('Source SHA-256', deployment.source_sha256)}
          <p className="text-muted-foreground">
            Submitted <Timestamp value={deployment.created_at} mode="absolute" />
          </p>
        </Stage>
        <Stage title="Built">
          <p className="font-medium">
            {acceptedBuild
              ? {
                  succeeded: 'Build succeeded',
                  failed: 'Build failed',
                  queued: 'Build queued',
                  running: 'Build running',
                  cancelled: 'Build cancelled',
                }[acceptedBuild.status]
              : !deployment.build_id
                ? deployment.image_digest
                  ? 'Image attached; no build recorded'
                  : 'No build recorded'
                : buildLoading
                  ? 'Reading build…'
                  : 'Build result unavailable'}
          </p>
          {fact('Release image digest', deployment.image_digest)}
          {acceptedBuild?.finished_at && (
            <p className="text-muted-foreground">
              Finished <Timestamp value={acceptedBuild.finished_at} mode="absolute" />
            </p>
          )}
        </Stage>
        <Stage title="Serving">
          {!canRead ? (
            <p className="text-muted-foreground">
              Default-scope HTTP routing evidence is not available here.
            </p>
          ) : !observed ? (
            <p className="text-muted-foreground">
              {health.isPending
                ? 'Reading serving evidence…'
                : 'Current serving evidence unavailable.'}
            </p>
          ) : (
            <>
              <p className="font-medium">
                {targets.length
                  ? isTarget
                    ? targets.length > 1
                      ? 'This release shares traffic'
                      : 'This is the only recorded traffic target'
                    : 'This release is not a current traffic target'
                  : observed.phase === 'not_deployed' || observed.phase === 'stopped'
                    ? 'No serving release reported'
                    : 'No current traffic target confirmed'}
              </p>
              {targets.length > 0 && (
                <ul
                  aria-label="Recorded traffic targets"
                  className="flex flex-wrap gap-x-3 gap-y-1"
                >
                  {targets.map((id) => (
                    <li key={id}>
                      {sameId(id, deployment.id) ? (
                        <span className="font-mono">{releaseName(deployment)}</span>
                      ) : (
                        <ReleaseReference slug={slug} id={id} />
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-muted-foreground">
                Routing checked <Timestamp value={observed.evaluated_at} mode="absolute" />
              </p>
            </>
          )}
        </Stage>
      </ol>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        {diff.data?.from && config?.known && (
          <button
            type="button"
            className="text-brand underline-offset-4 hover:underline"
            onClick={onOpenChanges}
          >
            Config vs previous: {config.variables.length} variable, {config.secrets.length} secret
            key changes
          </button>
        )}
        {rollback && (
          <p className="text-muted-foreground">
            App rollback target:{' '}
            <ReleaseReference
              slug={slug}
              id={rollback}
              label={
                summary?.rollback_target_revision
                  ? `v${summary.rollback_target_revision}`
                  : undefined
              }
            />
          </p>
        )}
      </div>
    </section>
  );
}
