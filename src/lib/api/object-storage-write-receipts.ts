import { api, ApiError, unwrap } from './client';
import { validSHA256 } from './object-storage-checksums';
import type { components } from './schema';

export type WriteReceipt = components['schemas']['ObjectWriteReceipt'];

interface BucketScope {
  slug: string;
  bucket: string;
}

export interface PendingObjectPut {
  id: string;
  key: string;
  bytes: number;
  checksumSHA256?: string;
}

export function getWriteReceipt({ slug, bucket }: BucketScope, receipt: string) {
  return unwrap(
    api.GET('/v1/apps/{slug}/buckets/{bucket}/write-receipts/{receipt}', {
      params: { path: { slug, bucket, receipt } },
    })
  );
}

const storageKey = (bucket: string) => `gregale.pending-object-puts.v1:${bucket}`;
const validReceiptID = (id: unknown): id is string =>
  typeof id === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);

function validAttempt(value: unknown): value is PendingObjectPut {
  if (!value || typeof value !== 'object') return false;
  const attempt = value as Partial<PendingObjectPut>;
  return (
    validReceiptID(attempt.id) &&
    typeof attempt.key === 'string' &&
    attempt.key.length > 0 &&
    typeof attempt.bytes === 'number' &&
    Number.isSafeInteger(attempt.bytes) &&
    attempt.bytes >= 0 &&
    (attempt.checksumSHA256 === undefined || validSHA256(attempt.checksumSHA256))
  );
}

export function pendingObjectPuts(bucket: string): PendingObjectPut[] {
  try {
    const raw = sessionStorage.getItem(storageKey(bucket));
    if (raw === null) return [];
    const attempts: unknown = JSON.parse(raw);
    if (Array.isArray(attempts) && attempts.every(validAttempt)) return attempts;
  } catch (cause) {
    throw new Error('Allow browser storage to recover uploads in this tab.', { cause });
  }
  throw new Error('Could not read previous uploads in this tab.');
}

/** A signed URL stays in memory. Its receipt, destination and expected checksum survive a reload. */
export function rememberObjectPut(
  bucket: string,
  key: string,
  bytes: number,
  id: string | undefined,
  checksumSHA256?: string
) {
  if (!validReceiptID(id)) throw new Error('Storage did not return a receipt for this upload.');
  const attempts = pendingObjectPuts(bucket);
  if (attempts.some((attempt) => attempt.key === key))
    throw new Error('Check the previous upload for this key before trying again.');
  const attempt = { id, key, bytes, checksumSHA256 };
  const pending = [...attempts, attempt];
  try {
    sessionStorage.setItem(storageKey(bucket), JSON.stringify(pending));
  } catch (cause) {
    throw new Error(
      'Could not save the upload receipt in this tab. Free browser storage and try again.',
      {
        cause,
      }
    );
  }
  return { attempt, pending };
}

export function forgetObjectPut(bucket: string, attempt: PendingObjectPut) {
  try {
    const pending = pendingObjectPuts(bucket);
    if (!pending.some((record) => record.id === attempt.id && record.key === attempt.key)) return;
    const remaining = pending.filter((record) => record.id !== attempt.id);
    if (remaining.length) sessionStorage.setItem(storageKey(bucket), JSON.stringify(remaining));
    else sessionStorage.removeItem(storageKey(bucket));
    return remaining;
  } catch {
    // A known outcome is still valid if browser storage retains its receipt.
  }
}

export async function checkObjectPut(scope: BucketScope, attempt: PendingObjectPut) {
  let receipt: WriteReceipt;
  try {
    receipt = await getWriteReceipt(scope, attempt.id);
  } catch (error) {
    if (error instanceof ApiError && error.isNotFound && error.code === 'object_storage_not_found')
      return 'missing';
    throw error;
  }
  if (
    receipt?.id !== attempt.id ||
    receipt.bucket_id !== scope.bucket ||
    receipt.key !== attempt.key ||
    receipt.bytes !== attempt.bytes ||
    receipt.operation !== 'put' ||
    (receipt.status !== 'pending' &&
      receipt.status !== 'completed' &&
      receipt.status !== 'failed') ||
    (receipt.status === 'completed' && (typeof receipt.etag !== 'string' || !receipt.etag.trim()))
  )
    throw new Error('Storage returned an invalid receipt for this upload.');
  if (
    receipt.status === 'completed' &&
    attempt.checksumSHA256 &&
    receipt.checksum_sha256 !== attempt.checksumSHA256
  )
    throw new Error('The upload receipt checksum did not match the selected file.');
  return receipt.status;
}
