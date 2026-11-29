import { api, ApiError, unwrap } from './client';
import { sha256Blob } from './object-storage-checksums';
import {
  StorageUnreachableError,
  StorageUploadError,
  uploadSignedObject,
} from './object-storage-signed-transfer';
import type { components } from './schema';

type Upload = components['schemas']['ObjectMultipartUpload'];
type Part = components['schemas']['ObjectMultipartPart'];
type SignedRequest = components['schemas']['ObjectSignedRequest'];

const parallelParts = 2;
const maxAttempts = 3;
const maxAutomaticDelay = 30_000;

export interface MultipartProgress {
  confirmedBytes: number;
  totalBytes: number;
}

export function listMultipartParts(
  slug: string,
  bucket: string,
  upload: string,
  marker = 0,
  limit = 1000
) {
  return unwrap(
    api.GET('/v1/apps/{slug}/buckets/{bucket}/multipart-uploads/{upload}/parts', {
      params: {
        path: { slug, bucket, upload },
        query: { part_number_marker: marker, limit },
      },
    })
  );
}

function retryAfterMillis(value: string | null) {
  if (!value) return 0;
  if (/^\d+$/.test(value)) return Number(value) * 1000;
  return Math.max(0, (Date.parse(value) || 0) - Date.now());
}

function retryablePut(error: unknown) {
  return (
    error instanceof StorageUnreachableError ||
    (error instanceof StorageUploadError && [408, 429, 500, 502, 503, 504].includes(error.status))
  );
}

function retryableSign(error: unknown) {
  return (
    error instanceof ApiError &&
    (error.status === 429 ||
      error.code === 'object_storage_bucket_transition' ||
      error.code === 'object_storage_busy')
  );
}

function delay(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal.addEventListener('abort', done, { once: true });
  });
}

