import { useId, useState } from 'react';
import { InlinePhase, queryPhase } from '@/components/dashboard/primitives';
import { Button } from '@/components/ui/button';
import { Timestamp } from '@/components/ui/timestamp';
import {
  useObjectBucketUploadCapacity,
  type ObjectBucketUploadCapacity,
} from '@/lib/api/object-storage';
import { formatUsageBytes } from '@/lib/usage-format';

function remainingCapacity(capacity: ObjectBucketUploadCapacity) {
  const { bucket_available_bytes: bucket, shared_available_bytes: shared } = capacity;
  if (!capacity.fresh || bucket === undefined || shared === undefined) return;
  const scope = capacity.billing_scope === 'organization' ? 'Organization' : 'Account';
  const limit =
    bucket === shared
      ? `Bucket and ${scope.toLowerCase()} limits`
      : bucket < shared
        ? 'Bucket limit'
        : `${scope} limit`;
  return { bucket, shared, limit };
}

export function CapacityPreview({ capacity }: { capacity: ObjectBucketUploadCapacity }) {
  const remaining = remainingCapacity(capacity);
  if (!remaining)
    return (
      <p className="text-sm text-muted-foreground">
        Storage accounting is stale. Remaining capacity is unavailable.
      </p>
    );

  return (
    <p className="flex flex-wrap gap-x-2 gap-y-0.5 text-sm text-muted-foreground">
      <span className="font-medium text-foreground">
        {formatUsageBytes(Math.min(remaining.bucket, remaining.shared))} available after
        reservations
      </span>
      <span>{remaining.limit}</span>
    </p>
  );
}

function capacityBytes(value: number | undefined) {
  return value === undefined ? 'Unavailable' : formatUsageBytes(value);
}

interface BucketCapacityProps {
  slug: string;
  bucket: string;
  onManageUploads?: () => void;
  onReviewVersions?: () => void;
  onOpenCleanupRules?: () => void;
}

function BucketCapacityDetails({
  slug,
  bucket,
  onManageUploads,
  onReviewVersions,
  onOpenCleanupRules,
}: BucketCapacityProps) {
  const query = useObjectBucketUploadCapacity(slug, bucket, true);
  const phase = queryPhase({ loading: query.isPending, error: query.error, isEmpty: !query.data });
  const capacity = query.data;
  const inventory = capacity?.version_inventory;
  const remaining = capacity && remainingCapacity(capacity);
  const scope = capacity?.billing_scope === 'organization' ? 'organization' : 'account';
  return (
    <section
      aria-label="Capacity breakdown"
      className="well flex flex-col gap-3 rounded-xl bg-muted/40 p-4 text-sm"
    >
      <InlinePhase
        phase={phase}
        error={query.error}
        loadingMessage="Checking storage capacity…"
        emptyMessage="Upload capacity unavailable."
        onRetry={() => void query.refetch()}
      />
      {phase === 'ready' && capacity ? (
        <>
          <CapacityPreview capacity={capacity} />
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Stored in last inventory</dt>
              <dd>{capacityBytes(capacity.inventory_bytes)}</dd>
              {capacity.inventory_observed_at ? (
                <dd className="text-xs text-muted-foreground">
                  Counted <Timestamp value={capacity.inventory_observed_at} mode="absolute" />
                </dd>
              ) : null}
              {inventory ? (
                <dd className="mt-2">
                  <dl className="flex max-w-xs flex-col gap-1 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">Current files</dt>
                      <dd>{formatUsageBytes(inventory.current_bytes)}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">Retained versions</dt>
                      <dd>{formatUsageBytes(inventory.retained_version_bytes)}</dd>
                    </div>
                    {inventory.delete_marker_bytes > 0 ? (
                      <div className="flex justify-between gap-2">
                        <dt className="text-muted-foreground">Delete marker overhead</dt>
                        <dd>{formatUsageBytes(inventory.delete_marker_bytes)}</dd>
                      </div>
                    ) : null}
                  </dl>
                </dd>
              ) : onReviewVersions ? (
                <dd className="mt-1 text-xs text-muted-foreground">
                  Version breakdown unavailable
                </dd>
              ) : null}
            </div>
            <div>
              <dt className="text-muted-foreground">Counted toward bucket limit</dt>
              <dd>{capacityBytes(capacity.fresh ? capacity.bucket_capacity_bytes : undefined)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Reserved for multipart parts</dt>
              <dd>{capacityBytes(capacity.multipart_reserved_bytes)}</dd>
            </div>
            {capacity.fixed_multipart_upload_bytes ? (
              <div>
                <dt className="text-muted-foreground">
                  Declared size of unfinished fixed-size uploads
                </dt>
                <dd>{capacityBytes(capacity.fixed_multipart_upload_bytes)}</dd>
                <dd className="text-xs text-muted-foreground">
                  Write reservations account for these uploads. Replacing a file can take less
                  additional capacity than the upload’s full size.
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="text-muted-foreground">Bucket capacity left</dt>
              <dd>{capacityBytes(remaining?.bucket)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Shared {scope} capacity left</dt>
              <dd>{capacityBytes(remaining?.shared)}</dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-2">
            {onReviewVersions ? (
              <Button variant="link" size="sm" className="px-0" onClick={onReviewVersions}>
                Review all versions
              </Button>
            ) : null}
            {onOpenCleanupRules ? (
              <Button variant="link" size="sm" className="px-0" onClick={onOpenCleanupRules}>
                Open cleanup rules
              </Button>
            ) : null}
            {onManageUploads && capacity.unfinished_uploads > 0 ? (
              <Button variant="link" size="sm" className="px-0" onClick={onManageUploads}>
                Manage unfinished uploads
              </Button>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
            >
              Refresh capacity
            </Button>
          </div>
        </>
      ) : null}
    </section>
  );
}

export function BucketCapacity(props: BucketCapacityProps) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  return (
    <div className="flex flex-col gap-2">
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen(!open)}
      >
        Capacity breakdown
      </Button>
      <div id={panel} hidden={!open}>
        {open ? <BucketCapacityDetails {...props} /> : null}
      </div>
    </div>
  );
}
