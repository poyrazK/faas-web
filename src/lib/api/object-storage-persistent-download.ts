import { sha256 } from '@noble/hashes/sha2.js';
import {
  downloadFilePicker,
  DownloadPartMismatch,
  isDownloadInterruption,
  maxDownloadRetries,
  multipartVerifier,
  openVerifiedDownload,
  readDownloadBytes,
  releaseDownloadReader,
  sameMultipartChecksum,
  signVerifiedDownload,
  verifiedDownloadRequest,
  type MultipartChecksum,
  type VerifiedDownloadSigner,
  type VerifiedDownloadSource,
} from './object-storage-verified-download';

export type SavedDownloadScope = readonly [
  accountId: string,
  email: string,
  app: string,
  bucket: string,
];
export type SavedDownload = { id: string; source: VerifiedDownloadSource };

type Checkpoint = { source: VerifiedDownloadSource; multipart: MultipartChecksum };
type IterableDirectory = FileSystemDirectoryHandle & AsyncIterable<[string, FileSystemHandle]>;
type MultipartVerifier = ReturnType<typeof multipartVerifier>;

const directoryName = 'gregale-verified-downloads-v1';
const manifestName = 'manifest.json';
const multipartChanged =
  'Storage returned a different multipart checksum. Refresh Files and try again.';

function digestId(values: readonly unknown[]) {
  return Array.from(sha256(new TextEncoder().encode(JSON.stringify(values))), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('');
}

export function savedDownloadId({ key, bytes, etag, versionId }: VerifiedDownloadSource) {
  return digestId([key, bytes, etag, versionId]);
}

export function supportsPersistentDownloads() {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.storage?.getDirectory === 'function' &&
    typeof navigator.locks?.request === 'function' &&
    Boolean(downloadFilePicker())
  );
}

function missingEntry(error: unknown) {
  return error instanceof DOMException && error.name === 'NotFoundError';
}

async function savedDownloadDirectory(scopeId: string, create: boolean) {
  try {
    const root = await navigator.storage.getDirectory();
    const downloads = await root.getDirectoryHandle(directoryName, { create });
    return await downloads.getDirectoryHandle(scopeId, { create });
  } catch (error) {
    if (!create && missingEntry(error)) return undefined;
    throw error;
  }
}

async function readSavedFile(directory: FileSystemDirectoryHandle, name: string) {
  try {
    return await (await directory.getFileHandle(name)).getFile();
  } catch (error) {
    if (missingEntry(error)) return undefined;
    throw error;
  }
}

function validSource(source: VerifiedDownloadSource | undefined): source is VerifiedDownloadSource {
  return Boolean(
    source &&
    typeof source.key === 'string' &&
    source.key.length > 0 &&
    Number.isSafeInteger(source.bytes) &&
    source.bytes > 0 &&
    ((typeof source.etag === 'string' &&
      source.etag.length > 0 &&
      source.versionId === undefined) ||
      (typeof source.versionId === 'string' &&
        source.versionId.length > 0 &&
        source.etag === undefined))
  );
}

async function readCheckpoint(directory: FileSystemDirectoryHandle, id: string) {
  const file = await readSavedFile(directory, manifestName);
  if (!file?.size) return undefined;
  const raw = await file.text();
  let checkpoint: Partial<Checkpoint> | null;
  try {
    checkpoint = JSON.parse(raw);
  } catch (error) {
    if (error instanceof SyntaxError) return undefined;
    throw error;
  }
  if (
    validSource(checkpoint?.source) &&
    checkpoint.multipart &&
    savedDownloadId(checkpoint.source) === id
  )
    return { source: checkpoint.source, multipart: checkpoint.multipart };
}

export async function listSavedDownloads(scope: SavedDownloadScope): Promise<SavedDownload[]> {
  const directory = await savedDownloadDirectory(digestId(scope), false);
  const downloads: SavedDownload[] = [];
  if (!directory) return downloads;
  for await (const [id, entry] of directory as IterableDirectory) {
    if (entry.kind !== 'directory') continue;
    const checkpoint = await readCheckpoint(entry as FileSystemDirectoryHandle, id);
    if (checkpoint) downloads.push({ id, source: checkpoint.source });
  }
  return downloads;
}

