import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from './client';
import {
  completeMultipartWithCheckpoint,
  hexDigest,
  multipartCompletionIdentity,
  recoverMultipartCompletion,
  checkWriteCondition,
  saveMultipartRequest,
  saveMultipartSession,
  validWriteETag,
  type MultipartUploadControl,
  type UploadWriteCondition,
} from './object-storage-multipart-completion';
import {
  listMultipartParts,
  transferMultipartParts,
  type MultipartProgress,
} from './object-storage-multipart-parts';
import { fetchSigned, uploadSignedObject } from './object-storage-signed-transfer';
import { getWriteReceipt } from './object-storage-write-receipts';
import type { components } from './schema';

export { listMultipartParts, type MultipartProgress } from './object-storage-multipart-parts';
export { getMultipartUpload } from './object-storage-multipart-completion';
export { StorageUnreachableError, uploadSignedObject } from './object-storage-signed-transfer';

export type ObjectBucket = components['schemas']['ObjectBucket'];
export const bucketKey = (slug: string) => ['object-buckets', slug] as const;
export const objectKey = (slug: string, bucket: string) =>
  ['bucket-objects', slug, bucket] as const;

export function useObjectBuckets(slug: string) {
  return useQuery({
    queryKey: bucketKey(slug),
    queryFn: () => unwrap(api.GET('/v1/apps/{slug}/buckets', { params: { path: { slug } } })),
    enabled: !!slug,
    retry: false,
  });
}

export type ObjectBucketUploadCapacity = components['schemas']['ObjectBucketUploadCapacity'];

export const uploadCapacityKey = (slug: string, bucket: string) =>
  ['object-upload-capacity', slug, bucket] as const;

export function useObjectBucketUploadCapacity(slug: string, bucket: string, enabled: boolean) {
  return useQuery({
    queryKey: uploadCapacityKey(slug, bucket),
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/buckets/{bucket}/upload-capacity', {
          params: { path: { slug, bucket } },
        })
      ),
    enabled: Boolean(enabled && slug && bucket),
    retry: false,
  });
}

export function useBucketObjects(slug: string, bucket: string, prefix: string, cursor: string) {
  return useQuery({
    queryKey: [...objectKey(slug, bucket), prefix, cursor],
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/buckets/{bucket}/objects', {
          params: { path: { slug, bucket }, query: { prefix, cursor, limit: 100 } },
        })
      ),
    enabled: !!slug && !!bucket,
    retry: false,
  });
}

export function createObjectBucket(slug: string, name: string, scope: string, region: string) {
  return unwrap(
    api.POST('/v1/apps/{slug}/buckets', {
      params: { path: { slug } },
      body: { name, scope, region },
    })
  );
}

export function deleteObjectBucket(slug: string, bucket: string) {
  return unwrap(
    api.DELETE('/v1/apps/{slug}/buckets/{bucket}', { params: { path: { slug, bucket } } })
  );
}

export function deleteStoredObject(slug: string, bucket: string, key: string) {
  return unwrap(
    api.DELETE('/v1/apps/{slug}/buckets/{bucket}/objects', {
      params: { path: { slug, bucket }, query: { key } },
    })
  );
}

export function signStoredObject(
  slug: string,
  bucket: string,
  body: components['schemas']['ObjectSignRequest']
) {
  return unwrap(
    api.POST('/v1/apps/{slug}/buckets/{bucket}/signed-url', {
      params: { path: { slug, bucket } },
      body,
    })
  );
}

export async function observeObjectWriteCondition(
  slug: string,
  bucket: string,
  key: string
): Promise<UploadWriteCondition> {
  const signed = await signStoredObject(slug, bucket, { method: 'HEAD', key, expires_in: 60 });
  const response = await fetchSigned(signed.url, {
    method: 'HEAD',
    headers: new Headers(signed.headers),
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
  });
  if (response.status === 404) return { if_none_match: '*' };
  if (!response.ok) throw new Error(`Could not check the current object (${response.status}).`);
  const etag = response.headers.get('ETag');
  if (!validWriteETag(etag))
    throw new Error('Storage did not return an ETag for the current object.');
  return { if_match: etag };
}

/** Read an object through a signed GET URL, with the same provider hygiene as uploads. */
export async function downloadSignedObject(signed: components['schemas']['ObjectSignedRequest']) {
  const response = await fetchSigned(signed.url, {
    method: 'GET',
    headers: new Headers(signed.headers),
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  });
  if (!response.ok) throw new Error(`Download failed (${response.status}). Try again in a moment.`);
  return response.blob();
}

