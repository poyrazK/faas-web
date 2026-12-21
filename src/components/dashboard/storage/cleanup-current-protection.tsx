import { Button } from '@/components/ui/button';
import { Timestamp } from '@/components/ui/timestamp';
import { useVersionLegalHold, useVersionRetention } from '@/lib/api/object-storage';

export function CleanupCurrentProtection({
  slug,
  bucket,
  objectKey,
  version,
}: {
  slug: string;
  bucket: string;
  objectKey: string;
  version: string;
}) {
  const legal = useVersionLegalHold(slug, bucket, objectKey, version, true, { onDemand: true });
  const retention = useVersionRetention(slug, bucket, objectKey, version, true, { onDemand: true });
  const checking = legal.isFetching || retention.isFetching;
  const hold =
    legal.isFetchedAfterMount &&
    !legal.isPaused &&
    !legal.error &&
    legal.data?.version_id === version
      ? legal.data.legal_hold.status
      : undefined;
  const policy =
    retention.isFetchedAfterMount &&
    !retention.isPaused &&
    !retention.error &&
    retention.data?.version_id === version
      ? retention.data.retention
      : undefined;
  const deadline = policy?.retain_until_date;
  const until = deadline ? Date.parse(deadline) : undefined;
  // An event hold release must report the fixed retention deadline it produced.
  const verifiedNoDeadline = Boolean(policy && !deadline && policy.event_hold !== 'OFF');

  return (
    <section aria-label="Current protection" className="flex flex-col gap-2 rounded-lg border p-3">
      <div aria-live="polite" className="flex flex-col gap-1">
        <p className="font-medium">Current protection</p>
        {checking ? (
          <p>Checking protection…</p>
        ) : (
          <dl className="flex flex-col gap-2">
            <div>
              <dt className="font-medium">Legal hold</dt>
              <dd>{hold === undefined ? 'Unavailable' : hold === 'ON' ? 'Active' : 'Inactive'}</dd>
              {hold ? (
                <dd className="text-muted-foreground">
                  Checked <Timestamp value={legal.dataUpdatedAt} mode="absolute" />
                </dd>
              ) : null}
            </div>
            <div>
              <dt className="font-medium">Event hold</dt>
              <dd>
                {!policy ? 'Unavailable' : policy.event_hold === 'ON' ? 'Active' : 'Inactive'}
              </dd>
            </div>
            <div>
              <dt className="font-medium">Fixed retention</dt>
              <dd>
                {until !== undefined && Number.isFinite(until) ? (
                  <>
                    {until > retention.dataUpdatedAt ? 'Active until' : 'Expired on'}{' '}
                    <Timestamp value={deadline} mode="absolute" />
                  </>
                ) : verifiedNoDeadline ? (
                  'No fixed deadline'
                ) : (
                  'Unavailable'
                )}
              </dd>
              {policy ? (
                <dd className="text-muted-foreground">
                  Checked <Timestamp value={retention.dataUpdatedAt} mode="absolute" />
                </dd>
              ) : null}
            </div>
          </dl>
        )}
      </div>
      <p className="text-muted-foreground">
        Cleanup rechecks protection before deleting this version.
      </p>
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        disabled={checking}
        onClick={() => {
          void legal.refetch();
          void retention.refetch();
        }}
      >
        Check again
      </Button>
    </section>
  );
}
