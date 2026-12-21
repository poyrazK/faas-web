import { useState, type Ref } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle, Circle, Pause, RefreshDouble } from 'iconoir-react';
import { InlinePhase, queryPhase } from '@/components/dashboard/primitives';
import { CapabilityGate } from '@/components/dashboard/capability-gate';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm';
import { Timestamp } from '@/components/ui/timestamp';
import { useToast } from '@/components/ui/toast';
import { formatUsageBytes } from '@/lib/usage-format';
import { cn } from '@/lib/utils';
import {
  clearBucketLifecycle,
  lifecycleKey,
  previewBucketLifecycle,
  setBucketLifecycle,
  setBucketVersioning,
  useBucketLifecycle,
  useBucketVersioning,
  versioningKey,
  type BucketVersioning,
  type LifecyclePreview,
  type ObjectBucket,
  type VersioningStatus,
} from '@/lib/api/object-storage';
import {
  deletesData,
  draftProblems,
  fromDraft,
  ruleSentences,
  toDraft,
  type RuleDraft,
} from './lifecycle-draft';
import { LifecycleEditor } from './lifecycle-editor';
import { CleanupHistory } from './cleanup-history';
import { CleanupReclaimEstimate } from './cleanup-reclaim-estimate';
import { CorsSetting } from './cors-setting';
import { EncryptionSetting } from './encryption-setting';
import { ObjectLockSetting } from './object-lock-setting';
import { NotificationsSetting } from './notifications-setting';
import { storageRefusal } from './refusals';
import { StatusChip } from './status-chip';

export { ruleSentences };

const STATUS_WORD: Record<string, string> = {
  Enabled: 'on',
  Suspended: 'suspended',
  '': 'off',
};

/** What each step of a versioning change is waiting for (faas ObjectBucketVersioning.state). */
const STEP: Record<BucketVersioning['state'], string> = {
  ready: '',
  waiting: 'Waiting for writes already in flight to finish.',
  propagating: 'Propagating the change to storage.',
  inventory: 'Counting every stored version.',
};

/** A change is still running until apid reports it ready at the status it was asked for. */
export function versioningSettling(v: BucketVersioning) {
  return v.state !== 'ready' || v.desired_status !== v.observed_status;
}

function versioningSentence(v: BucketVersioning): string {
  const observed = STATUS_WORD[v.observed_status] ?? v.observed_status;
  if (versioningSettling(v))
    return `Versioning is ${observed}, changing to ${STATUS_WORD[v.desired_status] ?? v.desired_status}`;
  return `Versioning is ${observed}`;
}

function VersioningChip({ v }: { v: BucketVersioning }) {
  if (versioningSettling(v))
    return <StatusChip tone="warning" icon={RefreshDouble} spin label="Changing" />;
  if (v.observed_status === 'Enabled')
    return <StatusChip tone="good" icon={CheckCircle} label="On" />;
  if (v.observed_status === 'Suspended')
    return <StatusChip tone="warning" icon={Pause} label="Suspended" />;
  return <StatusChip tone="muted" icon={Circle} label="Off" />;
}