/* ------------------------------------------------------------------ *
 * Bucket access: API-key grants and S3 credentials
 * ------------------------------------------------------------------ */

export const grantKey = (slug: string, bucket: string) =>
  ['apps', slug, 'buckets', bucket, 'access-grants'] as const;
export const s3CredentialKey = (slug: string, bucket: string) =>
  ['apps', slug, 'buckets', bucket, 's3-credentials'] as const;

/** Which of the account's API keys may read or write this bucket. */
export function useBucketAccessGrants(slug: string, bucket: string) {
  return useQuery({
    queryKey: grantKey(slug, bucket),
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/buckets/{bucket}/access-grants', {
          params: { path: { slug, bucket } },
        })
      ),
    enabled: Boolean(slug && bucket),
  });
}

export function setBucketAccessGrant(
  slug: string,
  bucket: string,
  key: string,
  permission: 'read' | 'write' | 'read_write'
) {
  return unwrap(
    api.PUT('/v1/apps/{slug}/buckets/{bucket}/access-grants/{key}', {
      params: { path: { slug, bucket, key } },
      body: { permission },
    })
  );
}

export function deleteBucketAccessGrant(slug: string, bucket: string, key: string) {
  return unwrap(
    api.DELETE('/v1/apps/{slug}/buckets/{bucket}/access-grants/{key}', {
      params: { path: { slug, bucket, key } },
    })
  );
}

/** Credentials for the S3-compatible endpoint; the secret is shown once. */
export function useBucketS3Credentials(slug: string, bucket: string) {
  return useQuery({
    queryKey: s3CredentialKey(slug, bucket),
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/buckets/{bucket}/s3-credentials', {
          params: { path: { slug, bucket } },
        })
      ),
    enabled: Boolean(slug && bucket),
  });
}

export function createBucketS3Credential(
  slug: string,
  bucket: string,
  label: string,
  permission: 'read' | 'write' | 'read_write'
) {
  return unwrap(
    api.POST('/v1/apps/{slug}/buckets/{bucket}/s3-credentials', {
      params: { path: { slug, bucket } },
      body: { label, permission },
    })
  );
}

export function revokeBucketS3Credential(slug: string, bucket: string, credential: string) {
  return unwrap(
    api.DELETE('/v1/apps/{slug}/buckets/{bucket}/s3-credentials/{credential}', {
      params: { path: { slug, bucket, credential } },
    })
  );
}

/* ------------------------------------------------------------------ *
 * Compute bindings: the owning app's runtime reaching its bucket
 * ------------------------------------------------------------------ */

export type BucketBinding = components['schemas']['ObjectStorageComputeBinding'];
export type BindingPermission =
  components['schemas']['CreateObjectStorageComputeBindingRequest']['permission'];

export const bindingKey = (slug: string, bucket: string) =>
  ['apps', slug, 'buckets', bucket, 'compute-bindings'] as const;

/** Bindings for one bucket. Secret values are never returned, only their names. */
export function useBucketBindings(slug: string, bucket: string) {
  return useQuery({
    queryKey: bindingKey(slug, bucket),
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/buckets/{bucket}/compute-bindings', {
          params: { path: { slug, bucket } },
        })
      ),
    enabled: Boolean(slug && bucket),
    // A rotation keeps the previous key until the rolling refresh drains; poll until it settles.
    refetchInterval: (query) =>
      query.state.data?.items.some((b) => b.rotation_pending) ? 5_000 : false,
  });
}

/**
 * Inject a least-privilege credential for this bucket into the app as sealed
 * secrets. Without a prefix, apid names them GREGALE_S3_<BUCKET>_*.
 */
export function createBucketBinding(
  slug: string,
  bucket: string,
  input: { permission: BindingPermission; prefix?: string }
) {
  return unwrap(
    api.POST('/v1/apps/{slug}/buckets/{bucket}/compute-bindings', {
      params: { path: { slug, bucket } },
      body: { permission: input.permission, ...(input.prefix ? { prefix: input.prefix } : {}) },
    })
  );
}

export function rotateBucketBinding(slug: string, bucket: string, binding: string) {
  return unwrap(
    api.POST('/v1/apps/{slug}/buckets/{bucket}/compute-bindings/{binding}/rotate', {
      params: { path: { slug, bucket, binding } },
    })
  );
}

