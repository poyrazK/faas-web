import { sha256 } from '@noble/hashes/sha2.js';
import { api, ApiError, unwrap } from './client';
import { validSHA256 } from './object-storage-checksums';
import type { components } from './schema';

type Session = components['schemas']['ObjectMultipartUpload'];
type Part = components['schemas']['ObjectMultipartCompletedPart'];

interface UploadIdentity {
  slug: string;
  bucket: string;
  key: string;
  fingerprint: string;
  size: number;
  contentType: string;
  settings: string;
}

export type UploadWriteCondition =
  { if_match: string; if_none_match?: never } | { if_match?: never; if_none_match: '*' };

interface PendingUpload {
  settings: string;
  condition?: UploadWriteCondition;
  checksumAlgorithm?: 'SHA256';
}

interface SessionCheckpoint extends PendingUpload {
  uploadId: string;
  partSize: number;
  parts?: Part[];
}

type CompletionCheckpoint = SessionCheckpoint & { parts: Part[] };

export function validWriteETag(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 256 && /^"[!#-~]+"$/.test(value);
}

function validCondition(value: unknown): value is UploadWriteCondition {
  if (!value || typeof value !== 'object') return false;
  const condition = value as Partial<UploadWriteCondition>;
  return (
    (validWriteETag(condition.if_match) && condition.if_none_match === undefined) ||
    (condition.if_match === undefined && condition.if_none_match === '*')
  );
}

export function checkWriteCondition(session: Session, condition?: UploadWriteCondition) {
  if (
    session.if_match !== condition?.if_match ||
    session.if_none_match !== condition?.if_none_match
  )
    throw new Error('Storage could not confirm overwrite protection for this upload.');
}

function writeConflict() {
  return new Error(
    'The object changed during the upload. Review the current object before trying again.'
  );
}

const conditionalFailureCodes = new Set([
  'precondition_failed',
  'conditional_conflict',
  'conditional_not_found',
]);

export function hexDigest(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function digestJSON(input: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(input));
  return hexDigest(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));
}

export async function multipartCompletionIdentity(
  input: Omit<UploadIdentity, 'settings'>,
  protection: components['schemas']['ObjectWriteProtection'] | undefined
) {
  const [destination, settings] = await Promise.all([
    digestJSON([input.bucket, input.key, input.fingerprint]),
    digestJSON([input.size, input.contentType, protection ?? null]),
  ]);
  return {
    identity: { ...input, settings },
    checkpointKey: `gregale.multipart-completion.v1:${destination}`,
  };
}

function validParts(
  parts: unknown,
  algorithm: PendingUpload['checksumAlgorithm']
): parts is Part[] {
  return (
    Array.isArray(parts) &&
    parts.length > 0 &&
    parts.length <= 10_000 &&
    parts.every((part, index) => {
      const etag: unknown = part?.etag;
      const checksum: unknown = part?.checksum_sha256;
      return (
        part?.part_number === index + 1 &&
        typeof etag === 'string' &&
        etag.length > 0 &&
        etag.length <= 256 &&
        (algorithm ? validSHA256(checksum) : checksum === undefined) &&
        !Array.from(etag, (character) => character.charCodeAt(0)).some(
          (code) => code < 32 || code === 127
        )
      );
    })
  );
}

function decodeCheckpoint(raw: string): PendingUpload | SessionCheckpoint | null {
  try {
    const parsed = JSON.parse(raw) as Partial<CompletionCheckpoint> | null;
    if (
      !parsed ||
      typeof parsed.settings !== 'string' ||
      !/^[0-9a-f]{64}$/.test(parsed.settings) ||
      (parsed.checksumAlgorithm !== undefined && parsed.checksumAlgorithm !== 'SHA256') ||
      (parsed.condition !== undefined && !validCondition(parsed.condition))
    )
      return null;

    const { settings, condition, checksumAlgorithm, uploadId, partSize, parts } = parsed;
    const pending = { settings, condition, checksumAlgorithm };
    if (
      uploadId === undefined &&
      partSize === undefined &&
      parts === undefined &&
      (condition || checksumAlgorithm)
    )
      return pending;
    if (
      typeof uploadId === 'string' &&
      /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(uploadId) &&
      typeof partSize === 'number' &&
      Number.isSafeInteger(partSize) &&
      partSize > 0 &&
      (parts === undefined ? condition || checksumAlgorithm : validParts(parts, checksumAlgorithm))
    )
      return { ...pending, uploadId, partSize, parts };
  } catch {
    // A damaged record could represent a completion whose response was lost.
  }
  return null;
}