async function withSavedDownloadLock<T>(
  scopeId: string,
  id: string,
  work: () => Promise<T>
): Promise<T> {
  return await navigator.locks.request(
    `${directoryName}:${scopeId}:${id}`,
    { ifAvailable: true },
    (lock) => {
      if (!lock) throw new Error('This download is in use in another tab.');
      return work();
    }
  );
}

async function removeSavedDirectory(parent: FileSystemDirectoryHandle, id: string) {
  try {
    await parent.removeEntry(id, { recursive: true });
  } catch (error) {
    if (!missingEntry(error)) throw error;
  }
}

export function discardSavedDownload(scope: SavedDownloadScope, source: VerifiedDownloadSource) {
  const scopeId = digestId(scope);
  const id = savedDownloadId(source);
  return withSavedDownloadLock(scopeId, id, async () => {
    const parent = await savedDownloadDirectory(scopeId, false);
    if (parent) await removeSavedDirectory(parent, id);
  });
}

async function writeCheckpoint(directory: FileSystemDirectoryHandle, checkpoint: Checkpoint) {
  const handle = await directory.getFileHandle(manifestName, { create: true });
  const writer = await handle.createWritable();
  try {
    await writer.write(JSON.stringify(checkpoint));
    await writer.close();
  } catch (error) {
    await writer.abort().catch(() => undefined);
    throw error;
  }
}

async function readSavedPart(file: File, consume: (value: Uint8Array) => Promise<void>) {
  const reader = file.stream().getReader();
  try {
    await readDownloadBytes(reader, 0, file.size, consume);
  } finally {
    await releaseDownloadReader(reader);
  }
}

async function restoreVerifiedPrefix(
  directory: FileSystemDirectoryHandle,
  { parts }: MultipartChecksum,
  verifier: MultipartVerifier
) {
  const files: File[] = [];
  for (const part of parts) {
    const file = await readSavedFile(directory, `part-${part.part_number}`);
    if (!file || file.size !== part.size_bytes) break;
    try {
      await readSavedPart(file, async (value) => verifier.update(value));
    } catch (error) {
      if (!(error instanceof DownloadPartMismatch)) throw error;
      verifier.discardUnverifiedPart();
      break;
    }
    files.push(file);
  }
  return files;
}

async function stageRemainingParts(
  directory: FileSystemDirectoryHandle,
  reader: ReadableStreamDefaultReader<Uint8Array> | undefined,
  size: number,
  { parts }: MultipartChecksum,
  verifier: MultipartVerifier,
  files: File[]
) {
  let pending:
    | {
        handle: FileSystemFileHandle;
        writer: FileSystemWritableFileStream;
        bytes: number;
      }
    | undefined;
  try {
    await readDownloadBytes(reader, verifier.verifiedBytes, size, async (value) => {
      for (let offset = 0; offset < value.byteLength;) {
        const part = parts[files.length];
        if (!pending) {
          const handle = await directory.getFileHandle(`part-${part.part_number}`, {
            create: true,
          });
          pending = { handle, writer: await handle.createWritable(), bytes: 0 };
        }
        const end = Math.min(value.byteLength, offset + part.size_bytes - pending.bytes);
        const chunk = new Uint8Array(value.subarray(offset, end));
        verifier.update(chunk);
        await pending.writer.write(chunk);
        pending.bytes += chunk.byteLength;
        offset = end;
        if (pending.bytes === part.size_bytes) {
          // Closing commits a part to browser storage only after its hash matches.
          await pending.writer.close();
          files.push(await pending.handle.getFile());
          pending = undefined;
        }
      }
    });
  } finally {
    await pending?.writer.abort().catch(() => undefined);
    await releaseDownloadReader(reader);
  }
}