export function revokeBucketBinding(slug: string, bucket: string, binding: string) {
  return unwrap(
    api.DELETE('/v1/apps/{slug}/buckets/{bucket}/compute-bindings/{binding}', {
      params: { path: { slug, bucket, binding } },
    })
  );
}

/* ------------------------------------------------------------------ *
 * Versioning: the bucket setting, its retained versions, and restore
 * ------------------------------------------------------------------ */

export type BucketVersioning = components['schemas']['ObjectBucketVersioning'];
export type ObjectVersion = components['schemas']['ObjectVersion'];
export type VersioningStatus = components['schemas']['ObjectBucketVersioningRequest']['status'];

export const versioningKey = (slug: string, bucket: string) =>
  ['apps', slug, 'buckets', bucket, 'versioning'] as const;
export const versionsKey = (slug: string, bucket: string) =>
  ['apps', slug, 'buckets', bucket, 'versions'] as const;

export function useBucketVersioning(slug: string, bucket: string) {
  return useQuery({
    queryKey: versioningKey(slug, bucket),
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/buckets/{bucket}/versioning', {
          params: { path: { slug, bucket } },
        })
      ),
    enabled: Boolean(slug && bucket),
    retry: false,
    // A change drains writes, propagates for at least fifteen minutes and then
    // inventories every version; follow it until apid reports it ready.
    refetchInterval: (query) =>
      query.state.data && query.state.data.state !== 'ready' ? 10_000 : false,
  });
}

/** Ask apid to turn versioning on or suspend it. It answers 202 and the change runs on. */
export function setBucketVersioning(slug: string, bucket: string, status: VersioningStatus) {
  return unwrap(
    api.PUT('/v1/apps/{slug}/buckets/{bucket}/versioning', {
      params: { path: { slug, bucket } },
      body: { status },
    })
  );
}

/** Where a page of versions starts: both markers come from the previous page. */
export interface VersionMarker {
  key: string;
  version: string;
}

/**
 * Retained versions and delete markers under a prefix, one folder level at a
 * time: the `/` delimiter turns deeper keys into common prefixes.
 */
export function useObjectVersions(
  slug: string,
  bucket: string,
  prefix: string,
  marker: VersionMarker | null
) {
  return useQuery({
    queryKey: [...versionsKey(slug, bucket), prefix, marker?.key ?? '', marker?.version ?? ''],
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/buckets/{bucket}/objects/versions', {
          params: {
            path: { slug, bucket },
            query: {
              prefix,
              delimiter: '/',
              limit: 100,
              ...(marker ? { key_marker: marker.key, version_id_marker: marker.version } : {}),
            },
          },
        })
      ),
    enabled: Boolean(slug && bucket),
    retry: false,
  });
}

/** Permanently delete one version or delete marker. Removing a marker can reveal older data. */
export function deleteObjectVersion(slug: string, bucket: string, key: string, versionId: string) {
  return unwrap(
    api.DELETE('/v1/apps/{slug}/buckets/{bucket}/objects/versions', {
      params: { path: { slug, bucket }, query: { key, version_id: versionId } },
    })
  );
}

/**
 * Make an older version current again by writing a copy of it on top. apid has
 * no server-side restore, so this reads the exact version through a signed GET
 * and writes it back through a signed PUT, both on the storage host. The
 * version being restored is left where it is.
 */
export async function restoreObjectVersion(slug: string, bucket: string, version: ObjectVersion) {
  const read = await signStoredObject(slug, bucket, {
    method: 'GET',
    expires_in: 300,
    key: version.key,
    version_id: version.version_id,
  });
  const body = await downloadSignedObject(read);
  const write = await signStoredObject(slug, bucket, {
    method: 'PUT',
    expires_in: 300,
    key: version.key,
    size_bytes: body.size,
    content_type: body.type || 'application/octet-stream',
  });
  await uploadSignedObject(write, body);
}

/* ------------------------------------------------------------------ *
 * Lifecycle rules
 * ------------------------------------------------------------------ */

export type LifecycleRule = components['schemas']['ObjectLifecycleRule'];
export type LifecyclePreview = components['schemas']['ObjectLifecyclePreview'];
export type LifecycleDeletionEntry = components['schemas']['ObjectLifecycleDeletionEntry'];
export const lifecycleKey = (slug: string, bucket: string) =>
  ['apps', slug, 'buckets', bucket, 'lifecycle'] as const;

