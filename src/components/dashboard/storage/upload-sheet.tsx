import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CloudUpload } from 'iconoir-react';
import { Sheet } from '@/components/dashboard/kit/sheet';
import { InlinePhase, queryPhase } from '@/components/dashboard/primitives';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm';
import { useToast } from '@/components/ui/toast';
import { FIELD } from '@/components/ui/field';
import { useCapabilityAccess } from '@/lib/api/capabilities';
import { ApiError } from '@/lib/api/errors';
import { sha256Blob } from '@/lib/api/object-storage-checksums';
import { formatUsageBytes } from '@/lib/usage-format';
import { cn } from '@/lib/utils';
import {
  abortMultipartUpload,
  getMultipartUpload,
  isSettlingMultipartUpload,
  multipartKey,
  objectKey,
  observeObjectWriteCondition,
  signStoredObject,
  uploadMultipartObject,
  uploadCapacityKey,
  useObjectBucketUploadCapacity,
  uploadSignedObject,
  useBucketObjectLock,
  type MultipartProgress,
  type MultipartUpload,
  type ObjectBucket,
  type WriteProtection,
} from '@/lib/api/object-storage';
import {
  checkObjectPut,
  forgetObjectPut,
  pendingObjectPuts,
  rememberObjectPut,
  type PendingObjectPut,
} from '@/lib/api/object-storage-write-receipts';
import { CapacityPreview } from './bucket-capacity';
import { lockEnabled } from './object-lock-setting';
import { MultipartUploads } from './multipart-uploads';
import { uploadQuotaRefusal } from './refusals';

export function formatUploadLimit(bytes: number): string {
  if (bytes >= 1024 ** 3 && bytes % 1024 ** 3 === 0) return `${bytes / 1024 ** 3} GiB`;
  if (bytes >= 1024 ** 2) return `${Math.floor(bytes / 1024 ** 2)} MiB`;
  if (bytes >= 1024) return `${Math.floor(bytes / 1024)} KiB`;
  return `${bytes} B`;
}

interface MultipartRun {
  controller: AbortController;
  session?: MultipartUpload;
  completing: boolean;
  cancelRequested: boolean;
}

type UploadActivity =
  'uploading' | 'pausing' | 'paused' | 'completing' | 'canceling' | 'checkingCompletion';

interface Cancellation {
  session: MultipartUpload;
  stage: 'sending' | 'checking' | 'aborted' | 'completed';
}

function MultipartCancellation({
  slug,
  bucket,
  cancellation,
  canCancel,
  completionInFlight,
  onCancel,
  onDismiss,
}: {
  slug: string;
  bucket: string;
  cancellation: Cancellation;
  canCancel: boolean;
  completionInFlight: boolean;
  onCancel: () => void;
  onDismiss: () => void;
}) {
  const { session, stage } = cancellation;
  const cache = useQueryClient();
  const status = useQuery({
    queryKey: ['multipart-cancellation', slug, bucket, session.id],
    queryFn: async () => {
      const result = await getMultipartUpload(slug, bucket, session.id);
      if (result?.id !== session.id || result.key !== session.key)
        throw new Error('Storage returned a different upload.');
      return result;
    },
    enabled: stage === 'checking',
    retry: false,
    refetchInterval: (query) =>
      (!query.state.error ||
        query.state.error instanceof TypeError ||
        (query.state.error instanceof ApiError && query.state.error.isRetryable)) &&
      (isSettlingMultipartUpload(query.state.data?.state) ||
        (completionInFlight && query.state.data?.state === 'active'))
        ? 2_000
        : false,
  });
  const receipt = stage === 'checking' && !status.isError ? status.data : undefined;
  const aborted = stage === 'aborted' || receipt?.state === 'aborted';
  const completed = stage === 'completed' || (receipt?.state === 'completed' && !!receipt.etag);
  const active = receipt?.state === 'active' || receipt?.state === 'initiating';
  const lastState = stage === 'checking' ? status.data?.state : undefined;
  const settling = isSettlingMultipartUpload(lastState);
  const checking = stage === 'checking' && status.isFetching;

  useEffect(() => {
    if (!completed && !aborted) return;
    void cache.invalidateQueries({ queryKey: uploadCapacityKey(slug, bucket) });
    void cache.invalidateQueries({ queryKey: multipartKey(slug, bucket) });
    if (completed) void cache.invalidateQueries({ queryKey: objectKey(slug, bucket) });
  }, [aborted, bucket, cache, completed, slug]);

  let message = 'Upload status unavailable.';
  if (completed) message = 'Upload already completed.';
  else if (aborted)
    message = receipt?.completion_error_code
      ? 'Upload completion was refused.'
      : 'Upload canceled.';
  else if (stage === 'sending' || lastState === 'aborting')
    message = 'Canceling upload. Waiting for storage to confirm cleanup…';
  else if (settling || completionInFlight)
    message = 'Finishing upload. Waiting for storage to confirm the result…';
  else if (checking) message = 'Checking upload status…';
  else if (active) message = 'Storage still has this upload.';

  return (
    <li className="flex flex-col gap-1 py-2 text-sm">
      <span className="break-all font-mono text-xs">{session.key}</span>
      <span role="status" className="text-muted-foreground">
        {message}
      </span>
      <div className="flex flex-wrap gap-2">
        {!completionInFlight && (aborted || completed || (active && !checking)) && (
          <Button type="button" size="sm" variant="ghost" onClick={onDismiss}>
            {active ? 'Keep upload' : 'Dismiss'}
          </Button>
        )}
        {active && !completionInFlight && !checking && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!canCancel}
            onClick={onCancel}
          >
            Retry cancel
          </Button>
        )}
        {stage === 'checking' &&
          !aborted &&
          !completed &&
          (!settling || status.isError) &&
          !active && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={checking}
              onClick={() => void status.refetch()}
            >
              Check status
            </Button>
          )}
      </div>
    </li>
  );
}