export function BucketSettings({
  slug,
  bucket,
  enabled = true,
  onDelete,
  deleting,
  cleanupHeadingRef,
}: {
  slug: string;
  bucket: ObjectBucket;
  /** False when the installation has storage turned off: settings read, but do not change. */
  enabled?: boolean;
  onDelete: () => void;
  deleting: boolean;
  cleanupHeadingRef?: Ref<HTMLHeadingElement>;
}) {
  const [editingRules, setEditingRules] = useState(false);
  const [editingCors, setEditingCors] = useState(false);
  const [editingNotifications, setEditingNotifications] = useState(false);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Each setting is its own preview capability: off, its panel explains
          itself and its routes are never called (apid capgates them to 404). */}
      <CapabilityGate capability="object-versioning" title="Versions">
        <section className="storage-setting flex flex-col gap-3 rounded-2xl border border-border p-5">
          <VersioningSetting slug={slug} bucket={bucket} enabled={enabled} />
        </section>
      </CapabilityGate>

      <CapabilityGate capability="object-lifecycle" title="Cleanup rules">
        <section
          className={cn(
            'storage-setting flex min-w-0 flex-col gap-3 rounded-2xl border border-border p-5',
            editingRules && 'lg:col-span-2'
          )}
        >
          <LifecycleSetting
            slug={slug}
            bucket={bucket}
            enabled={enabled}
            onEditing={setEditingRules}
            headingRef={cleanupHeadingRef}
          />
        </section>
      </CapabilityGate>

      <CapabilityGate capability="bucket-encryption" title="Encryption">
        <section className="storage-setting flex min-w-0 flex-col gap-3 rounded-2xl border border-border p-5">
          <EncryptionSetting slug={slug} bucket={bucket} enabled={enabled} />
        </section>
      </CapabilityGate>

      <CapabilityGate capability="object-protection" title="Object Lock">
        <section className="storage-setting flex min-w-0 flex-col gap-3 rounded-2xl border border-border p-5">
          <ObjectLockSetting slug={slug} bucket={bucket} enabled={enabled} />
        </section>
      </CapabilityGate>

      <CapabilityGate capability="bucket-cors" title="Browser access (CORS)">
        <section
          className={cn(
            'storage-setting flex min-w-0 flex-col gap-3 rounded-2xl border border-border p-5',
            editingCors && 'lg:col-span-2'
          )}
        >
          <CorsSetting slug={slug} bucket={bucket} onEditing={setEditingCors} />
        </section>
      </CapabilityGate>

      <CapabilityGate capability="object-storage-compute" title="Change notifications">
        <section
          className={cn(
            'storage-setting flex min-w-0 flex-col gap-3 rounded-2xl border border-border p-5',
            editingNotifications && 'lg:col-span-2'
          )}
        >
          <NotificationsSetting
            slug={slug}
            bucket={bucket}
            enabled={enabled}
            onEditing={setEditingNotifications}
          />
        </section>
      </CapabilityGate>

      <section className="storage-danger flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 lg:col-span-2">
        <div>
          <h3 className="text-sm font-medium">Delete this bucket</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Only an empty bucket can be deleted, including its kept versions. Nothing is emptied for
            you.
          </p>
        </div>
        <Button variant="outline" size="sm" disabled={deleting} onClick={onDelete}>
          Delete bucket
        </Button>
      </section>
    </div>
  );
}