export function useBucketLifecycle(slug: string, bucket: string) {
  return useQuery({
    queryKey: lifecycleKey(slug, bucket),
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/buckets/{bucket}/lifecycle', {
          params: { path: { slug, bucket } },
        })
      ),
    enabled: Boolean(slug && bucket),
    retry: false,
  });
}

export function useBucketLifecycleHistory(
  slug: string,
  bucket: string,
  cursor: string,
  open: boolean
) {
  return useQuery({
    queryKey: [...lifecycleKey(slug, bucket), 'scans', cursor],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/buckets/{bucket}/lifecycle/scans', {
          params: { path: { slug, bucket }, query: { cursor: cursor || undefined } },
          signal,
        })
      ),
    enabled: Boolean(open && slug && bucket),
    retry: false,
    refetchInterval: (query) =>
      open &&
      query.state.data?.items.some(
        (run) =>
          run.scan.state === 'scanning' ||
          run.pending_multipart_aborts > 0 ||
          (run.object_outcomes?.pending ?? 0) > 0
      )
        ? 15_000
        : false,
  });
}

export function useLifecycleDeletions(
  slug: string,
  bucket: string,
  scan: string,
  filters: { prefix: string; outcome: LifecycleDeletionEntry['outcome'] | ''; cursor: string }
) {
  return useQuery({
    queryKey: [...lifecycleKey(slug, bucket), 'scans', scan, 'deletions', filters],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/buckets/{bucket}/lifecycle/scans/{scan}/deletions', {
          params: {
            path: { slug, bucket, scan },
            query: {
              prefix: filters.prefix || undefined,
              outcome: filters.outcome || undefined,
              cursor: filters.cursor || undefined,
            },
          },
          signal,
        })
      ),
    retry: false,
    refetchInterval: (query) =>
      query.state.data?.items.some((receipt) => receipt.outcome === 'pending') ? 15_000 : false,
  });
}

/** Replace the whole policy. apid takes one to a thousand rules; clearing is a DELETE. */
export function setBucketLifecycle(slug: string, bucket: string, rules: LifecycleRule[]) {
  return unwrap(
    api.PUT('/v1/apps/{slug}/buckets/{bucket}/lifecycle', {
      params: { path: { slug, bucket } },
      body: { rules },
    })
  );
}

export function previewBucketLifecycle(slug: string, bucket: string, rules: LifecycleRule[]) {
  return unwrap(
    api.POST('/v1/apps/{slug}/buckets/{bucket}/lifecycle/preview', {
      params: { path: { slug, bucket } },
      body: { rules },
    })
  );
}

/** Remove every rule. Deletions apid already admitted still finish. */
export function clearBucketLifecycle(slug: string, bucket: string) {
  return unwrap(
    api.DELETE('/v1/apps/{slug}/buckets/{bucket}/lifecycle', {
      params: { path: { slug, bucket } },
    })
  );
}

/* ------------------------------------------------------------------ *
 * Browser access (CORS)
 * ------------------------------------------------------------------ */

export type CorsRule = components['schemas']['ObjectBucketCORSRule'];
export const corsKey = (slug: string, bucket: string) =>
  ['apps', slug, 'buckets', bucket, 'cors'] as const;

export function useBucketCors(slug: string, bucket: string) {
  return useQuery({
    queryKey: corsKey(slug, bucket),
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/buckets/{bucket}/cors', { params: { path: { slug, bucket } } })
      ),
    enabled: Boolean(slug && bucket),
    retry: false,
  });
}

/** Replace every rule; apid takes one to a hundred. Removing them all is a DELETE. */
export function setBucketCors(slug: string, bucket: string, rules: CorsRule[]) {
  return unwrap(
    api.PUT('/v1/apps/{slug}/buckets/{bucket}/cors', {
      params: { path: { slug, bucket } },
      body: { rules },
    })
  );
}

export function clearBucketCors(slug: string, bucket: string) {
  return unwrap(
    api.DELETE('/v1/apps/{slug}/buckets/{bucket}/cors', { params: { path: { slug, bucket } } })
  );
}

/* ------------------------------------------------------------------ *
 * Object tags
 * ------------------------------------------------------------------ */

