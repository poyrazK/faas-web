import { sha256 } from '@noble/hashes/sha2.js';
import { validSHA256 } from './object-storage-checksums';
import { fetchSigned, StorageUnreachableError } from './object-storage-signed-transfer';
import type { components } from './schema';

type SignRequest = components['schemas']['ObjectSignRequest'];
type SignedRequest = components['schemas']['ObjectSignedRequest'];
export type MultipartChecksum = components['schemas']['ObjectMultipartDownloadChecksum'];
type ResumeRange = components['schemas']['ObjectDownloadResumeRange'];
export type VerifiedDownloadSigner = (request: SignRequest) => Promise<SignedRequest>;

export type VerifiedDownloadSource = { key: string; bytes: number } & (
  { etag: string; versionId?: never } | { versionId: string; etag?: never }
);

type SaveFilePicker = (options: { suggestedName: string }) => Promise<FileSystemFileHandle>;
const bufferedDownloadMaxBytes = 64 * 1024 ** 2;
export const maxDownloadRetries = 2;

class DownloadInterrupted extends Error {}
export class DownloadPartMismatch extends Error {}

export function isDownloadInterruption(error: unknown) {
  return error instanceof DownloadInterrupted || error instanceof StorageUnreachableError;
}

function saveName(key: string) {
  const name = key
    .split('/')
    .at(-1)
    ?.replace(/[\\<>:"|?*]/g, '_')
    .trim();
  return name && name !== '.' && name !== '..' ? name : 'download';
}

export function downloadFilePicker() {
  const picker =
    typeof window !== 'undefined' &&
    (window as Window & { showSaveFilePicker?: SaveFilePicker }).showSaveFilePicker;
  if (!picker) return undefined;
  return async (key: string) => {
    try {
      return await picker.call(window, { suggestedName: saveName(key) });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return undefined;
      throw error;
    }
  };
}

function saveBufferedDownload(chunks: BlobPart[], name: string) {
  const url = URL.createObjectURL(new Blob(chunks, { type: 'application/octet-stream' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.rel = 'noreferrer';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function expectedDownloadChecksum(
  response: Response,
  source: VerifiedDownloadSource,
  multipart: MultipartChecksum | undefined,
  range: ResumeRange | undefined,
  expiresAt: string
) {
  if (response.status === 412)
    throw new Error('The selected object changed. Refresh Files and try again.');
  if (response.status === 501)
    throw new Error('SHA-256 verification is unavailable for this file.');
  if (response.status === 403 && Date.parse(expiresAt) <= Date.now())
    throw new DownloadInterrupted('The signed download URL expired.');
  if (range) {
    if (
      response.status !== 206 ||
      response.headers.get('Content-Range') !==
        `bytes ${range.offset}-${range.size_bytes - 1}/${range.size_bytes}`
    )
      throw new Error('Storage did not return the signed download range.');
  } else if (response.status !== 200 || response.headers.has('Content-Range')) {
    throw new Error(`Storage could not return the complete file (${response.status}).`);
  }
  if (
    (source.etag && response.headers.get('ETag') !== source.etag) ||
    (source.versionId && response.headers.get('X-Amz-Version-Id') !== source.versionId)
  )
    throw new Error('Storage returned a different object revision. Refresh Files and try again.');
  const encoding = response.headers.get('Content-Encoding');
  const checksum = response.headers.get('X-Amz-Checksum-Sha256');
  const type = response.headers.get('X-Amz-Checksum-Type');
  if (encoding && encoding.toLowerCase() !== 'identity')
    throw new Error('SHA-256 verification is unavailable for this file.');
  if (!range && multipart) {
    if (type !== 'COMPOSITE' || checksum !== multipart.checksum_sha256)
      throw new Error(
        'Storage returned a different multipart checksum. Refresh Files and try again.'
      );
  } else if (!range && (!validSHA256(checksum) || (type && type !== 'FULL_OBJECT'))) {
    throw new Error('SHA-256 verification is unavailable for this file.');
  }
  const length = response.headers.get('Content-Length');
  if (
    length !== null &&
    (!/^\d+$/.test(length) || Number(length) !== source.bytes - (range?.offset ?? 0))
  )
    throw new Error('The file size changed. Refresh Files and try again.');
  return checksum;
}

function base64Checksum(digest: Uint8Array) {
  return btoa(String.fromCharCode(...digest));
}

export function multipartVerifier(manifest: MultipartChecksum, size: number) {
  const { parts, checksum_sha256: checksum } = manifest;
  const invalid = () => new Error('Storage did not return a complete multipart checksum manifest.');
  if (
    !Array.isArray(parts) ||
    parts.length < 1 ||
    parts.length > 10_000 ||
    typeof checksum !== 'string' ||
    !validSHA256(checksum.slice(0, 44)) ||
    checksum.slice(44) !== `-${parts.length}`
  )
    throw invalid();

  let total = 0;
  for (const [index, part] of parts.entries()) {
    if (
      !part ||
      part.part_number !== index + 1 ||
      !Number.isSafeInteger(part.size_bytes) ||
      part.size_bytes < 1 ||
      part.size_bytes > 5 * 1024 ** 3 ||
      part.size_bytes > size - total ||
      !validSHA256(part.checksum_sha256)
    )
      throw invalid();
    total += part.size_bytes;
  }
  if (total !== size) throw invalid();

  const composite = sha256.create();
  let digest = sha256.create();
  let index = 0;
  let used = 0;
  let verifiedBytes = 0;
  return {
    update(value: Uint8Array) {
      // Network chunks can cross one or more original upload part boundaries.
      for (let offset = 0; offset < value.byteLength;) {
        const part = parts[index];
        const end = Math.min(value.byteLength, offset + part.size_bytes - used);
        digest.update(value.subarray(offset, end));
        used += end - offset;
        offset = end;
        if (used === part.size_bytes) {
          const actual = digest.digest();
          if (base64Checksum(actual) !== part.checksum_sha256)
            throw new DownloadPartMismatch(
              `Downloaded part ${part.part_number} failed SHA-256 verification.`
            );
          composite.update(actual);
          verifiedBytes += part.size_bytes;
          digest = sha256.create();
          used = 0;
          index++;
        }
      }
    },
    get verifiedBytes() {
      return verifiedBytes;
    },
    discardUnverifiedPart() {
      if (used > 0) digest = sha256.create();
      used = 0;
    },
    verify() {
      if (index !== parts.length || `${base64Checksum(composite.digest())}-${index}` !== checksum)
        throw new Error('The downloaded parts failed composite SHA-256 verification.');
    },
  };
}

export function sameMultipartChecksum(
  original: MultipartChecksum,
  refreshed: MultipartChecksum | undefined
) {
  return (
    refreshed?.checksum_sha256 === original.checksum_sha256 &&
    Array.isArray(refreshed.parts) &&
    refreshed.parts.length === original.parts.length &&
    original.parts.every((part, i) => {
      const next = refreshed.parts[i];
      return (
        next?.part_number === part.part_number &&
        next.size_bytes === part.size_bytes &&
        next.checksum_sha256 === part.checksum_sha256
      );
    })
  );
}

export function verifiedDownloadRequest(
  source: VerifiedDownloadSource,
  verifyMultipart: boolean
): SignRequest {
  return {
    key: source.key,
    method: 'GET',
    expires_in: 300,
    checksum_mode: 'ENABLED',
    ...(verifyMultipart ? { verify_multipart: true } : {}),
    ...(source.versionId ? { version_id: source.versionId } : { if_match: source.etag }),
  };
}

export async function signVerifiedDownload(sign: VerifiedDownloadSigner, request: SignRequest) {
  const signed = await sign(request);
  const headers = new Headers(signed.headers);
  const range = request.resume_range;
  if (
    signed.method !== 'GET' ||
    headers.get('X-Amz-Checksum-Mode') !== 'ENABLED' ||
    headers.get('If-Match') !== (request.if_match ?? null) ||
    headers.get('Range') !== (range ? `bytes=${range.offset}-${range.size_bytes - 1}` : null)
  )
    throw new Error('Storage did not issue a checksum-enabled URL for the selected file.');
  return { ...signed, headers };
}

export async function openVerifiedDownload(
  signed: Awaited<ReturnType<typeof signVerifiedDownload>>,
  source: VerifiedDownloadSource,
  multipart: MultipartChecksum | undefined,
  range: ResumeRange | undefined
) {
  const response = await fetchSigned(signed.url, {
    method: 'GET',
    headers: signed.headers,
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
  });
  const reader = response.body?.getReader();
  try {
    const expected = expectedDownloadChecksum(
      response,
      source,
      multipart,
      range,
      signed.expires_at
    );
    return { reader, expected };
  } catch (error) {
    await releaseDownloadReader(reader);
    throw error;
  }
}

export async function releaseDownloadReader(reader?: ReadableStreamDefaultReader<Uint8Array>) {
  if (reader) {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

export async function readDownloadBytes(
  reader: ReadableStreamDefaultReader<Uint8Array> | undefined,
  bytes: number,
  total: number,
  consume: (value: Uint8Array) => Promise<void>
) {
  while (reader) {
    // Only transport errors are retryable. Hashing and writes happen outside this catch.
    const { done, value } = await reader.read().catch((error: unknown) => {
      if (error instanceof TypeError)
        throw new DownloadInterrupted('The download connection was interrupted.');
      throw error;
    });
    if (done) break;
    bytes += value.byteLength;
    if (bytes > total) throw new Error('Storage returned more bytes than expected.');
    await consume(value);
  }
  if (bytes !== total)
    throw new DownloadInterrupted('The download ended before the complete file arrived.');
}

/** Call directly from a user action so the save picker can run before any network awaits. */
export async function saveVerifiedDownload(
  source: VerifiedDownloadSource,
  sign: VerifiedDownloadSigner,
  verifyMultipart = false,
  resumeMultipart = false
) {
  if (!Number.isSafeInteger(source.bytes) || source.bytes < 0)
    throw new Error('Storage did not report a valid file size.');
  const picker = downloadFilePicker();
  let handle: FileSystemFileHandle | undefined;
  if (picker) {
    handle = await picker(source.key);
    if (!handle) return false;
  } else if (source.bytes > bufferedDownloadMaxBytes) {
    throw new Error('Verifying files over 64 MiB requires a browser with a file save picker.');
  }

  const request = verifiedDownloadRequest(source, verifyMultipart);
  let signed = await signVerifiedDownload(sign, request);
  const multipart = signed.multipart_checksum;
  if (multipart && !verifyMultipart)
    throw new Error('Storage returned a multipart checksum for a full-object download.');
  const verifier = multipart ? multipartVerifier(multipart, source.bytes) : undefined;
  const digest = verifier ? undefined : sha256.create();
  const chunks: BlobPart[] = [];
  let range: ResumeRange | undefined;
  let writer: FileSystemWritableFileStream | undefined;
  try {
    for (let retries = 0; ; retries++) {
      let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
      let offset: number;
      try {
        const download = await openVerifiedDownload(signed, source, multipart, range);
        reader = download.reader;
        writer ??= await handle?.createWritable();
        await readDownloadBytes(reader, range?.offset ?? 0, source.bytes, async (value) => {
          if (verifier) verifier.update(value);
          else digest?.update(value);
          const chunk = new Uint8Array(value);
          if (writer) await writer.write(chunk);
          else chunks.push(chunk);
        });
        verifier?.verify();
        if (digest && base64Checksum(digest.digest()) !== download.expected)
          throw new Error('The downloaded bytes failed SHA-256 verification.');
        break;
      } catch (error) {
        if (
          !resumeMultipart ||
          !handle ||
          !multipart ||
          !verifier ||
          retries >= maxDownloadRetries ||
          verifier.verifiedBytes >= source.bytes ||
          !isDownloadInterruption(error)
        )
          throw error;
        offset = verifier.verifiedBytes;
      } finally {
        await releaseDownloadReader(reader);
      }

      // Keep the verified prefix, including its contribution to the composite digest.
      if (writer) {
        await writer.truncate(offset);
        await writer.seek(offset);
      }
      verifier.discardUnverifiedPart();
      range = offset > 0 ? { offset, size_bytes: source.bytes } : undefined;
      signed = await signVerifiedDownload(
        sign,
        range ? { ...request, resume_range: range } : request
      );
      if (!sameMultipartChecksum(multipart, signed.multipart_checksum))
        throw new Error(
          'Storage returned a different multipart checksum. Refresh Files and try again.'
        );
    }
    if (writer) await writer.close();
    else saveBufferedDownload(chunks, saveName(source.key));
    return true;
  } catch (error) {
    if (writer) await writer.abort().catch(() => undefined);
    throw error;
  }
}
