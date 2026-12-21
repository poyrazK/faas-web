import { useId, useState } from 'react';
import { InlinePhase, queryPhase } from '@/components/dashboard/primitives';
import { Button } from '@/components/ui/button';
import { Timestamp } from '@/components/ui/timestamp';
import { useBucketLifecycleHistory } from '@/lib/api/object-storage';
import type { components } from '@/lib/api/schema';
import { CleanupAffectedObjects } from './cleanup-affected-objects';

type ObjectOutcomes = components['schemas']['ObjectLifecycleObjectOutcomes'];

const OBJECT_OUTCOME_LABELS = [
  ['permanent_deletions', 'Permanent deletions'],
  ['delete_markers_created', 'Delete markers created'],
  ['expired_delete_markers_removed', 'Expired delete markers removed'],
  ['noncurrent_delete_markers_removed', 'Older delete markers removed'],
  ['current_expirations_without_marker', 'Current expirations without a marker'],
  ['unclassified_version_removals', 'Version removals with unknown type'],
  ['exact_version_absences_verified', 'Exact versions verified absent'],
  ['pending', 'Deletions pending'],
  ['deferred_by_object_lock', 'Deferred by Object Lock'],
] as const satisfies readonly [keyof ObjectOutcomes, string][];

function CleanupObjectOutcomes({ outcomes }: { outcomes: ObjectOutcomes }) {
  return (
    <dl aria-label="Object cleanup outcomes" className="flex flex-col gap-1">
      {OBJECT_OUTCOME_LABELS.map(([key, label]) => {
        const count = outcomes[key] ?? 0;
        return count > 0 ? (
          <div key={key} className="flex justify-between gap-2">
            <dt>{label}</dt>
            <dd className="tabular-nums">{count.toLocaleString()}</dd>
          </div>
        ) : null;
      })}
    </dl>
  );
}

export function CleanupHistory({ slug, bucket }: { slug: string; bucket: string }) {
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState('');
  const [selectedScan, setSelectedScan] = useState('');
  const panelId = useId();
  const history = useBucketLifecycleHistory(slug, bucket, cursor, open);
  const items = history.data?.items ?? [];
  const next = history.data?.next_cursor;
  const phase = queryPhase({
    loading: history.isPending,
    error: history.error,
    isEmpty: !items.length,
  });

  return (
    <div className="flex flex-col gap-3">
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        Cleanup history
      </Button>
      <section id={panelId} aria-label="Cleanup history" hidden={!open}>
        {open ? (
          <>
            <InlinePhase
              phase={phase}
              error={history.error}
              emptyMessage="No cleanup runs recorded."
              onRetry={() => void history.refetch()}
            />
            {phase === 'ready' ? (
              <ul aria-label="Cleanup runs" className="divide-y divide-border">
                {items.map(
                  ({
                    scan,
                    pending_multipart_aborts,
                    verified_multipart_aborts,
                    released_part_bytes,
                    object_outcomes,
                  }) => (
                    <li key={scan.id} className="flex flex-col gap-1 py-3 text-sm">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-medium">
                          {scan.state === 'scanning'
                            ? scan.phase === 'multipart'
                              ? 'Checking uploads'
                              : 'Checking objects'
                            : scan.state === 'completed'
                              ? 'Scan finished'
                              : 'Scan cancelled'}
                        </span>
                        <span className="text-muted-foreground">
                          Started <Timestamp value={scan.created_at} />
                        </span>
                      </div>
                      <span className="text-muted-foreground">
                        Rule revision {scan.revision} · {scan.scanned_keys} object keys checked ·{' '}
                        {scan.scanned_uploads} uploads checked
                      </span>
                      {object_outcomes ? (
                        <CleanupObjectOutcomes outcomes={object_outcomes} />
                      ) : null}
                      <span>
                        Multipart aborts · {verified_multipart_aborts} verified ·{' '}
                        {pending_multipart_aborts} pending
                      </span>
                      <span className="text-muted-foreground">
                        {released_part_bytes === undefined
                          ? 'Released part reservations unavailable'
                          : `${BigInt(released_part_bytes).toLocaleString()} bytes released from tracked part reservations`}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-1 self-start"
                        aria-expanded={selectedScan === scan.id}
                        aria-controls={`${panelId}-deletions-${scan.id}`}
                        onClick={() => setSelectedScan(selectedScan === scan.id ? '' : scan.id)}
                      >
                        {selectedScan === scan.id
                          ? 'Hide affected objects'
                          : 'View affected objects'}
                      </Button>
                      <div id={`${panelId}-deletions-${scan.id}`} hidden={selectedScan !== scan.id}>
                        {selectedScan === scan.id ? (
                          <CleanupAffectedObjects slug={slug} bucket={bucket} scan={scan.id} />
                        ) : null}
                      </div>
                    </li>
                  )
                )}
              </ul>
            ) : null}
            {cursor || next ? (
              <div className="flex flex-wrap gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!cursor}
                  onClick={() => {
                    setSelectedScan('');
                    setCursor('');
                  }}
                >
                  Latest runs
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!next}
                  onClick={() => {
                    if (next) {
                      setSelectedScan('');
                      setCursor(next);
                    }
                  }}
                >
                  Older runs
                </Button>
              </div>
            ) : null}
          </>
        ) : null}
      </section>
    </div>
  );
}