export const tagsKey = (slug: string, bucket: string, key: string) =>
  ['apps', slug, 'buckets', bucket, 'tags', key] as const;

/** The current object's tags. Tags change in place; no new version is written. */
export function useObjectTags(slug: string, bucket: string, key: string) {
  return useQuery({
    queryKey: tagsKey(slug, bucket, key),
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/buckets/{bucket}/objects/tags', {
          params: { path: { slug, bucket }, query: { key } },
        })
      ),
    enabled: Boolean(slug && bucket && key),
    retry: false,
  });
}

/** Replace the whole tag set (up to ten). An empty set is a DELETE. */
export function setObjectTags(
  slug: string,
  bucket: string,
  key: string,
  tags: Record<string, string>
) {
  return unwrap(
    api.PUT('/v1/apps/{slug}/buckets/{bucket}/objects/tags', {
      params: { path: { slug, bucket }, query: { key } },
      body: { tags },
    })
  );
}

export function clearObjectTags(slug: string, bucket: string, key: string) {
  return unwrap(
    api.DELETE('/v1/apps/{slug}/buckets/{bucket}/objects/tags', {
      params: { path: { slug, bucket }, query: { key } },
    })
  );
}

/* ------------------------------------------------------------------ *
 * Default encryption
 * ------------------------------------------------------------------ */

export type ObjectEncryption = components['schemas']['ObjectEncryption'];
export type BucketEncryption = components['schemas']['ObjectBucketEncryption'];
export const encryptionKey = (slug: string, bucket: string) =>
  ['apps', slug, 'buckets', bucket, 'encryption'] as const;

export function useBucketEncryption(slug: string, bucket: string) {
  return useQuery({
    queryKey: encryptionKey(slug, bucket),
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/buckets/{bucket}/encryption', {
          params: { path: { slug, bucket } },
        })
      ),
    enabled: Boolean(slug && bucket),
    retry: false,
    // A new default is verified against storage before it applies; follow it.
    refetchInterval: (query) =>
      query.state.data && query.state.data.state !== 'ready' ? 5_000 : false,
  });
}

/** Which algorithms and owned key references this bucket's storage is enrolled for. */
export function useEncryptionCapabilities(slug: string, bucket: string) {
  return useQuery({
    queryKey: [...encryptionKey(slug, bucket), 'capabilities'],
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/buckets/{bucket}/encryption-capabilities', {
          params: { path: { slug, bucket } },
        })
      ),
    enabled: Boolean(slug && bucket),
    retry: false,
  });
}

export function setBucketEncryption(slug: string, bucket: string, encryption: ObjectEncryption) {
  return unwrap(
    api.PUT('/v1/apps/{slug}/buckets/{bucket}/encryption', {
      params: { path: { slug, bucket } },
      body: { encryption },
    })
  );
}

export function clearBucketEncryption(slug: string, bucket: string) {
  return unwrap(
    api.DELETE('/v1/apps/{slug}/buckets/{bucket}/encryption', {
      params: { path: { slug, bucket } },
    })
  );
}

/* ------------------------------------------------------------------ *
 * Object Lock, retention and legal holds
 * ------------------------------------------------------------------ */

export type BucketObjectLock = components['schemas']['ObjectBucketObjectLock'];
export type ObjectLockConfiguration = components['schemas']['ObjectBucketObjectLockConfiguration'];
export type VersionRetention = components['schemas']['ObjectVersionRetention'];
export type VersionProtection = components['schemas']['ObjectVersionProtection'];
export const objectLockKey = (slug: string, bucket: string) =>
  ['apps', slug, 'buckets', bucket, 'object-lock'] as const;
export const protectionKey = (slug: string, bucket: string, key: string, version: string) =>
  ['apps', slug, 'buckets', bucket, 'protection', key, version] as const;

export function useBucketObjectLock(slug: string, bucket: string) {
  return useQuery({
    queryKey: objectLockKey(slug, bucket),
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/buckets/{bucket}/object-lock', {
          params: { path: { slug, bucket } },
        })
      ),
    enabled: Boolean(slug && bucket),
    retry: false,
    refetchInterval: (query) =>
      query.state.data && query.state.data.state !== 'ready' ? 10_000 : false,
  });
}

