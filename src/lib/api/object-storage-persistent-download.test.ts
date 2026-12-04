import { createHash } from 'node:crypto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  discardSavedDownload,
  listSavedDownloads,
  savedDownloadId,
  savePersistentVerifiedDownload,
} from './object-storage-persistent-download';
import type {
  VerifiedDownloadSigner,
  VerifiedDownloadSource,
} from './object-storage-verified-download';

type FileContent = string | Uint8Array;
const notFound = () => new DOMException('Missing entry', 'NotFoundError');

// An OPFS writable stages writes until close. Reopening an aborted new file returns an empty file.
class StoredFile {
  readonly kind = 'file';
  contents = '';

  constructor(
    readonly name: string,
    private readonly onWrite: (name: string) => void
  ) {}

  async getFile() {
    return new File([this.contents], this.name);
  }

  createWritable = vi.fn(async () => {
    let staged = '';
    return {
      write: async (value: FileContent) => {
        this.onWrite(this.name);
        staged += typeof value === 'string' ? value : new TextDecoder().decode(value);
      },
      close: async () => {
        this.contents = staged;
      },
      abort: async () => {
        staged = '';
      },
    };
  });
}

class Directory {
  readonly kind = 'directory';
  readonly children = new Map<string, Directory | StoredFile>();

  constructor(private readonly onWrite: (name: string) => void) {}

  async getDirectoryHandle(name: string, { create = false } = {}) {
    const child = this.children.get(name);
    if (child instanceof Directory) return child;
    if (!create) throw notFound();
    const directory = new Directory(this.onWrite);
    this.children.set(name, directory);
    return directory;
  }

  async getFileHandle(name: string, { create = false } = {}) {
    const child = this.children.get(name);
    if (child instanceof StoredFile) return child;
    if (!create) throw notFound();
    const file = new StoredFile(name, this.onWrite);
    this.children.set(name, file);
    return file;
  }

  async removeEntry(name: string) {
    if (!this.children.delete(name)) throw notFound();
  }

  async *[Symbol.asyncIterator]() {
    yield* this.children;
  }
}

const scope = ['account-one', 'me@example.test', 'app', 'bucket'] as const;
const source = { key: 'exports/report.txt', bytes: 9, etag: '"original"' };
const version = { key: source.key, bytes: 9, versionId: 'version-one' };
const pieces = ['ab', 'cdef', 'ghi'];
const digests = pieces.map((piece) => createHash('sha256').update(piece).digest());
const manifest = {
  checksum_sha256: createHash('sha256').update(Buffer.concat(digests)).digest('base64') + '-3',
  parts: pieces.map((piece, index) => ({
    part_number: index + 1,
    size_bytes: piece.length,
    checksum_sha256: digests[index].toString('base64'),
  })),
};
const wrongComposite = { ...manifest, checksum_sha256: digests[0].toString('base64') + '-3' };

const sign = vi.fn<VerifiedDownloadSigner>();
const fetch = vi.fn<typeof globalThis.fetch>();
const storeWrite = vi.fn<(name: string) => void>();
const destinationWrite = vi.fn<(name: string) => void>();
let root: Directory;
let destination: StoredFile;
let locks: Set<string>;

function response(
  chunks: string[],
  {
    offset = 0,
    revision = source,
    checksum = manifest.checksum_sha256,
  }: {
    offset?: number;
    revision?: VerifiedDownloadSource;
    checksum?: string;
  } = {}
) {
  const headers = new Headers(
    revision.versionId !== undefined
      ? { 'X-Amz-Version-Id': revision.versionId }
      : { ETag: revision.etag }
  );
  if (offset) headers.set('Content-Range', `bytes ${offset}-8/9`);
  else {
    headers.set('X-Amz-Checksum-Type', 'COMPOSITE');
    headers.set('X-Amz-Checksum-Sha256', checksum);
  }
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk));
        controller.close();
      },
    }),
    { headers, status: offset ? 206 : 200 }
  );
}

async function issueSignature(request: Parameters<VerifiedDownloadSigner>[0], checksum = manifest) {
  const headers: Record<string, string> = { 'X-Amz-Checksum-Mode': 'ENABLED' };
  if (request.if_match) headers['If-Match'] = request.if_match;
  if (request.resume_range) {
    const { offset, size_bytes } = request.resume_range;
    headers.Range = `bytes=${offset}-${size_bytes - 1}`;
  }
  return {
    method: 'GET',
    url: `https://storage.example/signed-${sign.mock.calls.length}`,
    headers,
    expires_at: '2099-01-01T00:00:00Z',
    multipart_checksum: checksum,
  } as const;
}