function readCheckpoint(key: string) {
  try {
    return sessionStorage.getItem(key);
  } catch (cause) {
    throw new Error('Allow browser storage to safely resume multipart uploads, then try again.', {
      cause,
    });
  }
}

function removeCheckpoint(key: string, raw: string) {
  // A different completion may have saved its own checkpoint in this tab.
  try {
    if (sessionStorage.getItem(key) !== raw) return false;
    sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function getMultipartUpload(slug: string, bucket: string, upload: string) {
  return unwrap(
    api.GET('/v1/apps/{slug}/buckets/{bucket}/multipart-uploads/{upload}', {
      params: { path: { slug, bucket, upload } },
    })
  );
}

export interface MultipartUploadControl {
  /** Stops scheduling transfers before completion. Requests already sent settle normally. */
  signal?: AbortSignal;
  onActivity?: (session: Session, phase: 'uploading' | 'completing') => void;
}

function checkSession(session: Session, identity: UploadIdentity, checkpoint: SessionCheckpoint) {
  if (
    session?.id !== checkpoint.uploadId ||
    session.key !== identity.key ||
    session.size_bytes !== identity.size ||
    session.content_type !== identity.contentType ||
    session.resume_fingerprint !== identity.fingerprint ||
    session.checksum_algorithm !== checkpoint.checksumAlgorithm ||
    session.part_size_bytes !== checkpoint.partSize ||
    (checkpoint.parts && session.part_count !== checkpoint.parts.length)
  ) {
    throw new Error(
      'Storage returned a different upload. Check the upload ID under Unfinished uploads.'
    );
  }
  checkWriteCondition(session, checkpoint.condition);
}

function pendingCompletion(cause?: unknown) {
  return new Error(
    'Storage is still confirming this upload. Choose the same file and key to check again.',
    { cause }
  );
}

function completedSession(
  session: Session,
  checkpoint: SessionCheckpoint,
  key: string,
  raw: string,
  cause?: unknown
) {
  if (conditionalFailureCodes.has(session.completion_error_code ?? '')) {
    removeCheckpoint(key, raw);
    throw writeConflict();
  }
  if (session.state !== 'completed' || !session.etag) throw pendingCompletion(cause);
  if (checkpoint.checksumAlgorithm) {
    const { parts } = checkpoint;
    if (!parts)
      throw new Error(
        'Storage completed this session. The saved part checksums are unavailable to verify the object.'
      );
    const digest = sha256.create();
    for (const part of parts)
      digest.update(Uint8Array.from(atob(part.checksum_sha256!), (byte) => byte.charCodeAt(0)));
    const value = btoa(String.fromCharCode(...digest.digest()));
    if (session.checksum_sha256 !== `${value}-${parts.length}`)
      throw new Error('The completed object checksum did not match the saved upload parts.');
  }
  removeCheckpoint(key, raw);
  return session;
}

async function sendCompletion(
  identity: UploadIdentity,
  checkpoint: CompletionCheckpoint,
  key: string,
  raw: string
) {
  let session: Session;
  let completionError: unknown;
  try {
    session = await unwrap(
      api.POST('/v1/apps/{slug}/buckets/{bucket}/multipart-uploads/{upload}/complete', {
        params: {
          path: { slug: identity.slug, bucket: identity.bucket, upload: checkpoint.uploadId },
        },
        body: { parts: checkpoint.parts },
      })
    );
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.isAuth || error.isForbidden) throw error;
      if (error.code === 'object_multipart_checksum_mismatch') {
        saveCheckpoint(key, { ...checkpoint, parts: undefined }, raw);
        throw error;
      }
      if (
        error.code.startsWith('object_storage_') &&
        conditionalFailureCodes.has(error.code.slice('object_storage_'.length))
      ) {
        removeCheckpoint(key, raw);
        throw writeConflict();
      }
    }
    completionError = error;
    try {
      session = await getMultipartUpload(identity.slug, identity.bucket, checkpoint.uploadId);
    } catch {
      throw pendingCompletion(error);
    }
  }
  checkSession(session, identity, checkpoint);
  return completedSession(session, checkpoint, key, raw, completionError);
}

/** Unavailable records require explicit confirmation before a replacement upload. */
export async function recoverMultipartCompletion(
  identity: UploadIdentity,
  key: string,
  confirmRestart?: () => Promise<boolean>,
  requireCondition = false,
  control: MultipartUploadControl = {}
): Promise<
  | Session
  | {
      raw: string | null;
      condition?: UploadWriteCondition;
      checksumAlgorithm?: 'SHA256';
      session?: Session;
    }
  | null