function VersioningSetting({
  slug,
  bucket,
  enabled,
}: {
  slug: string;
  bucket: ObjectBucket;
  enabled: boolean;
}) {
  const versioning = useBucketVersioning(slug, bucket.id);
  const phase = queryPhase({ loading: versioning.isPending, error: versioning.error });
  const cache = useQueryClient();
  const confirm = useConfirm();
  const { toast } = useToast();
  const change = useMutation({
    mutationFn: (status: VersioningStatus) => setBucketVersioning(slug, bucket.id, status),
    onSuccess: (next) => {
      cache.setQueryData(versioningKey(slug, bucket.id), next);
      toast({
        kind: 'success',
        title:
          next.desired_status === 'Enabled' ? 'Turning versioning on' : 'Suspending versioning',
        description: 'Writes to this bucket pause until the change is ready.',
      });
    },
    onError: (error) =>
      toast({
        kind: 'error',
        title: 'Versioning was not changed',
        description: storageRefusal(
          error,
          'Another versioning change is still running, or Object Lock keeps versioning on for this bucket.'
        ),
        error,
      }),
  });

  const ask = async (status: VersioningStatus) => {
    const on = status === 'Enabled';
    const ok = await confirm(
      on
        ? {
            title: `Turn on versioning for ${bucket.name}?`,
            description:
              'Writes and deletes to this bucket pause for at least fifteen minutes while the change propagates and every object is counted. Afterwards an overwrite or delete keeps the previous version, and kept versions count toward your stored bytes.',
            confirmLabel: 'Turn on versioning',
          }
        : {
            title: `Suspend versioning for ${bucket.name}?`,
            description:
              'From then on an overwrite or delete replaces the object for good. The versions already kept stay, and still count toward your stored bytes. Writes pause for at least fifteen minutes while the change propagates.',
            confirmLabel: 'Suspend versioning',
            destructive: true,
          }
    );
    if (ok) change.mutate(status);
  };

  const v = versioning.data;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium">Versions</h3>
        {v && <VersioningChip v={v} />}
      </div>
      {phase !== 'ready' || !v ? (
        <InlinePhase
          phase={phase}
          error={versioning.error}
          onRetry={() => void versioning.refetch()}
        />
      ) : (
        <>
          <p className="text-lg">{versioningSentence(v)}</p>
          <p className="text-sm text-muted-foreground">
            {v.observed_status === 'Enabled'
              ? 'Overwrites and deletes keep the previous version, so a bad write can be undone from the Objects tab.'
              : v.observed_status === 'Suspended'
                ? 'An overwrite replaces the object for good. Versions kept while versioning was on are still there.'
                : 'An overwrite replaces the object for good.'}
          </p>
          {versioningSettling(v) && (
            <div role="status" className="flex flex-col gap-1 text-sm">
              <span>{STEP[v.state] || 'Waiting for storage to report the new setting.'}</span>
              <span className="text-xs text-muted-foreground">
                New writes are paused until it finishes
                {v.propagation_until ? (
                  <>
                    , no sooner than <Timestamp value={v.propagation_until} mode="absolute" />
                  </>
                ) : null}
                .
              </span>
              {v.last_error_code && (
                <span className="text-xs text-muted-foreground">
                  The last attempt failed (<code className="font-mono">{v.last_error_code}</code>);
                  Gregale retries on its own.
                </span>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            {!versioningSettling(v) &&
              (v.observed_status === 'Enabled' ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!enabled || change.isPending}
                  onClick={() => void ask('Suspended')}
                >
                  Suspend versioning
                </Button>
              ) : (
                <Button
                  size="sm"
                  disabled={!enabled || change.isPending}
                  onClick={() => void ask('Enabled')}
                >
                  Turn on versioning
                </Button>
              ))}
            <span className="text-xs text-muted-foreground">
              Changed <Timestamp value={v.updated_at} />
            </span>
          </div>
        </>
      )}
    </>
  );
}

function LifecycleSetting({
  slug,
  bucket,
  enabled,
  onEditing,
  headingRef,
}: {
  slug: string;
  bucket: ObjectBucket;
  enabled: boolean;
  onEditing: (editing: boolean) => void;
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  const lifecycle = useBucketLifecycle(slug, bucket.id);
  const phase = queryPhase({ loading: lifecycle.isPending, error: lifecycle.error });
  const rules = lifecycle.data?.rules ?? [];
  const [drafts, setDrafts] = useState<RuleDraft[] | null>(null);
  const [tried, setTried] = useState(false);
  const cache = useQueryClient();
  const confirm = useConfirm();
  const { toast } = useToast();
  const edit = (next: RuleDraft[] | null) => {
    setDrafts(next);
    setTried(false);
    onEditing(next !== null);
  };
  const save = useMutation({
    mutationFn: (next: RuleDraft[]) =>
      next.length
        ? setBucketLifecycle(slug, bucket.id, next.map(fromDraft))
        : clearBucketLifecycle(slug, bucket.id),
    onSuccess: (policy) => {
      cache.setQueryData(lifecycleKey(slug, bucket.id), policy);
      edit(null);
      toast({
        kind: 'success',
        title: policy.rules.length ? 'Cleanup rules saved' : 'Cleanup rules removed',
      });
    },
    onError: (error) =>
      toast({
        kind: 'error',
        title: 'Cleanup rules were not saved',
        description: storageRefusal(
          error,
          'A cleanup scan is running on this bucket right now. Save again in a moment.'
        ),
        error,
      }),
  });
  const preview = useMutation({
    mutationFn: (next: RuleDraft[]) => previewBucketLifecycle(slug, bucket.id, next.map(fromDraft)),
  });
  const problems = drafts ? draftProblems(drafts) : [];
  const canPreview = drafts?.some(
    (rule) => rule.enabled && (rule.expire !== 'none' || rule.noncurrent || rule.abort)
  );
  // Each edit creates a new draft array. Only show a report for the reviewed draft.
  const showingPreview = drafts === preview.variables;

  const requestPreview = () => {
    if (!drafts || !canPreview) return;
    setTried(true);
    if (problems.some((problem) => problem.length)) return;
    preview.mutate(drafts);
  };

  const submit = async () => {
    if (!drafts) return;
    setTried(true);
    if (problems.some((p) => p.length)) return;
    if (drafts.length === 0) {
      const ok = await confirm({
        title: `Remove every cleanup rule from ${bucket.name}?`,
        description:
          'Nothing is deleted on a schedule any more. Deletions and upload aborts already started still finish.',
        confirmLabel: 'Remove rules',
        destructive: true,
      });
      if (ok) save.mutate(drafts);
      return;
    }
    if (deletesData(drafts)) {
      const ok = await confirm({
        title: `Save cleanup rules for ${bucket.name}?`,
        description:
          'Rules are checked every hour. The objects and versions they match are deleted for good, and deleted data cannot be recovered.',
        confirmLabel: 'Save rules',
        destructive: true,
      });
      if (!ok) return;
    }
    save.mutate(drafts);
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 ref={headingRef} tabIndex={-1} className="text-sm font-medium">
          Cleanup rules
        </h3>
        {phase === 'ready' && !drafts && (
          <Button
            variant="outline"
            size="sm"
            disabled={!enabled}
            onClick={() => edit(rules.map(toDraft))}
          >
            {rules.length ? 'Edit rules' : 'Add rules'}
          </Button>
        )}
      </div>
      {phase !== 'ready' ? (
        <InlinePhase
          phase={phase}
          error={lifecycle.error}
          onRetry={() => void lifecycle.refetch()}
        />
      ) : drafts ? (
        <form
          aria-label={`Cleanup rules for ${bucket.name}`}
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <p className="text-sm text-muted-foreground">
            Rules are checked every hour. Storage-class transitions are not supported.
          </p>
          <LifecycleEditor
            drafts={drafts}
            problems={problems}
            showProblems={tried}
            onChange={setDrafts}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" disabled={save.isPending}>
              {save.isPending ? 'Saving…' : 'Save rules'}
            </Button>
            {canPreview && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={preview.isPending || save.isPending}
                onClick={requestPreview}
              >
                {preview.isPending ? 'Checking…' : 'Preview cleanup'}
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={save.isPending}
              onClick={() => edit(null)}
            >
              Cancel
            </Button>
          </div>
          {showingPreview && preview.isError && (
            <p role="alert" className="text-sm text-[color:var(--status-critical)]">
              {storageRefusal(
                preview.error,
                'Bucket versioning is changing. Try the preview again when it settles.'
              ) ?? 'Could not preview cleanup. Try again.'}
            </p>
          )}
          {showingPreview && preview.data && <CleanupPreview report={preview.data} />}
        </form>
      ) : rules.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No rules. Objects stay until something deletes them.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rules.flatMap((rule, i) =>
            ruleSentences(rule).map((sentence) => (
              <li key={`${rule.id ?? i}:${sentence}`} className="storage-rule flex gap-3 text-sm">
                <span aria-hidden="true" className="storage-rule__tick mt-2 h-px w-3 shrink-0" />
                <span>{sentence}</span>
              </li>
            ))
          )}
        </ul>
      )}
      {!drafts && <CleanupHistory key={bucket.id} slug={slug} bucket={bucket.id} />}
    </>
  );
}

const cleanupEffect: Record<LifecyclePreview['matches'][number]['action'], string> = {
  permanently_delete: 'Permanently delete the object',
  create_delete_marker: 'Create a delete marker and retain the version',
  create_null_delete_marker: 'Create a delete marker and remove any null version',
  retain_noncurrent: 'Keep the object as an older version',
  remove_current: 'Remove the current object',
};

type OlderPreview = NonNullable<LifecyclePreview['older_versions']>[number];

const olderStatus: Record<OlderPreview['status'], string> = {
  eligible: 'Eligible for permanent deletion',
  protected: 'Protected',
  unverified: 'Couldn’t verify',
};

const previewReason: Record<NonNullable<OlderPreview['reason']>, string> = {
  legal_hold: 'Legal hold is active.',
  event_hold: 'Event hold is active.',
  retention: 'Retention is active.',
  history_unavailable: 'Complete version history is unavailable.',
  metadata_unavailable: 'Version metadata is unavailable.',
  protection_unavailable: 'Object Lock status is unavailable.',
  deletion_unavailable: 'Exact-version deletion is unavailable on this provider.',
};

type DeleteMarkerPreview = NonNullable<LifecyclePreview['delete_markers']>[number];
const markerStatus: Record<DeleteMarkerPreview['status'], string> = {
  eligible: 'Eligible to remove marker',
  older_versions_remain: 'Older versions remain',
  unverified: 'Couldn’t verify',
};

function CleanupPreview({ report }: { report: LifecyclePreview }) {
  const versions = report.older_versions ?? [];
  const markers = report.delete_markers ?? [];
  const uploads = report.multipart_uploads ?? [];
  return (
    <section
      aria-label="Cleanup preview"
      className="well flex flex-col gap-2 rounded-xl bg-muted/40 p-4"
    >
      <h4 className="text-sm font-medium">Cleanup preview</h4>
      <p role="status" className="text-sm text-muted-foreground">
        {(report.scanned_objects > 0 ||
          (report.scanned_versions === undefined &&
            report.scanned_delete_markers === undefined &&
            report.scanned_uploads === undefined)) &&
          `${report.matches.length} of ${report.scanned_objects} checked current objects match. `}
        {report.scanned_versions !== undefined &&
          `${report.scanned_versions} older versions checked. `}
        {report.scanned_versions !== undefined &&
          versions.length === 0 &&
          'No older-version matches found. '}
        {report.scanned_delete_markers !== undefined &&
          `${report.scanned_delete_markers} delete markers checked. `}
        {report.scanned_uploads !== undefined &&
          `${report.scanned_uploads} unfinished uploads checked. `}
        {report.scanned_uploads !== undefined &&
          uploads.length === 0 &&
          'No unfinished uploads match. '}
        {report.partial &&
          'Partial preview. Some entries or version history were outside the checks.'}
      </p>
      <p className="text-sm text-muted-foreground">
        Checked <Timestamp value={report.evaluated_at} />. Actual cleanup rechecks eligibility when
        it runs.
      </p>
      <CleanupReclaimEstimate report={report} />
      {report.matches.length > 0 && (
        <ul className="divide-y divide-border">
          {report.matches.map(({ key, rule_id: rule, action }) => (
            <li key={key} className="flex flex-col gap-1 py-2 text-sm">
              <span className="break-all font-mono text-xs">{key}</span>
              <span className="break-all text-muted-foreground">Rule {rule}</span>
              <span>{cleanupEffect[action]}</span>
            </li>
          ))}
        </ul>
      )}
      {versions.length > 0 && (
        <ul aria-label="Older versions" className="divide-y divide-border">
          {versions.map((version, index) => (
            <li
              key={`${version.key}:${version.last_modified}:${index}`}
              className="flex flex-col gap-1 py-2 text-sm"
            >
              <span className="break-all font-mono text-xs">{version.key}</span>
              <span className="text-muted-foreground">
                Version from <Timestamp value={version.last_modified} /> ·{' '}
                {formatUsageBytes(version.size_bytes)}
              </span>
              {version.noncurrent_since && (
                <span className="text-muted-foreground">
                  Noncurrent since <Timestamp value={version.noncurrent_since} />
                </span>
              )}
              {version.rule_id && (
                <span className="break-all text-muted-foreground">Rule {version.rule_id}</span>
              )}
              <span>{olderStatus[version.status]}</span>
              {version.reason && (
                <span className="text-muted-foreground">
                  {version.retain_until ? (
                    <>
                      Retention ends <Timestamp value={version.retain_until} />.
                    </>
                  ) : (
                    previewReason[version.reason]
                  )}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {markers.length > 0 && (
        <ul aria-label="Delete markers" className="divide-y divide-border">
          {markers.map((marker) => (
            <li key={marker.key} className="flex flex-col gap-1 py-2 text-sm">
              <span className="break-all font-mono text-xs">{marker.key}</span>
              <span className="text-muted-foreground">
                Delete marker from <Timestamp value={marker.last_modified} />
              </span>
              {marker.rule_id && (
                <span className="break-all text-muted-foreground">Rule {marker.rule_id}</span>
              )}
              <span>{markerStatus[marker.status]}</span>
              {marker.reason && (
                <span className="text-muted-foreground">{previewReason[marker.reason]}</span>
              )}
            </li>
          ))}
        </ul>
      )}
      {uploads.length > 0 && (
        <ul aria-label="Unfinished multipart uploads" className="divide-y divide-border">
          {uploads.map((upload) => (
            <li key={upload.upload_id} className="flex flex-col gap-1 py-2 text-sm">
              <span className="break-all font-mono text-xs">{upload.key}</span>
              <span className="text-muted-foreground">
                Started <Timestamp value={upload.created_at} />
              </span>
              <span className="break-all text-muted-foreground">Rule {upload.rule_id}</span>
              <span>{upload.status === 'busy' ? 'Busy' : 'Eligible to abort'}</span>
              {upload.reserved_part_bytes > 0 && (
                <span className="text-muted-foreground">
                  {formatUsageBytes(upload.reserved_part_bytes)} reserved for tracked parts
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