async function interrupted(revision: VerifiedDownloadSource = source) {
  fetch.mockResolvedValueOnce(response(['abc'], { revision }));
  // Both same-tab retries are unavailable, as when the device goes offline.
  fetch
    .mockRejectedValueOnce(new TypeError('offline'))
    .mockRejectedValueOnce(new TypeError('offline'));
  await expect(savePersistentVerifiedDownload(scope, revision, sign, 'start')).rejects.toThrow();
}

async function stagedDirectory(revision: VerifiedDownloadSource = source) {
  const namespace = await root.getDirectoryHandle('gregale-verified-downloads-v1');
  const [bucket] = namespace.children.values();
  if (!(bucket instanceof Directory)) throw notFound();
  return bucket.getDirectoryHandle(savedDownloadId(revision));
}

beforeEach(() => {
  sign.mockReset().mockImplementation((request) => issueSignature(request));
  fetch.mockReset();
  storeWrite.mockReset();
  destinationWrite.mockReset();
  root = new Directory(storeWrite);
  destination = new StoredFile('destination', destinationWrite);
  locks = new Set();
  vi.stubGlobal('window', { showSaveFilePicker: async () => destination });
  vi.stubGlobal('navigator', {
    storage: { getDirectory: async () => root },
    locks: {
      async request(
        name: string,
        _options: LockOptions,
        work: (lock: object | null) => Promise<unknown>
      ) {
        if (locks.has(name)) return work(null);
        locks.add(name);
        try {
          return await work({});
        } finally {
          locks.delete(name);
        }
      },
    },
  });
  vi.stubGlobal('fetch', fetch);
});

afterEach(() => vi.unstubAllGlobals());

it('resumes after a reload from the last verified part and clears the checkpoint after saving', async () => {
  await interrupted();
  expect(destination.createWritable).not.toHaveBeenCalled();
  const staged = await stagedDirectory();
  expect((await staged.getFileHandle('part-1')).contents).toBe('ab');
  expect((await staged.getFileHandle('part-2')).contents).toBe('');
  expect((await staged.getFileHandle('manifest.json')).contents).not.toContain('https://');

  // A new page has only the checkpoint in origin-private storage and a newly picked destination.
  vi.stubGlobal('window', { showSaveFilePicker: async () => destination });
  const [saved] = await listSavedDownloads(scope);
  expect(saved.source).toEqual(source);
  expect(await listSavedDownloads(['other-account', scope[1], scope[2], scope[3]])).toEqual([]);
  expect(await listSavedDownloads([scope[0], 'other@example.test', scope[2], scope[3]])).toEqual(
    []
  );
  expect(await listSavedDownloads([scope[0], scope[1], scope[2], 'other-bucket'])).toEqual([]);
  fetch.mockResolvedValueOnce(response(['cdefg', 'hi'], { offset: 2 }));
  expect(await savePersistentVerifiedDownload(scope, saved.source, sign, 'resume')).toEqual({
    cleanupPending: false,
  });
  expect(sign).toHaveBeenLastCalledWith({
    key: source.key,
    if_match: source.etag,
    method: 'GET',
    expires_in: 300,
    checksum_mode: 'ENABLED',
    verify_multipart: true,
    resume_range: { offset: 2, size_bytes: 9 },
  });
  expect(fetch.mock.lastCall?.[0]).toBe('https://storage.example/signed-4');
  expect(new Headers(fetch.mock.lastCall?.[1]?.headers).get('Range')).toBe('bytes=2-8');
  expect(destination.contents).toBe('abcdefghi');
  expect(await listSavedDownloads(scope)).toEqual([]);
});

it('rehashes a same-length corrupted checkpoint and restarts at the last valid boundary', async () => {
  await interrupted(version);
  const partial = await (await stagedDirectory(version)).getFileHandle('part-1');
  partial.contents = 'XX';
  fetch.mockResolvedValueOnce(response(['abcd', 'efghi'], { revision: version }));
  await savePersistentVerifiedDownload(scope, version, sign, 'resume');
  expect(sign).toHaveBeenLastCalledWith({
    key: version.key,
    version_id: version.versionId,
    method: 'GET',
    expires_in: 300,
    checksum_mode: 'ENABLED',
    verify_multipart: true,
  });
  expect(destination.contents).toBe('abcdefghi');
});