> {
  const raw = readCheckpoint(key);
  if (raw === null) return { raw };

  const checkpoint = decodeCheckpoint(raw);
  if (checkpoint && !('uploadId' in checkpoint)) {
    if (checkpoint.settings !== identity.settings) {
      throw new Error(
        'The unfinished upload used different settings. Choose those settings to resume.'
      );
    }
    if (requireCondition && !checkpoint.condition)
      throw new Error(
        'This upload began without overwrite protection. Cancel it under Unfinished uploads to start again.'
      );
    return {
      raw,
      condition: checkpoint.condition,
      checksumAlgorithm: checkpoint.checksumAlgorithm,
    };
  }
  if (checkpoint) {
    let session: Session | undefined;
    try {
      session = await getMultipartUpload(identity.slug, identity.bucket, checkpoint.uploadId);
    } catch (error) {
      if (!(error instanceof ApiError) || !error.isNotFound) throw error;
    }
    if (session) {
      if (session.state !== 'aborted' && checkpoint.settings !== identity.settings) {
        throw new Error(
          'The previous completion used different upload settings. Retry with those settings to check it.'
        );
      }
      if (
        session.state === 'aborted' &&
        !session.completion_error_code &&
        session.id === checkpoint.uploadId
      ) {
        if (!removeCheckpoint(key, raw)) throw pendingCompletion();
        return { raw: null };
      }
      checkSession(session, identity, checkpoint);
      if (session.state === 'completed' || session.completion_error_code)
        return completedSession(session, checkpoint, key, raw);
      if (session.state === 'active') {
        if (requireCondition && !checkpoint.condition)
          throw new Error(
            'This upload began without overwrite protection. Cancel it under Unfinished uploads to start again.'
          );
        if (control.signal?.aborted) return null;
        if (checkpoint.parts) {
          control.onActivity?.(session, 'completing');
          return sendCompletion(identity, { ...checkpoint, parts: checkpoint.parts }, key, raw);
        }
        return {
          raw,
          condition: checkpoint.condition,
          checksumAlgorithm: checkpoint.checksumAlgorithm,
          session,
        };
      }
      throw pendingCompletion();
    }
  }

  if (!confirmRestart)
    throw new Error(
      'The last upload status is unavailable. Check the object before starting a new upload.'
    );
  if (control.signal?.aborted || !(await confirmRestart()) || control.signal?.aborted) return null;
  // The confirmation was asynchronous. A newer record must be checked first.
  if (!removeCheckpoint(key, raw)) throw pendingCompletion();
  return { raw: null };
}

export function saveMultipartSession(
  identity: UploadIdentity,
  session: Session,
  key: string,
  previous: string,
  condition?: UploadWriteCondition,
  checksumAlgorithm?: 'SHA256'
) {
  const checkpoint: SessionCheckpoint = {
    settings: identity.settings,
    condition,
    checksumAlgorithm,
    uploadId: session.id,
    partSize: session.part_size_bytes,
  };
  checkSession(session, identity, checkpoint);
  return saveCheckpoint(key, checkpoint, previous);
}

export function saveMultipartRequest(
  identity: UploadIdentity,
  key: string,
  condition?: UploadWriteCondition,
  checksumAlgorithm?: 'SHA256'
) {
  return saveCheckpoint(key, { condition, checksumAlgorithm, settings: identity.settings }, null);
}

function saveCheckpoint(
  key: string,
  checkpoint: PendingUpload | SessionCheckpoint,
  previous: string | null
) {
  const raw = JSON.stringify(checkpoint);
  const existing = readCheckpoint(key);
  if (existing !== previous && existing !== raw) throw pendingCompletion();
  try {
    sessionStorage.setItem(key, raw);
  } catch (cause) {
    throw new Error(
      'Could not save upload progress in this tab. Free browser storage and try again.',
      { cause }
    );
  }
  return raw;
}

export async function completeMultipartWithCheckpoint(
  identity: UploadIdentity,
  session: Session,
  parts: Part[],
  key: string,
  previous: string | null,
  condition?: UploadWriteCondition
) {
  const checkpoint: CompletionCheckpoint = {
    uploadId: session.id,
    partSize: session.part_size_bytes,
    settings: identity.settings,
    condition,
    checksumAlgorithm: session.checksum_algorithm === 'SHA256' ? 'SHA256' : undefined,
    parts,
  };
  if (!validParts(parts, checkpoint.checksumAlgorithm))
    throw new Error('Storage returned invalid parts for this upload.');
  checkSession(session, identity, checkpoint);
  const raw = saveCheckpoint(key, checkpoint, previous);
  return sendCompletion(identity, checkpoint, key, raw);
}