async function exportVerifiedParts(destination: FileSystemFileHandle, files: File[]) {
  const writer = await destination.createWritable();
  try {
    for (const file of files)
      await readSavedPart(file, (value) => writer.write(new Uint8Array(value)));
    await writer.close();
  } catch (error) {
    await writer.abort().catch(() => undefined);
    throw error;
  }
}

/** Call directly from the user's click so the picker can open before any storage or signing await. */
export async function savePersistentVerifiedDownload(
  scope: SavedDownloadScope,
  source: VerifiedDownloadSource,
  sign: VerifiedDownloadSigner,
  action: 'start' | 'resume'
) {
  const picker = downloadFilePicker();
  if (!picker || !supportsPersistentDownloads())
    throw new Error('This browser cannot keep verified download progress.');
  if (!validSource(source)) throw new Error('Keeping progress requires a multipart file.');
  const destination = await picker(source.key);
  if (!destination) return false;

  const scopeId = digestId(scope);
  const id = savedDownloadId(source);
  try {
    return await withSavedDownloadLock(scopeId, id, async () => {
      const parent = await savedDownloadDirectory(scopeId, true);
      if (!parent) throw new Error('Browser storage is unavailable.');
      let directory: FileSystemDirectoryHandle | undefined;
      try {
        directory = await parent.getDirectoryHandle(id);
      } catch (error) {
        if (!missingEntry(error)) throw error;
      }
      const checkpoint = directory && (await readCheckpoint(directory, id));
      if (action === 'start' && checkpoint)
        throw new Error('This file already has progress on this device. Resume it from Files.');
      if (action === 'resume' && !checkpoint)
        throw new Error(
          'Saved progress is no longer available. Start the verified download again.'
        );

      const request = verifiedDownloadRequest(source, true);
      let multipart: MultipartChecksum;
      let verifier: MultipartVerifier;
      let files: File[];
      let initial: Awaited<ReturnType<typeof signVerifiedDownload>> | undefined;
      if (checkpoint && directory) {
        multipart = checkpoint.multipart;
        verifier = multipartVerifier(multipart, source.bytes);
        files = await restoreVerifiedPrefix(directory, multipart, verifier);
      } else {
        initial = await signVerifiedDownload(sign, request);
        if (!initial.multipart_checksum)
          throw new Error(
            'Keeping progress requires a multipart SHA-256 checksum. Use Verify download for this file.'
          );
        multipart = initial.multipart_checksum;
        verifier = multipartVerifier(multipart, source.bytes);
        directory = await parent.getDirectoryHandle(id, { create: true });
        await writeCheckpoint(directory, { source, multipart });
        files = [];
      }

      for (let retries = 0; ; retries++) {
        const offset = verifier.verifiedBytes;
        const range =
          offset > 0 && offset < source.bytes ? { offset, size_bytes: source.bytes } : undefined;
        const signed =
          initial ??
          (await signVerifiedDownload(sign, range ? { ...request, resume_range: range } : request));
        initial = undefined;
        if (!sameMultipartChecksum(multipart, signed.multipart_checksum))
          throw new Error(multipartChanged);
        // Even when all parts were saved, require a fresh authorized manifest before export.
        if (offset === source.bytes) break;
        try {
          const { reader } = await openVerifiedDownload(signed, source, multipart, range);
          await stageRemainingParts(directory, reader, source.bytes, multipart, verifier, files);
          break;
        } catch (error) {
          if (
            retries >= maxDownloadRetries ||
            verifier.verifiedBytes >= source.bytes ||
            !isDownloadInterruption(error)
          )
            throw error;
          verifier.discardUnverifiedPart();
        }
      }

      verifier.verify();
      await exportVerifiedParts(destination, files);
      const cleanupPending = await removeSavedDirectory(parent, id).then(
        () => false,
        () => true
      );
      return { cleanupPending };
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'QuotaExceededError')
      throw new Error('There is not enough space for this download. Free up space and try again.', {
        cause: error,
      });
    throw error;
  }
}