export async function transferMultipartParts(
  slug: string,
  bucket: string,
  session: Upload,
  file: Blob,
  options: {
    onProgress?: (progress: MultipartProgress) => void;
    concurrency?: number;
    signal?: AbortSignal;
  } = {}
) {
  const { signal } = options;
  const verifyChecksums = session.checksum_algorithm === 'SHA256';
  if (session.checksum_algorithm && !verifyChecksums)
    throw new Error('This upload uses an unsupported part checksum.');
  const { part_size_bytes: partSize, part_count: count, id } = session;
  if (
    session.state !== 'active' ||
    !Number.isSafeInteger(partSize) ||
    partSize <= 0 ||
    !Number.isSafeInteger(count) ||
    count < 1 ||
    count > 10_000 ||
    count !== Math.ceil(file.size / partSize)
  )
    throw new Error('Storage returned an invalid part layout for this upload.');

  const bytesFor = (part: number) => Math.min(partSize, file.size - (part - 1) * partSize);
  const contentFor = (part: number) => {
    const offset = (part - 1) * partSize;
    return file.slice(offset, offset + bytesFor(part));
  };
  const checksums = new Map<number, string>();
  async function partChecksum(part: number, content: Blob, signal?: AbortSignal) {
    if (!verifyChecksums) return;
    const expected = checksums.get(part);
    if (expected) return expected;
    const encoded = await sha256Blob(content, signal);
    if (encoded) checksums.set(part, encoded);
    return encoded;
  }

  function verifyPart(part: Part, expected: string | undefined) {
    if (verifyChecksums && (!expected || part.checksum_sha256 !== expected))
      throw new Error(
        `Storage could not verify part ${part.part_number} against this file. Cancel the unfinished upload before starting again.`
      );
  }
  const validPart = (part: Part) =>
    Number.isInteger(part.part_number) &&
    part.part_number >= 1 &&
    part.part_number <= count &&
    part.size_bytes === bytesFor(part.part_number) &&
    typeof part.etag === 'string' &&
    part.etag.trim().length > 0;

  async function confirmedParts() {
    const parts = new Map<number, Part>();
    for (let marker = 0; !signal?.aborted;) {
      const page = await listMultipartParts(slug, bucket, id, marker);
      if (signal?.aborted) return null;
      for (const part of page.items) {
        if (!validPart(part)) continue;
        if (verifyChecksums) {
          const expected = await partChecksum(
            part.part_number,
            contentFor(part.part_number),
            signal
          );
          if (signal?.aborted) return null;
          verifyPart(part, expected);
        }
        parts.set(part.part_number, part);
      }
      const next = page.next_part_number_marker;
      if (!next) return parts;
      if (!Number.isInteger(next) || next <= marker || next > count)
        throw new Error('Storage returned an invalid page of upload parts.');
      marker = next;
    }
    return null;
  }

  const confirmed = await confirmedParts();
  if (!confirmed) return null;
  const missing: number[] = [];
  let confirmedBytes = 0;
  for (let part = 1; part <= count; part++) {
    if (confirmed.has(part)) confirmedBytes += bytesFor(part);
    else missing.push(part);
  }
  const progress = () => options.onProgress?.({ confirmedBytes, totalBytes: file.size });
  progress();

  const stop = new AbortController();
  let next = 0;
  let failure: { error: unknown } | undefined;
  let retryAt = 0;

  function backOff(attempt: number, header: string | null, cause: unknown) {
    const wait = Math.max(retryAfterMillis(header), 400 * 2 ** attempt + Math.random() * 200);
    if (wait > maxAutomaticDelay) throw cause;
    retryAt = Math.max(retryAt, Date.now() + Math.ceil(wait));
  }

  async function requestWhenReady<T>(send: () => Promise<T>) {
    while (!stop.signal.aborted && Date.now() < retryAt)
      await delay(retryAt - Date.now(), stop.signal);
    if (!stop.signal.aborted) return send();
  }

  async function signPart(part: number, checksum: string | undefined) {
    for (let attempt = 0; !stop.signal.aborted; attempt++) {
      const result = await requestWhenReady(() =>
        api.POST(
          '/v1/apps/{slug}/buckets/{bucket}/multipart-uploads/{upload}/parts/{part}/signed-url',
          {
            params: { path: { slug, bucket, upload: id, part } },
            body: { expires_in: 300, ...(checksum ? { checksum_sha256: checksum } : {}) },
          }
        )
      );
      if (!result) return;
      try {
        const signed = await unwrap(Promise.resolve(result));
        if (checksum && new Headers(signed.headers).get('x-amz-checksum-sha256') !== checksum)
          throw new Error('Storage could not confirm the checksum on the signed upload request.');
        return signed;
      } catch (error) {
        if (!retryableSign(error) || attempt + 1 >= maxAttempts) throw error;
        backOff(attempt, result.response.headers.get('Retry-After'), error);
      }
    }
  }

  async function transferPart(part: number) {
    const content = contentFor(part);
    const checksum = await partChecksum(part, content, stop.signal);
    let signed: SignedRequest | undefined;
    for (let attempt = 0; !stop.signal.aborted; attempt++) {
      if (!signed || Date.parse(signed.expires_at) <= Date.now())
        signed = await signPart(part, checksum);
      const url = signed;
      if (!url) return false;
      try {
        return Boolean(
          await requestWhenReady(async () => {
            // A sibling's response can extend the cooldown while this URL waits.
            if (Date.parse(url.expires_at) <= Date.now())
              throw new Error(
                'The signed part URL expired. Choose the same file and key to resume.'
              );
            await uploadSignedObject(url, content);
            return true;
          })
        );
      } catch (error) {
        const retryable = retryablePut(error);
        const conflicts = error instanceof StorageUploadError && error.status === 409;
        if (!retryable && !conflicts) throw error;
        if (retryable)
          backOff(attempt, error instanceof StorageUploadError ? error.retryAfter : null, error);
        // A provider can commit the part even when the browser lost its reply.
        const page = await requestWhenReady(() =>
          listMultipartParts(slug, bucket, id, part - 1, 1)
        );
        if (!page) return false;
        const uploaded = page.items.find((entry) => entry.part_number === part && validPart(entry));
        if (uploaded) {
          verifyPart(uploaded, checksum);
          return true;
        }
        if (!retryable || attempt + 1 >= maxAttempts) throw error;
      }
    }
    return false;
  }

  async function worker() {
    while (!stop.signal.aborted && next < missing.length) {
      const part = missing[next++];
      try {
        if (!(await transferPart(part))) return;
        confirmedBytes += bytesFor(part);
        progress();
      } catch (error) {
        failure ??= { error };
        stop.abort();
      }
    }
  }

  const concurrency = options.concurrency ?? parallelParts;
  // Stop scheduling and wake workers in backoff. Requests already sent settle normally.
  const stopScheduling = () => stop.abort();
  signal?.addEventListener('abort', stopScheduling, { once: true });
  try {
    if (signal?.aborted) return null;
    await Promise.all(Array.from({ length: Math.min(concurrency, missing.length) }, worker));
  } finally {
    signal?.removeEventListener('abort', stopScheduling);
  }
  if (signal?.aborted) return null;
  if (failure) throw failure.error;

  const finalParts = await confirmedParts();
  if (!finalParts) return null;
  if (finalParts.size !== count)
    throw new Error(
      `Storage confirmed ${finalParts.size} of ${count} parts. Choose the same file and key to resume.`
    );
  return [...finalParts.values()]
    .sort((a, b) => a.part_number - b.part_number)
    .map(({ part_number, etag, checksum_sha256 }) => ({
      part_number,
      etag,
      ...(verifyChecksums ? { checksum_sha256 } : {}),
    }));
}