/**
 * The upload flow, in a sheet: pick or drop a file, check the key it lands at,
 * upload. A file above the single-upload limit goes in parts where multipart
 * is released. Stays mounted while closed, so an upload in flight finishes
 * (and its availability guard keeps watching) after the sheet is dismissed.
 */
export function UploadSheet({
  slug,
  bucket,
  prefix,
  open,
  onClose,
  initialFile,
  maxBytes,
  partsMaxBytes,
  signingEnabled,
}: {
  slug: string;
  bucket: ObjectBucket;
  /** The folder open in Files; a chosen file is named under it. */
  prefix: string;
  open: boolean;
  onClose: () => void;
  /** A file dropped on the page, which opened the sheet. */
  initialFile: File | null;
  maxBytes: number;
  /** The largest upload in parts, or 0 when multipart is not available. */
  partsMaxBytes: number;
  signingEnabled: boolean;
}) {
  const formId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [key, setKey] = useState('');
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<MultipartProgress | null>(null);
  const [activity, setActivity] = useState<{
    session: MultipartUpload;
    phase: UploadActivity;
  } | null>(null);
  const [cancellations, setCancellations] = useState<Cancellation[]>([]);
  const runRef = useRef<MultipartRun | null>(null);
  const [hold, setHold] = useState(false);
  const [pendingPuts, setPendingPuts] = useState(() => {
    try {
      return pendingObjectPuts(bucket.id);
    } catch {
      // A storage error is shown if the user tries to upload.
      return [];
    }
  });
  // Write receipts, Object Lock and legal holds share the object-protection capability.
  const protectionOn = useCapabilityAccess('object-protection').access === 'on';
  const lock = useBucketObjectLock(slug, protectionOn ? bucket.id : '');
  const lockable = protectionOn && lockEnabled(lock.data);
  const choose = (f: File | null) => {
    setActivity(null);
    setProgress(null);
    setFile(f);
    setKey(f ? `${prefix}${f.name}` : '');
  };
  const [taken, setTaken] = useState<File | null>(null);
  const writable = useRef(signingEnabled);
  useLayoutEffect(() => {
    writable.current = signingEnabled;
    return () => {
      writable.current = false;
    };
  }, [signingEnabled]);
  const cache = useQueryClient();
  const capacityEnabled = open && signingEnabled;
  const capacityQuery = useObjectBucketUploadCapacity(slug, bucket.id, capacityEnabled);
  const capacityPhase = queryPhase({
    error: capacityQuery.error,
    loading: capacityEnabled && capacityQuery.isPending,
    isEmpty: !capacityQuery.data,
  });
  const capacity = capacityPhase === 'ready' ? capacityQuery.data : undefined;
  const confirm = useConfirm();
  const { toast } = useToast();
  const mutation = useMutation({
    mutationFn: async (task: () => Promise<unknown>) => task(),
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: objectKey(slug, bucket.id) });
    },
    onError: (error) =>
      toast({
        kind: 'error',
        title: 'Object operation failed',
        description: uploadQuotaRefusal(error, capacity?.billing_scope),
        error,
      }),
    onSettled: () => {
      void cache.invalidateQueries({ queryKey: uploadCapacityKey(slug, bucket.id) });
    },
  });

  // A file dropped on the bucket arrives with the sheet. Keep the current
  // selection while its upload is still running.
  if (initialFile !== taken) {
    setTaken(initialFile);
    if (initialFile && !mutation.isPending) choose(initialFile);
  }

  const recordCancellation = (session: MultipartUpload, stage: Cancellation['stage']) =>
    setCancellations((current) => {
      if (current.some((entry) => entry.session.id === session.id))
        return current.map((entry) =>
          entry.session.id === session.id ? { session, stage } : entry
        );
      return [...current, { session, stage }];
    });
  const cancellation = useMutation({
    mutationFn: (session: MultipartUpload) => abortMultipartUpload(slug, bucket.id, session.id),
    onMutate: (session) => recordCancellation(session, 'sending'),
    onSuccess: (_, session) => recordCancellation(session, 'aborted'),
    onError: (_, session) => recordCancellation(session, 'checking'),
    onSettled: () => {
      void cache.invalidateQueries({ queryKey: multipartKey(slug, bucket.id) });
      void cache.invalidateQueries({ queryKey: uploadCapacityKey(slug, bucket.id) });
    },
  });

  const pause = () => {
    const run = runRef.current;
    if (!run?.session || run.completing || run.cancelRequested) return;
    run.controller.abort();
    setActivity({ session: run.session, phase: 'pausing' });
  };

  const cancel = async (session: MultipartUpload) => {
    const run = runRef.current;
    if (!run?.completing) {
      const approved = await confirm({
        title: `Cancel the upload of ${session.key}?`,
        description:
          'Storage will discard its uploaded parts. You can start a new upload afterward.',
        confirmLabel: 'Cancel upload',
        destructive: true,
      });
      if (!approved || !writable.current) return;
    }
    if (run && runRef.current === run && run.session?.id === session.id) {
      run.cancelRequested = true;
      if (run.completing) {
        recordCancellation(session, 'checking');
        setActivity({ session, phase: 'checkingCompletion' });
      } else {
        run.controller.abort();
        setActivity({ session, phase: 'canceling' });
      }
      return;
    }
    if (runRef.current) return;
    if (run?.completing) {
      recordCancellation(session, 'checking');
    } else {
      cancellation.mutate(session);
      choose(null);
    }
  };

  const keyBeingCanceled = cancellations.some(({ session }) => session.key === key);

  const scope = { slug, bucket: bucket.id };

  const clearPut = (attempt: PendingObjectPut) => {
    const remaining = forgetObjectPut(bucket.id, attempt);
    if (remaining) setPendingPuts(remaining);
    return Boolean(remaining);
  };

  const checkPreviousPut = async (attempt: PendingObjectPut, allowRestart = false) => {
    const status = await checkObjectPut(scope, attempt);
    if (status === 'missing' && allowRestart) {
      const restart = await confirm({
        title: 'Start a new upload?',
        description:
          'The previous upload outcome is unavailable. Check the object before starting again.',
        confirmLabel: 'Start new upload',
      });
      return restart && writable.current && clearPut(attempt);
    }
    if (status === 'completed') {
      clearPut(attempt);
      toast({ kind: 'success', title: 'Previous upload confirmed', description: attempt.key });
    } else if (status === 'failed') {
      clearPut(attempt);
      toast({ kind: 'error', title: 'Previous upload failed', description: 'You can try again.' });
    } else {
      toast({
        kind: 'info',
        title:
          status === 'pending'
            ? 'Storage is still confirming the upload'
            : 'Upload outcome unavailable',
        description: attempt.key,
      });
    }
    return false;
  };

  const upload = async (event: FormEvent) => {
    event.preventDefault();
    if (!file || !signingEnabled || mutation.isPending || keyBeingCanceled) return;
    const inParts = file.size > maxBytes;
    if (inParts && file.size > partsMaxBytes) {
      toast({
        kind: 'error',
        title: partsMaxBytes
          ? `File exceeds the ${formatUploadLimit(partsMaxBytes)} upload limit`
          : `File exceeds the ${formatUploadLimit(maxBytes)} direct upload limit`,
      });
      return;
    }
    const authorizeWrite = async () => {
      if (inParts && !bucket.conditional_multipart)
        throw new Error('Protected multipart uploads are unavailable for this bucket.');
      if (!writable.current) return null;
      const condition = await observeObjectWriteCondition(slug, bucket.id, key);
      if (!writable.current) return null;
      if (condition.if_match) {
        const replace = await confirm({
          title: `Replace ${key}?`,
          description: `Replace the current object with ETag ${condition.if_match}.`,
          confirmLabel: 'Replace',
        });
        if (!replace || !writable.current) return null;
      }
      return condition;
    };
    const protection: WriteProtection | undefined =
      lockable && hold ? { legal_hold: { status: 'ON' } } : undefined;
    const done = () => {
      toast({ kind: 'success', title: 'Object uploaded' });
      choose(null);
      onClose();
    };
    mutation.mutate(async () => {
      if (!writable.current) return;
      const previous = pendingObjectPuts(bucket.id).find((attempt) => attempt.key === key);
      if (previous && !(await checkPreviousPut(previous, true))) return;
      if (inParts) {
        setActivity(null);
        const run: MultipartRun = {
          controller: new AbortController(),
          completing: false,
          cancelRequested: false,
        };
        runRef.current = run;
        let completed = false;
        try {
          const result = await uploadMultipartObject(slug, bucket.id, file, key, {
            protection,
            authorizeWrite,
            verifyChecksums: bucket.multipart_checksum_sha256,
            onProgress: setProgress,
            signal: run.controller.signal,
            onActivity: (session, phase) => {
              run.session = session;
              run.completing = phase === 'completing';
              setActivity({ session, phase });
            },
            confirmRestart: async () => {
              const restart = await confirm({
                title: 'Start a new upload?',
                description:
                  'The previous upload status is unavailable. Gregale will check the current object before starting again.',
                confirmLabel: 'Start new upload',
              });
              return restart && writable.current;
            },
          });
          completed = result !== null;
        } catch (error) {
          if (!run.cancelRequested && !run.controller.signal.aborted) throw error;
        } finally {
          runRef.current = null;
          if (run.cancelRequested && run.session) {
            if (run.completing)
              recordCancellation(run.session, completed ? 'completed' : 'checking');
            else cancellation.mutate(run.session);
            choose(null);
          } else if (run.controller.signal.aborted && run.session) {
            setActivity({ session: run.session, phase: 'paused' });
          } else {
            setActivity(null);
            setProgress(null);
          }
          void cache.invalidateQueries({ queryKey: multipartKey(slug, bucket.id) });
        }
        if (completed && !run.cancelRequested) done();
        return;
      }
      const checksum = bucket.signed_put_checksum_sha256 ? await sha256Blob(file) : undefined;
      const condition = await authorizeWrite();
      if (!condition) return;
      const signed = await signStoredObject(slug, bucket.id, {
        method: 'PUT',
        expires_in: 300,
        key,
        size_bytes: file.size,
        content_type: file.type || 'application/octet-stream',
        ...(checksum ? { checksum_sha256: checksum } : {}),
        ...condition,
        ...(protection ? { protection } : {}),
      });
      if (!writable.current)
        throw new Error('Storage availability or selection changed. Upload was not sent.');
      const { attempt, pending } = rememberObjectPut(
        bucket.id,
        key,
        file.size,
        signed.upload_id,
        checksum
      );
      setPendingPuts(pending);
      try {
        await uploadSignedObject(signed, file, condition, checksum);
      } catch (cause) {
        const status = await checkObjectPut(scope, attempt).catch(() => undefined);
        if (status === 'failed') {
          clearPut(attempt);
          throw cause;
        }
        if (status !== 'completed') {
          toast({
            kind: 'info',
            title: 'Upload awaiting confirmation',
            description: 'Check the upload status before trying again.',
          });
          return;
        }
      }
      clearPut(attempt);
      done();
    });
  };

  const editable = signingEnabled && !mutation.isPending;
  const phase = activity?.phase;
  let submitLabel = 'Upload';
  if (phase === 'canceling') submitLabel = 'Canceling…';
  else if (phase === 'pausing') submitLabel = 'Pausing…';
  else if (phase === 'completing' || phase === 'checkingCompletion')
    submitLabel = 'Finishing upload…';
  else if (mutation.isPending)
    submitLabel = progress
      ? `${formatUsageBytes(progress.confirmedBytes)} of ${formatUsageBytes(progress.totalBytes)} confirmed`
      : 'Uploading…';
  else if (phase === 'paused') submitLabel = 'Resume';

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Upload to ${bucket.name}`}
      size="sm"
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            {mutation.isPending || activity || cancellations.length > 0 ? 'Hide' : 'Cancel'}
          </Button>
          {activity && phase !== 'canceling' && phase !== 'checkingCompletion' && (
            <Button
              type="button"
              variant="ghost"
              disabled={!signingEnabled}
              onClick={() => void cancel(activity.session)}
            >
              Cancel upload
            </Button>
          )}
          {phase === 'uploading' && (
            <Button type="button" variant="outline" onClick={pause}>
              Pause
            </Button>
          )}
          <Button type="submit" form={formId} disabled={!editable || !file || keyBeingCanceled}>
            {submitLabel}
          </Button>
        </div>
      }
    >
      {capacityEnabled && (
        <section aria-label="Upload capacity" className="mb-4 flex flex-col gap-2">
          {capacity ? (
            <CapacityPreview capacity={capacity} />
          ) : (
            <InlinePhase
              phase={capacityPhase}
              error={capacityQuery.error}
              loadingMessage="Checking storage capacity…"
              emptyMessage="Upload capacity estimate unavailable."
              onRetry={() => void capacityQuery.refetch()}
            />
          )}
          {capacity && capacity.unfinished_uploads > 0 && (
            <MultipartUploads slug={slug} bucket={bucket} />
          )}
        </section>
      )}
      <form
        id={formId}
        aria-label={`Upload to ${bucket.name}`}
        onSubmit={(e) => void upload(e)}
        className="flex flex-col gap-4"
      >
        {phase === 'paused' && (
          <p role="status" className="text-sm text-muted-foreground">
            Upload paused.
            {progress && ` ${formatUsageBytes(progress.confirmedBytes)} confirmed.`} Storage keeps
            its confirmed parts and reserved capacity until the upload finishes, is canceled, or
            expires.
          </p>
        )}
        {phase === 'canceling' && (
          <p role="status" className="text-sm text-muted-foreground">
            Waiting for active parts to settle…
          </p>
        )}
        {cancellations.length > 0 && (
          <ul
            aria-label="Multipart cancellation status"
            className="divide-y divide-border rounded-xl border border-border px-3"
          >
            {cancellations.map((entry) => (
              <MultipartCancellation
                key={entry.session.id}
                slug={slug}
                bucket={bucket.id}
                cancellation={entry}
                canCancel={signingEnabled && !cancellation.isPending}
                completionInFlight={
                  phase === 'checkingCompletion' && activity?.session.id === entry.session.id
                }
                onCancel={() => cancellation.mutate(entry.session)}
                onDismiss={() =>
                  setCancellations((current) => current.filter((item) => item !== entry))
                }
              />
            ))}
          </ul>
        )}
        {pendingPuts.length > 0 && (
          <ul
            aria-label="Uploads awaiting confirmation"
            className="divide-y divide-border rounded-xl border border-border px-3"
          >
            {pendingPuts.map((attempt) => (
              <li key={attempt.id} className="flex items-center justify-between gap-2 py-2">
                <span className="break-all font-mono text-xs">{attempt.key}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={mutation.isPending}
                  aria-label={`Check upload status for ${attempt.key}`}
                  onClick={() => mutation.mutate(() => checkPreviousPut(attempt))}
                >
                  Check status
                </Button>
              </li>
            ))}
          </ul>
        )}
        <label
          onDragOver={(e) => {
            e.preventDefault();
            if (editable) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (editable) choose(e.dataTransfer.files?.[0] ?? null);
          }}
          className={cn(
            'storage-drop flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center text-xs text-muted-foreground transition-colors',
            dragging ? 'border-[color:var(--brand)] text-foreground' : 'border-border',
            !editable && 'cursor-not-allowed opacity-60'
          )}
        >
          <CloudUpload aria-hidden="true" className="size-6 text-muted-foreground" />
          <input
            aria-label="File"
            type="file"
            required={!file}
            disabled={!editable}
            className="sr-only"
            onChange={(e) => {
              choose(e.currentTarget.files?.[0] ?? null);
              e.currentTarget.value = '';
            }}
          />
          <span className="text-sm text-foreground">
            {file ? file.name : 'Drop a file here, or choose one'}
          </span>
          <span>
            {file
              ? `${formatUsageBytes(file.size)}${file.size > maxBytes && partsMaxBytes >= file.size ? ', in parts' : ''}`
              : partsMaxBytes && bucket.conditional_multipart
                ? `Up to ${formatUploadLimit(partsMaxBytes)} in parts`
                : `Up to ${formatUploadLimit(maxBytes)} in one upload`}
          </span>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Saved as
          <input
            aria-label="Object key"
            className={cn(FIELD, 'font-mono')}
            required
            disabled={!editable}
            value={key}
            onChange={(e) => {
              setActivity(null);
              setProgress(null);
              setKey(e.target.value);
            }}
            spellCheck={false}
          />
          <span className="text-xs text-muted-foreground">
            The object key: a folder path and a name. A file already saved under it is replaced.
          </span>
        </label>
        {lockable && (
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={hold}
              disabled={!editable || phase === 'paused'}
              onChange={(e) => setHold(e.target.checked)}
            />
            Place a legal hold on this upload
          </label>
        )}
      </form>
    </Sheet>
  );
}