export function useObjectLockCapabilities(slug: string, bucket: string) {
  return useQuery({
    queryKey: [...objectLockKey(slug, bucket), 'capabilities'],
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/buckets/{bucket}/object-lock-capabilities', {
          params: { path: { slug, bucket } },
        })
      ),
    enabled: Boolean(slug && bucket),
    retry: false,
  });
}

/** Enabling is permanent; a configuration without defaults clears them and keeps the lock. */
export function setBucketObjectLock(
  slug: string,
  bucket: string,
  configuration: ObjectLockConfiguration
) {
  return unwrap(
    api.PUT('/v1/apps/{slug}/buckets/{bucket}/object-lock', {
      params: { path: { slug, bucket } },
      body: { configuration },
    })
  );
}

const onDemandProtectionRead = {
  refetchOnMount: 'always',
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

export function useVersionLegalHold(
  slug: string,
  bucket: string,
  key: string,
  version: string,
  enabled: boolean,
  options?: { onDemand?: boolean }
) {
  return useQuery({
    queryKey: [...protectionKey(slug, bucket, key, version), 'legal-hold'],
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/buckets/{bucket}/objects/protection/legal-hold', {
          params: { path: { slug, bucket }, query: { key, version_id: version } },
        })
      ),
    enabled: enabled && Boolean(slug && bucket && key && version),
    retry: false,
    ...(options?.onDemand ? onDemandProtectionRead : {}),
  });
}

export function useVersionRetention(
  slug: string,
  bucket: string,
  key: string,
  version: string,
  enabled: boolean,
  options?: { onDemand?: boolean }
) {
  return useQuery({
    queryKey: [...protectionKey(slug, bucket, key, version), 'retention'],
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/buckets/{bucket}/objects/protection/retention', {
          params: { path: { slug, bucket }, query: { key, version_id: version } },
        })
      ),
    enabled: enabled && Boolean(slug && bucket && key && version),
    retry: false,
    ...(options?.onDemand ? onDemandProtectionRead : {}),
  });
}

/**
 * Each change carries an operation ID the caller chooses, so a retry of the
 * same intent is safe. apid accepts it durably and a worker applies it.
 */
export function setVersionLegalHold(
  slug: string,
  bucket: string,
  key: string,
  version: string,
  status: 'ON' | 'OFF',
  id: string = crypto.randomUUID()
) {
  return unwrap(
    api.PUT('/v1/apps/{slug}/buckets/{bucket}/objects/protection/legal-hold', {
      params: { path: { slug, bucket }, query: { key, version_id: version } },
      body: { id, legal_hold: { status } },
    })
  );
}

export function setVersionRetention(
  slug: string,
  bucket: string,
  key: string,
  version: string,
  retention: VersionRetention,
  id: string = crypto.randomUUID()
) {
  return unwrap(
    api.PUT('/v1/apps/{slug}/buckets/{bucket}/objects/protection/retention', {
      params: { path: { slug, bucket }, query: { key, version_id: version } },
      body: { id, retention },
    })
  );
}

/** A protection change until a worker settles it as ready or failed. */
export function useProtectionOperation(slug: string, bucket: string, operation: string) {
  return useQuery({
    queryKey: ['apps', slug, 'buckets', bucket, 'protection-operations', operation],
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/buckets/{bucket}/protection-operations/{operation}', {
          params: { path: { slug, bucket, operation } },
        })
      ),
    enabled: Boolean(slug && bucket && operation),
    retry: false,
    refetchInterval: (query) =>
      query.state.data?.state === 'ready' || query.state.data?.state === 'failed' ? false : 3_000,
  });
}

/* ------------------------------------------------------------------ *
 * Multipart uploads: files above the single-request limit
 * ------------------------------------------------------------------ */

export type MultipartUpload = components['schemas']['ObjectMultipartUpload'];
export type WriteProtection = components['schemas']['ObjectWriteProtection'];
export const multipartKey = (slug: string, bucket: string) =>
  ['apps', slug, 'buckets', bucket, 'multipart-uploads'] as const;

/** Sessions still open or recently settled; apid keeps a session for 24 hours. */
export function useMultipartUploads(slug: string, bucket: string) {
  return useQuery({
    queryKey: multipartKey(slug, bucket),
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/buckets/{bucket}/multipart-uploads', {
          params: { path: { slug, bucket }, query: { limit: 100 } },
        })
      ),
    enabled: Boolean(slug && bucket),
    retry: false,
    refetchInterval: (query) =>
      query.state.data?.items.some((upload) => isSettlingMultipartUpload(upload.state))
        ? 2_000
        : false,
  });
}