it('fails closed when the object has been overwritten or returns a different part manifest', async () => {
  await interrupted();
  sign.mockResolvedValueOnce(
    await issueSignature(
      {
        key: source.key,
        method: 'GET',
        if_match: source.etag,
        resume_range: { offset: 2, size_bytes: 9 },
      },
      wrongComposite
    )
  );
  await expect(savePersistentVerifiedDownload(scope, source, sign, 'resume')).rejects.toThrow(
    /different multipart checksum/
  );
  expect(fetch).toHaveBeenCalledTimes(3);
  fetch.mockResolvedValueOnce(new Response(null, { status: 412 }));
  await expect(savePersistentVerifiedDownload(scope, source, sign, 'resume')).rejects.toThrow(
    /object changed/
  );
  expect(sign.mock.lastCall?.[0].if_match).toBe(source.etag);
  expect(destination.createWritable).not.toHaveBeenCalled();
  expect(await listSavedDownloads(scope)).toHaveLength(1);
});

it('keeps verified parts when quota is exhausted and discards them only for the selected revision', async () => {
  storeWrite.mockImplementation((name) => {
    if (name === 'part-2') throw new DOMException('Quota ran out', 'QuotaExceededError');
  });
  fetch.mockResolvedValueOnce(response(['abcdefghi']));
  await expect(savePersistentVerifiedDownload(scope, source, sign, 'start')).rejects.toThrow(
    /Free up space/
  );
  expect(destination.createWritable).not.toHaveBeenCalled();
  const staged = await stagedDirectory();
  expect((await staged.getFileHandle('part-1')).contents).toBe('ab');
  expect((await staged.getFileHandle('part-2')).contents).toBe('');
  await discardSavedDownload(scope, { ...source, etag: '"replacement"' });
  expect(await listSavedDownloads(scope)).toHaveLength(1);
  await discardSavedDownload(scope, source);
  expect(await listSavedDownloads(scope)).toEqual([]);
  await expect(stagedDirectory()).rejects.toThrow(/Missing entry/);
});

it('requires a fresh signature when all parts are saved and the destination failed', async () => {
  destination.contents = 'old contents';
  destinationWrite.mockImplementationOnce(() => {
    throw new Error('write failed');
  });
  fetch.mockResolvedValueOnce(response(['abcdefghi']));
  await expect(savePersistentVerifiedDownload(scope, source, sign, 'start')).rejects.toThrow(
    'write failed'
  );
  expect(destination.contents).toBe('old contents');
  expect(await listSavedDownloads(scope)).toHaveLength(1);
  sign.mockRejectedValueOnce(new Error('Access denied'));
  await expect(savePersistentVerifiedDownload(scope, source, sign, 'resume')).rejects.toThrow(
    'Access denied'
  );
  expect(destination.contents).toBe('old contents');
  await savePersistentVerifiedDownload(scope, source, sign, 'resume');
  expect(sign).toHaveBeenCalledTimes(3);
  expect(sign.mock.lastCall?.[0].resume_range).toBeUndefined();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(destination.contents).toBe('abcdefghi');
});

it('blocks final file creation when all part hashes match but the composite hash does not', async () => {
  sign.mockImplementation((request) => issueSignature(request, wrongComposite));
  fetch.mockResolvedValueOnce(
    response(['abcdefghi'], { checksum: wrongComposite.checksum_sha256 })
  );
  await expect(savePersistentVerifiedDownload(scope, source, sign, 'start')).rejects.toThrow(
    /composite SHA-256/
  );
  expect(destination.createWritable).not.toHaveBeenCalled();
});

it('serializes resume and discard across tabs targeting the same checkpoint', async () => {
  await interrupted();
  let allowSign: () => void = () => undefined;
  const signAllowed = new Promise<void>((resolve) => {
    allowSign = resolve;
  });
  sign.mockImplementationOnce(async (request) => {
    await signAllowed;
    return issueSignature(request);
  });
  fetch.mockResolvedValueOnce(response(['cdefghi'], { offset: 2 }));
  const resume = savePersistentVerifiedDownload(scope, source, sign, 'resume');
  await vi.waitFor(() => expect(sign).toHaveBeenCalledTimes(4));
  await expect(discardSavedDownload(scope, source)).rejects.toThrow(/in use in another tab/);
  allowSign();
  await resume;
  expect(destination.contents).toBe('abcdefghi');
});
