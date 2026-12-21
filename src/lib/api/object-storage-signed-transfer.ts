import type { UploadWriteCondition } from './object-storage-multipart-completion';
import type { components } from './schema';

/**
 * A request to a signed URL goes to the storage host, not to the API, so a
 * network failure there is not "could not reach the API": the API just
 * answered with the URL. `errorMessage` shows this message as it is.
 */
export class StorageUnreachableError extends Error {
  constructor() {
    super('Could not reach the storage endpoint. Check your connection and try again.');
    this.name = 'StorageUnreachableError';
  }
}

/** fetch against a signed URL, with its network failures named for the storage host. */
export async function fetchSigned(url: string, init: RequestInit) {
  try {
    return await fetch(url, init);
  } catch (error) {
    // fetch rejects with a TypeError for CORS, DNS and dropped connections.
    if (error instanceof TypeError) throw new StorageUnreachableError();
    throw error;
  }
}

export class StorageUploadError extends Error {
  constructor(
    readonly status: number,
    readonly retryAfter: string | null
  ) {
    super(`Upload failed (${status}). Request a new upload and try again.`);
    this.name = 'StorageUploadError';
  }
}

/** Direct provider request: never use the authenticated Gregale client. */
export async function uploadSignedObject(
  signed: components['schemas']['ObjectSignedRequest'],
  file: Blob,
  condition?: UploadWriteCondition,
  checksumSHA256?: string
) {
  const headers = new Headers(signed.headers);
  if (
    condition &&
    (headers.get('If-Match') !== (condition.if_match ?? null) ||
      headers.get('If-None-Match') !== (condition.if_none_match ?? null))
  )
    throw new Error('Storage could not confirm overwrite protection for this upload.');
  if (checksumSHA256 && headers.get('X-Amz-Checksum-Sha256') !== checksumSHA256)
    throw new Error('Storage could not confirm the checksum on the signed upload request.');
  // fetch sets this forbidden header from the File body, matching the signature.
  headers.delete('Content-Length');
  const response = await fetchSigned(signed.url, {
    method: 'PUT',
    headers,
    body: file,
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  });
  if (condition && (response.status === 409 || response.status === 412 || response.status === 404))
    throw new Error(
      'The object changed during the upload. Review the current object before trying again.'
    );
  // Provider error bodies may contain infrastructure details. Do not display them.
  if (!response.ok)
    throw new StorageUploadError(response.status, response.headers.get('Retry-After'));
  if (checksumSHA256 && response.headers.get('X-Amz-Checksum-Sha256') !== checksumSHA256)
    throw new Error('Storage did not return a matching checksum for this upload.');
}