export function isSettlingMultipartUpload(state?: MultipartUpload['state']) {
  return state === 'aborting' || state === 'completing' || state === 'completing_conditional';
}

export function useMultipartParts(slug: string, bucket: string, upload: string) {
  return useQuery({
    queryKey: [...multipartKey(slug, bucket), upload, 'parts'],
    queryFn: () => listMultipartParts(slug, bucket, upload),
    enabled: Boolean(slug && bucket && upload),
    retry: false,
  });
}

export function abortMultipartUpload(slug: string, bucket: string, upload: string) {
  return unwrap(
    api.DELETE('/v1/apps/{slug}/buckets/{bucket}/multipart-uploads/{upload}', {
      params: { path: { slug, bucket, upload } },
    })
  );
}

// Keep this layout stable so a session can resume across dashboard releases.
const multipartFingerprintChunkBytes = 4 * 1024 * 1024;

async function multipartResumeFingerprint(file: Blob, signal?: AbortSignal) {
  // Hash each slice, then chain the leaf digests. This is a file identity,
  // independent of the provider's part sizes, ETags and wire checksums.
  const pair = new Uint8Array(64);
  for (let offset = 0; offset < file.size; offset += multipartFingerprintChunkBytes) {
    if (signal?.aborted) return null;
    const slice = await file.slice(offset, offset + multipartFingerprintChunkBytes).arrayBuffer();
    pair.set(new Uint8Array(await crypto.subtle.digest('SHA-256', slice)), 32);
    pair.set(new Uint8Array(await crypto.subtle.digest('SHA-256', pair)));
  }
  return hexDigest(pair.subarray(0, 32));
}

/**
 * Upload directly to the storage host. Gregale binds the resumable session to
 * this file fingerprint before the dashboard can reuse confirmed parts.
 */
export async function uploadMultipartObject(
  slug: string,
  bucket: string,
  file: Blob,
  key: string,
  options: {
    protection?: WriteProtection;
    onProgress?: (p: MultipartProgress) => void;
    confirmRestart?: () => Promise<boolean>;
    authorizeWrite?: () => Promise<UploadWriteCondition | null>;
    verifyChecksums?: boolean;
  } & MultipartUploadControl = {}
) {
  const { signal, onActivity } = options;
  const fingerprint = await multipartResumeFingerprint(file, signal);
  if (!fingerprint || signal?.aborted) return null;
  const contentType = file.type || 'application/octet-stream';
  const { identity, checkpointKey } = await multipartCompletionIdentity(
    { slug, bucket, key, fingerprint, size: file.size, contentType },
    options.protection
  );
  if (signal?.aborted) return null;
  const recovered = await recoverMultipartCompletion(
    identity,
    checkpointKey,
    options.confirmRestart,
    Boolean(options.authorizeWrite),
    options
  );
  if (!recovered || 'id' in recovered) return recovered;
  if (signal?.aborted) return null;
  let { raw, condition } = recovered;
  const checksumAlgorithm =
    raw === null && options.verifyChecksums ? 'SHA256' : recovered.checksumAlgorithm;
  if (!condition && options.authorizeWrite) {
    const authorized = await options.authorizeWrite();
    if (!authorized || signal?.aborted) return null;
    condition = authorized;
  }
  if (raw === null && (condition || checksumAlgorithm))
    raw = saveMultipartRequest(identity, checkpointKey, condition, checksumAlgorithm);
  const session =
    recovered.session ??
    (await unwrap(
      api.POST('/v1/apps/{slug}/buckets/{bucket}/multipart-uploads', {
        params: { path: { slug, bucket } },
        body: {
          key,
          size_bytes: file.size,
          content_type: contentType,
          resume_fingerprint: fingerprint,
          ...(checksumAlgorithm ? { checksum_algorithm: checksumAlgorithm } : {}),
          ...condition,
          ...(options.protection ? { protection: options.protection } : {}),
        },
      })
    ));
  if (session.resume_fingerprint !== fingerprint) {
    throw new Error('Storage could not confirm the file for this upload. Try again later.');
  }
  if (session.checksum_algorithm !== checksumAlgorithm)
    throw new Error('Storage could not confirm checksum settings for this upload.');
  checkWriteCondition(session, condition);
  if (!recovered.session && raw)
    raw = saveMultipartSession(identity, session, checkpointKey, raw, condition, checksumAlgorithm);
  if (signal?.aborted) return null;
  onActivity?.(session, 'uploading');
  const parts = await transferMultipartParts(slug, bucket, session, file, {
    onProgress: options.onProgress,
    signal,
  });
  if (!parts || signal?.aborted) return null;
  onActivity?.(session, 'completing');
  return completeMultipartWithCheckpoint(identity, session, parts, checkpointKey, raw, condition);
}

