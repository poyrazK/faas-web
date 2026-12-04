import { useId, useState, type FormEvent } from 'react';
import { InlinePhase, queryPhase } from '@/components/dashboard/primitives';
import { Button } from '@/components/ui/button';
import { FIELD } from '@/components/ui/field';
import { Timestamp } from '@/components/ui/timestamp';
import { useCapabilityAccess } from '@/lib/api/capabilities';
import { useLifecycleDeletions, type LifecycleDeletionEntry } from '@/lib/api/object-storage';
import { CleanupCurrentProtection } from './cleanup-current-protection';

const OUTCOME_LABELS: Record<LifecycleDeletionEntry['outcome'], string> = {
  pending: 'Pending',
  deferred: 'Deferred by Object Lock',
  completed: 'Completed',
  failed: 'Did not complete',
};

const EFFECT_LABELS: Record<NonNullable<LifecycleDeletionEntry['effect']>, string> = {
  permanent_delete: 'Permanently deleted',
  create_delete_marker: 'Created a delete marker',
  remove_expired_delete_marker: 'Removed an expired delete marker',
  remove_noncurrent_delete_marker: 'Removed an older delete marker',
  expire_current_without_marker: 'Expired the current object',
  remove_version_unknown_type: 'Removed a version with unknown type',
};

const RULE_KINDS: Record<LifecycleDeletionEntry['rule_kind'], string> = {
  current: 'Current object expiration',
  noncurrent: 'Older version expiration',
  expired_marker: 'Expired delete marker cleanup',
};

const REASONS: Record<
  Exclude<NonNullable<LifecycleDeletionEntry['reason']>, 'object_protected'>,
  string
> = {
  provider_uncertain: 'Waiting for storage confirmation.',
  configuration: 'Waiting for storage configuration to settle.',
  preparation_failed: 'Preparation could not finish.',
  preparation_expired: 'Preparation expired before the deletion was sent.',
  provider_rejected: 'Storage rejected the deletion.',
};

function ProtectionDeferral({
  deferral,
}: {
  deferral: NonNullable<LifecycleDeletionEntry['protection_deferral']>;
}) {
  const labels = {
    legal_hold: 'Legal hold was active.',
    event_hold: 'Event hold was active.',
    retention: 'Fixed retention was active.',
  };
  return (
    <div className="flex flex-col gap-1 text-muted-foreground">
      <span>
        {deferral.reason === 'retention' && deferral.retain_until ? (
          <>
            Retained until <Timestamp value={deferral.retain_until} mode="absolute" />
          </>
        ) : (
          labels[deferral.reason]
        )}
      </span>
      <span>
        Protection checked during cleanup <Timestamp value={deferral.observed_at} mode="absolute" />
      </span>
    </div>
  );
}

export function CleanupAffectedObjects({
  slug,
  bucket,
  scan,
}: {
  slug: string;
  bucket: string;
  scan: string;
}) {
  const [filters, setFilters] = useState<{
    prefix: string;
    outcome: LifecycleDeletionEntry['outcome'] | '';
  }>({ prefix: '', outcome: '' });
  const [cursors, setCursors] = useState(['']);
  const [selectedReceipt, setSelectedReceipt] = useState('');
  const panelId = useId();
  const canReadProtection = useCapabilityAccess('object-protection').access === 'on';
  const page = useLifecycleDeletions(slug, bucket, scan, {
    ...filters,
    cursor: cursors.at(-1) ?? '',
  });
  const items = page.data?.items ?? [];
  const next = page.data?.next_cursor;
  const phase = queryPhase({
    loading: page.isPending,
    error: page.error,
    isEmpty: items.length === 0,
  });

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const outcome = values.get('outcome') as LifecycleDeletionEntry['outcome'] | '';
    setFilters({ prefix: String(values.get('prefix') ?? ''), outcome });
    setCursors(['']);
    setSelectedReceipt('');
  };

  return (
    <section
      aria-label="Affected objects"
      className="well flex flex-col gap-3 rounded-xl bg-muted/40 p-4"
    >
      <form className="flex flex-wrap items-end gap-2" onSubmit={applyFilters}>
        <label className="flex min-w-0 flex-col gap-1">
          Key prefix
          <input name="prefix" maxLength={1024} className={FIELD} />
        </label>
        <label className="flex min-w-0 flex-col gap-1">
          Outcome
          <select name="outcome" className={FIELD}>
            <option value="">All outcomes</option>
            {Object.entries(OUTCOME_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="outline" size="sm">
          Apply filters
        </Button>
      </form>
      <InlinePhase
        phase={phase}
        error={page.error}
        emptyMessage="No recorded deletions match these filters."
        onRetry={() => void page.refetch()}
      />
      {phase === 'ready' ? (
        <ul aria-label="Recorded deletions" className="divide-y divide-border">
          {items.map((receipt) => (
            <li key={receipt.id} className="flex min-w-0 flex-col gap-1 py-2">
              <span className="break-all font-mono text-xs">{receipt.key}</span>
              <span className="break-all text-muted-foreground">
                Rule {receipt.rule_id} · {RULE_KINDS[receipt.rule_kind]}
              </span>
              {receipt.version_id ? (
                <span className="break-all text-muted-foreground">
                  Version <code>{receipt.version_id}</code>
                </span>
              ) : null}
              <span className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-medium">
                  {receipt.effect ? EFFECT_LABELS[receipt.effect] : OUTCOME_LABELS[receipt.outcome]}
                </span>
                {receipt.verified ? (
                  <span title="Exact version verified absent">Verified</span>
                ) : null}
              </span>
              {receipt.reason && receipt.reason !== 'object_protected' ? (
                <span className="text-muted-foreground">{REASONS[receipt.reason]}</span>
              ) : null}
              {receipt.protection_deferral ? (
                <ProtectionDeferral deferral={receipt.protection_deferral} />
              ) : null}
              <span className="text-muted-foreground">
                Updated <Timestamp value={receipt.updated_at} />
              </span>
              {canReadProtection && receipt.outcome === 'deferred' && receipt.version_id ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-1 self-start"
                    aria-expanded={selectedReceipt === receipt.id}
                    aria-controls={`${panelId}-${receipt.id}`}
                    onClick={() =>
                      setSelectedReceipt(selectedReceipt === receipt.id ? '' : receipt.id)
                    }
                  >
                    {selectedReceipt === receipt.id
                      ? 'Hide current protection'
                      : 'Check current protection'}
                  </Button>
                  <div id={`${panelId}-${receipt.id}`} hidden={selectedReceipt !== receipt.id}>
                    {selectedReceipt === receipt.id ? (
                      <CleanupCurrentProtection
                        slug={slug}
                        bucket={bucket}
                        objectKey={receipt.key}
                        version={receipt.version_id}
                      />
                    ) : null}
                  </div>
                </>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {cursors.length > 1 || next ? (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={cursors.length < 2}
            onClick={() => {
              setSelectedReceipt('');
              setCursors((pages) => pages.slice(0, -1));
            }}
          >
            Previous page
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!next}
            onClick={() => {
              if (!next) return;
              setSelectedReceipt('');
              setCursors((pages) => [...pages, next]);
            }}
          >
            Next page
          </Button>
        </div>
      ) : null}
    </section>
  );
}