/* ------------------------------------------------------------------ *
 * Upload routes: POST /uploads/{name} on the app's own hostname
 * ------------------------------------------------------------------ */

export type UploadRoute = components['schemas']['ObjectUploadRoute'];
export type UploadRouteRequest = components['schemas']['CreateObjectUploadRouteRequest'];
export const uploadRoutesKey = (slug: string) => ['apps', slug, 'upload-routes'] as const;

export function useUploadRoutes(slug: string) {
  return useQuery({
    queryKey: uploadRoutesKey(slug),
    queryFn: () => unwrap(api.GET('/v1/apps/{slug}/upload-routes', { params: { path: { slug } } })),
    enabled: Boolean(slug),
    retry: false,
  });
}

/** Create a route, or update the one with this name. */
export function saveUploadRoute(slug: string, body: UploadRouteRequest) {
  return unwrap(api.POST('/v1/apps/{slug}/upload-routes', { params: { path: { slug } }, body }));
}

export function deleteUploadRoute(slug: string, route: string) {
  return unwrap(
    api.DELETE('/v1/apps/{slug}/upload-routes/{route}', { params: { path: { slug, route } } })
  );
}

/* ------------------------------------------------------------------ *
 * Change notifications
 * ------------------------------------------------------------------ */

export type NotificationRule = components['schemas']['ObjectNotificationRule'];
export const notificationsKey = (slug: string, bucket: string) =>
  ['apps', slug, 'buckets', bucket, 'notifications'] as const;

export function useBucketNotifications(slug: string, bucket: string) {
  return useQuery({
    queryKey: notificationsKey(slug, bucket),
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/buckets/{bucket}/notifications', {
          params: { path: { slug, bucket } },
        })
      ),
    enabled: Boolean(slug && bucket),
    retry: false,
  });
}

/** Replace every rule, including any an app's compute triggers manage. */
export function setBucketNotifications(slug: string, bucket: string, rules: NotificationRule[]) {
  return unwrap(
    api.PUT('/v1/apps/{slug}/buckets/{bucket}/notifications', {
      params: { path: { slug, bucket } },
      body: { rules },
    })
  );
}

export function clearBucketNotifications(slug: string, bucket: string) {
  return unwrap(
    api.DELETE('/v1/apps/{slug}/buckets/{bucket}/notifications', {
      params: { path: { slug, bucket } },
    })
  );
}

/* ------------------------------------------------------------------ *
 * Write receipts: tracked S3 writes, copies and upload-route uploads
 * ------------------------------------------------------------------ */

export type { WriteReceipt } from './object-storage-write-receipts';
export type ReceiptStatus = 'pending' | 'completed' | 'failed' | 'all';
export const receiptsKey = (slug: string, bucket: string) =>
  ['apps', slug, 'buckets', bucket, 'write-receipts'] as const;

export function useWriteReceipts(
  slug: string,
  bucket: string,
  status: ReceiptStatus,
  cursor: string
) {
  return useQuery({
    queryKey: [...receiptsKey(slug, bucket), status, cursor],
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/buckets/{bucket}/write-receipts', {
          params: {
            path: { slug, bucket },
            query: { status, limit: 50, ...(cursor ? { cursor } : {}) },
          },
        })
      ),
    enabled: Boolean(slug && bucket),
    retry: false,
  });
}

/** One receipt by the ID an upload returned as X-Gregale-Upload-ID. */
export function useWriteReceipt(slug: string, bucket: string, receipt: string) {
  return useQuery({
    queryKey: [...receiptsKey(slug, bucket), 'one', receipt],
    queryFn: () => getWriteReceipt({ slug, bucket }, receipt),
    enabled: Boolean(slug && bucket && receipt),
    retry: false,
    // Pending has no confirmed outcome yet; read it again until it settles.
    refetchInterval: (query) => (query.state.data?.status === 'pending' ? 5_000 : false),
  });
}
