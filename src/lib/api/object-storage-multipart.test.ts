import { createHash } from 'node:crypto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { uploadMultipartObject } from './object-storage';
import { transferMultipartParts, type MultipartProgress } from './object-storage-multipart-parts';

const calls = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock('./client', async (original) => ({
  ...(await original<typeof import('./client')>()),
  api: { GET: calls.get, POST: calls.post },
}));

const ok = (data: unknown) =>
  Promise.resolve({ data, response: new Response(null, { status: 200 }) });
const session = {
  id: 'f1e2d3c4-b5a6-4978-8a7b-6c5d4e3f2a04',
  key: 'video.mp4',
  size_bytes: 10,
  part_size_bytes: 4,
  part_count: 3,
  content_type: 'video/mp4',
  state: 'active',
  expires_at: '2026-11-04T00:00:00Z',
  created_at: '2026-11-03T00:00:00Z',
};
const fetchMock = vi.fn();
const stored = new Map<string, string>();
const browserStorage = {
  getItem: vi.fn((key: string) => stored.get(key) ?? null),
  setItem: vi.fn((key: string, value: string) => {
    stored.set(key, value);
  }),
  removeItem: vi.fn((key: string) => {
    stored.delete(key);
  }),
};
type UploadRequest = { body: { resume_fingerprint: string }; params: { path: { part?: number } } };

beforeEach(() => {
  vi.clearAllMocks();
  stored.clear();
  vi.stubGlobal('sessionStorage', browserStorage);
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockResolvedValue(new Response(null, { status: 200, headers: { ETag: '"x"' } }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('skips parts storage already confirmed, then completes with the confirmed ETags in order', async () => {
  const confirmed = [{ part_number: 2, etag: '"b"', size_bytes: 4, last_modified: '' }];
  const all = [
    { part_number: 3, etag: '"c"', size_bytes: 2, last_modified: '' },
    { part_number: 1, etag: '"a"', size_bytes: 4, last_modified: '' },
    ...confirmed,
  ];
  calls.get.mockReturnValueOnce(ok({ items: confirmed })).mockReturnValueOnce(ok({ items: all }));
  let fingerprint: string;
  calls.post.mockImplementation((path: string, init: UploadRequest) => {
    if (path.endsWith('/multipart-uploads')) {
      fingerprint = init.body.resume_fingerprint;
      return ok({ ...session, resume_fingerprint: fingerprint });
    }
    if (path.endsWith('/signed-url'))
      return ok({
        url: `https://s3.gregale.dev/part-${init.params.path.part}`,
        method: 'PUT',
        headers: {},
        expires_at: '',
      });
    return ok({
      ...session,
      state: 'completed',
      etag: '"object"',
      resume_fingerprint: fingerprint,
    });
  });
  const progress = vi.fn();
  const file = new Blob(['0123456789'], { type: 'video/mp4' });
  await uploadMultipartObject('demo', 'bucket-one', file, 'video.mp4', { onProgress: progress });

  expect(calls.post).toHaveBeenCalledWith(
    '/v1/apps/{slug}/buckets/{bucket}/multipart-uploads',
    expect.objectContaining({
      body: {
        key: 'video.mp4',
        size_bytes: 10,
        content_type: 'video/mp4',
        resume_fingerprint: expect.stringMatching(/^[0-9a-f]{64}$/),
      },
    })
  );
  // Part 2 was confirmed already: only parts 1 and 3 go to the storage host.
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    'https://s3.gregale.dev/part-1',
    'https://s3.gregale.dev/part-3',
  ]);
  expect((fetchMock.mock.calls[1][1] as RequestInit).body).toEqual(file.slice(8, 12));
  expect(progress).toHaveBeenLastCalledWith({ confirmedBytes: 10, totalBytes: 10 });
  expect(calls.post).toHaveBeenLastCalledWith(
    '/v1/apps/{slug}/buckets/{bucket}/multipart-uploads/{upload}/complete',
    expect.objectContaining({
      body: {
        parts: [
          { part_number: 1, etag: '"a"' },
          { part_number: 2, etag: '"b"' },
          { part_number: 3, etag: '"c"' },
        ],
      },
    })
  );
});

it('does not complete when storage has not confirmed every part', async () => {
  calls.get.mockReturnValue(ok({ items: [] }));
  calls.post.mockImplementation((path: string, init: UploadRequest) =>
    path.endsWith('/multipart-uploads')
      ? ok({ ...session, resume_fingerprint: init.body.resume_fingerprint })
      : ok({ url: 'https://s3.gregale.dev/p', method: 'PUT', headers: {}, expires_at: '' })
  );
  await expect(
    uploadMultipartObject('demo', 'bucket-one', new Blob(['0123456789']), 'video.mp4')
  ).rejects.toThrow(/confirmed 0 of 3 parts/);
  expect(calls.post).not.toHaveBeenCalledWith(
    '/v1/apps/{slug}/buckets/{bucket}/multipart-uploads/{upload}/complete',
    expect.anything()
  );
});

it('rejects a different file with matching size and type, then resumes the original bytes', async () => {
  const fileA = new Blob(['0123456789'], { type: 'video/mp4' });
  const fileB = new Blob(['abcdefghij'], { type: 'video/mp4' });
  const confirmed = new Map<number, { bytes: Buffer; etag: string }>();
  const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
  let storedFingerprint: string | undefined;
  let assembledDigest: string | undefined;
  let interrupted = false;
  calls.get.mockImplementation(() =>
    ok({
      items: Array.from(confirmed, ([number, { bytes, etag }]) => ({
        part_number: number,
        size_bytes: bytes.length,
        etag,
      })),
    })
  );
  calls.post.mockImplementation((path: string, init: UploadRequest) => {
    if (path.endsWith('/multipart-uploads')) {
      const fingerprint = init.body.resume_fingerprint;
      storedFingerprint ??= fingerprint;
      if (storedFingerprint !== fingerprint) {
        return Promise.resolve({
          response: new Response(null, { status: 409 }),
          error: {
            status: 409,
            code: 'object_multipart_resume_mismatch',
            title: 'Conflict',
            detail: 'Choose the original file for this upload.',
          },
        });
      }
      return ok({ ...session, resume_fingerprint: fingerprint });
    }
    if (path.endsWith('/signed-url'))
      return ok({
        url: `https://s3.gregale.dev/part-${init.params.path.part}`,
        method: 'PUT',
        headers: {},
      });

    const data = Buffer.concat(
      [1, 2, 3].map((part) => {
        const saved = confirmed.get(part);
        if (!saved) throw new Error(`Part ${part} is missing`);
        return saved.bytes;
      })
    );
    assembledDigest = sha256(data);
    return ok({
      ...session,
      state: 'completed',
      etag: '"object"',
      resume_fingerprint: storedFingerprint,
    });
  });
  fetchMock.mockImplementation(async (url: string, input: RequestInit) => {
    const part = Number(url.split('-').at(-1));
    if (part === 2 && !interrupted) {
      interrupted = true;
      return new Response(null, { status: 403 });
    }
    const bytes = Buffer.from(await (input.body as Blob).arrayBuffer());
    const etag = '"' + sha256(bytes) + '"';
    confirmed.set(part, { bytes, etag });
    return new Response(null, { status: 200, headers: { ETag: etag } });
  });

  await expect(uploadMultipartObject('demo', 'bucket-one', fileA, session.key)).rejects.toThrow();
  expect([...confirmed.keys()]).toEqual([1]);
  const requestedParts = fetchMock.mock.calls.length;
  const readParts = calls.get.mock.calls.length;
  await expect(
    uploadMultipartObject('demo', 'bucket-one', fileB, session.key)
  ).rejects.toMatchObject({
    status: 409,
    code: 'object_multipart_resume_mismatch',
  });
  expect(fetchMock.mock.calls.length).toBe(requestedParts);
  expect(calls.get.mock.calls.length).toBe(readParts);

  await expect(
    uploadMultipartObject('demo', 'bucket-one', fileA, session.key)
  ).resolves.toMatchObject({
    state: 'completed',
  });
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    'https://s3.gregale.dev/part-1',
    'https://s3.gregale.dev/part-2',
    'https://s3.gregale.dev/part-2',
    'https://s3.gregale.dev/part-3',
  ]);
  expect(assembledDigest).toBe(sha256(Buffer.from(await fileA.arrayBuffer())));
});

it('requires the API to echo the bound fingerprint before listing or reusing parts', async () => {
  calls.post.mockReturnValue(ok(session));
  await expect(
    uploadMultipartObject('demo', 'bucket-one', new Blob(['0123456789']), 'video.mp4')
  ).rejects.toThrow(/Storage could not confirm the file/);
  expect(calls.get).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
});

const multipartPath = '/v1/apps/{slug}/buckets/{bucket}/multipart-uploads';
const completionPath = multipartPath + '/{upload}/complete';
const statusPath = multipartPath + '/{upload}';
const confirmedFixture = [
  { part_number: 1, etag: '"a"', size_bytes: 4 },
  { part_number: 2, etag: '"b"', size_bytes: 4 },
  { part_number: 3, etag: '"c"', size_bytes: 2 },
];
const savedParts = confirmedFixture.map(({ part_number, etag }) => ({ part_number, etag }));
const makeFile = () => new Blob(['0123456789'], { type: 'video/mp4' });
const partChecksums = ['0123', '4567', '89'].map((bytes) =>
  createHash('sha256').update(bytes).digest('base64')
);
const combinedChecksum = `${createHash('sha256')
  .update(Buffer.concat(partChecksums.map((value) => Buffer.from(value, 'base64'))))
  .digest('base64')}-${partChecksums.length}`;

function simulateLostCompletion(committed: boolean, loseStatus = committed) {
  let fingerprint: string;
  let starts = 0;
  let statusReads = 0;
  let completions = 0;
  let accepted = false;
  const completed = () => ({
    ...session,
    resume_fingerprint: fingerprint,
    state: 'completed',
    etag: '"saved-etag"',
    version_id: 'saved-version',
  });

  calls.get.mockImplementation(async (path: string) => {
    if (path !== statusPath) return ok({ items: confirmedFixture });
    statusReads++;
    if (statusReads === 1 && loseStatus) throw new TypeError('Lost the network connection');
    return ok(accepted ? completed() : { ...session, resume_fingerprint: fingerprint });
  });
  calls.post.mockImplementation(async (path: string, init: UploadRequest) => {
    if (path === multipartPath) {
      starts++;
      fingerprint = init.body.resume_fingerprint;
      return ok({ ...session, resume_fingerprint: fingerprint });
    }
    expect(path).toBe(completionPath);
    expect(init.body).toEqual({ parts: savedParts });
    expect(stored.size).toBe(1);
    expect(JSON.parse([...stored.values()][0])).toMatchObject({
      uploadId: session.id,
      parts: savedParts,
    });
    expect([...stored.keys()][0]).not.toContain(session.key);

    completions++;
    if (completions === 1) {
      accepted = committed;
      throw new TypeError('Lost the completion response');
    }
    accepted = true;
    return ok(completed());
  });
  return {
    counts: () => ({ starts, statusReads, completions }),
  };
}

it('uses the saved receipt after a lost commit and reload without issuing a new session or uploading parts', async () => {
  const backend = simulateLostCompletion(true);
  await expect(
    uploadMultipartObject('demo', 'bucket-one', makeFile(), session.key)
  ).rejects.toThrow(/still confirming/);
  expect(stored.size).toBe(1);

  vi.resetModules();
  const { uploadMultipartObject: retry } = await import('./object-storage');
  await expect(retry('demo', 'bucket-one', makeFile(), session.key)).resolves.toMatchObject({
    id: session.id,
    state: 'completed',
    etag: '"saved-etag"',
    version_id: 'saved-version',
  });
  expect(calls.get).toHaveBeenLastCalledWith(statusPath, {
    params: { path: { slug: 'demo', bucket: 'bucket-one', upload: session.id } },
  });
  expect(backend.counts()).toEqual({ starts: 1, statusReads: 2, completions: 1 });
  expect(fetchMock).not.toHaveBeenCalled();
  expect(stored.size).toBe(0);
});

it('recovers a committed upload immediately when the status is reachable', async () => {
  const backend = simulateLostCompletion(true, false);
  await expect(
    uploadMultipartObject('demo', 'bucket-one', makeFile(), session.key)
  ).resolves.toMatchObject({ id: session.id, etag: '"saved-etag"' });
  expect(backend.counts()).toEqual({ starts: 1, statusReads: 1, completions: 1 });
  expect(stored.size).toBe(0);
});

it('replays the saved part list when completion never reached the server', async () => {
  const backend = simulateLostCompletion(false);
  await expect(
    uploadMultipartObject('demo', 'bucket-one', makeFile(), session.key)
  ).rejects.toThrow(/still confirming/);
  expect(stored.size).toBe(1);

  await expect(
    uploadMultipartObject('demo', 'bucket-one', makeFile(), session.key)
  ).resolves.toMatchObject({ id: session.id, etag: '"saved-etag"' });
  expect(backend.counts()).toEqual({ starts: 1, statusReads: 2, completions: 2 });
  expect(fetchMock).not.toHaveBeenCalled();
  expect(stored.size).toBe(0);
});

it('keeps the checkpoint and skips upload when the user declines to replace an unavailable receipt', async () => {
  const backend = simulateLostCompletion(true);
  await expect(
    uploadMultipartObject('demo', 'bucket-one', makeFile(), session.key)
  ).rejects.toThrow();
  const saved = [...stored.values()];
  calls.get.mockImplementation((path: string) => {
    expect(path).toBe(statusPath);
    return Promise.resolve({ response: new Response(null, { status: 404 }) });
  });
  const confirmRestart = vi.fn().mockResolvedValue(false);
  await expect(
    uploadMultipartObject('demo', 'bucket-one', makeFile(), session.key, { confirmRestart })
  ).resolves.toBeNull();
  expect(confirmRestart).toHaveBeenCalledOnce();
  expect(backend.counts()).toEqual({ starts: 1, statusReads: 1, completions: 1 });
  expect([...stored.values()]).toEqual(saved);
  expect(fetchMock).not.toHaveBeenCalled();
});

it('does not send completion when the browser cannot save recovery state', async () => {
  const backend = simulateLostCompletion(false);
  browserStorage.setItem.mockImplementationOnce(() => {
    throw new Error('Storage quota exceeded');
  });
  await expect(
    uploadMultipartObject('demo', 'bucket-one', makeFile(), session.key)
  ).rejects.toThrow(/Could not save upload progress/);
  expect(backend.counts()).toEqual({ starts: 1, statusReads: 0, completions: 0 });
});

it('keeps a prior completion when the same file is retried with different protection settings', async () => {
  const backend = simulateLostCompletion(true);
  const protection = { legal_hold: { status: 'ON' as const } };
  await expect(
    uploadMultipartObject('demo', 'bucket-one', makeFile(), session.key, { protection })
  ).rejects.toThrow(/still confirming/);

  await expect(
    uploadMultipartObject('demo', 'bucket-one', makeFile(), session.key)
  ).rejects.toThrow(/different upload settings/);
  expect(backend.counts()).toEqual({ starts: 1, statusReads: 2, completions: 1 });
  expect(stored.size).toBe(1);

  await expect(
    uploadMultipartObject('demo', 'bucket-one', makeFile(), session.key, { protection })
  ).resolves.toMatchObject({ etag: '"saved-etag"' });
  expect(backend.counts()).toEqual({ starts: 1, statusReads: 3, completions: 1 });
  expect(stored.size).toBe(0);
});

it('resumes the same guarded session after an interrupted part and preserves a newer writer on a lost rejection', async () => {
  const originalCondition = { if_match: '"observed"' };
  let fingerprint: string;
  let listingFails = true;
  let completionAttempted = false;
  let destination = originalCondition.if_match;
  const authorizeWrite = vi.fn().mockImplementation(async () => ({ if_match: destination }));
  const sameSession = () => ({ ...session, ...originalCondition, resume_fingerprint: fingerprint });
  calls.get.mockImplementation(async (path: string) => {
    if (path === statusPath) {
      return ok(
        completionAttempted
          ? { ...sameSession(), state: 'aborting', completion_error_code: 'precondition_failed' }
          : sameSession()
      );
    }
    if (listingFails) throw new TypeError('Interrupted while checking parts');
    return ok({ items: confirmedFixture });
  });
  calls.post.mockImplementation(async (path: string, init: UploadRequest) => {
    if (path === multipartPath) {
      expect(init.body).toMatchObject(originalCondition);
      fingerprint = init.body.resume_fingerprint;
      return ok(sameSession());
    }
    expect(path).toBe(completionPath);
    expect(init.body).toEqual({ parts: savedParts });
    expect(JSON.parse([...stored.values()][0])).toMatchObject({
      uploadId: session.id,
      condition: originalCondition,
      parts: savedParts,
    });
    if (destination === originalCondition.if_match) destination = '"multipart-result"';
    completionAttempted = true;
    throw new TypeError('Lost the conditional rejection response');
  });

  const upload = () =>
    uploadMultipartObject('demo', 'bucket-one', makeFile(), session.key, { authorizeWrite });
  await expect(upload()).rejects.toThrow(/Interrupted|could not reach/i);
  listingFails = false;
  destination = '"newer writer"';
  await expect(upload()).rejects.toThrow(/object changed during the upload/);

  expect(authorizeWrite).toHaveBeenCalledOnce();
  expect(calls.post.mock.calls.filter(([path]) => path === multipartPath)).toHaveLength(1);
  expect(destination).toBe('"newer writer"');
  expect(stored.size).toBe(0);
});

it.each([false, true])(
  'drains both in-flight parts and resumes after reload with checksums enabled=%s',
  async (verified) => {
    const parts = new Map<number, (typeof confirmedFixture)[number]>();
    const inFlight = new Map<number, () => void>();
    const originalCondition = { if_match: '"original"' };
    const authorizeWrite = vi.fn().mockResolvedValue(originalCondition);
    let fingerprint: string;
    const expected = partChecksums;
    const confirmed = confirmedFixture.map((part, i) => ({
      ...part,
      ...(verified ? { checksum_sha256: expected[i] } : {}),
    }));
    const manifest = confirmed.map(({ size_bytes: _, ...part }) => part);
    const selection = verified ? { checksum_algorithm: 'SHA256' } : {};
    const active = () => ({
      ...session,
      ...originalCondition,
      ...selection,
      resume_fingerprint: fingerprint,
    });
    calls.get.mockImplementation((path: string) =>
      ok(path === statusPath ? active() : { items: [...parts.values()] })
    );
    calls.post.mockImplementation(
      (
        path: string,
        request: UploadRequest & { body: { checksum_algorithm?: string; checksum_sha256?: string } }
      ) => {
        if (path === multipartPath) {
          fingerprint = request.body.resume_fingerprint;
          expect(request.body).toMatchObject(originalCondition);
          expect(request.body.checksum_algorithm).toBe(verified ? 'SHA256' : undefined);
          return ok(active());
        }
        if (path === completionPath) {
          expect(request.body).toEqual({ parts: manifest });
          expect(JSON.parse([...stored.values()][0])).toMatchObject({
            condition: originalCondition,
          });
          return ok({
            ...active(),
            state: 'completed',
            etag: '"completed"',
            ...(verified ? { checksum_sha256: combinedChecksum } : {}),
          });
        }
        const part = request.params.path.part!;
        const checksum = request.body.checksum_sha256;
        expect(checksum).toBe(verified ? expected[part - 1] : undefined);
        return ok({
          url: `https://s3.gregale.dev/part-${part}`,
          method: 'PUT',
          headers: checksum ? { 'x-amz-checksum-sha256': checksum } : {},
          expires_at: new Date(Date.now() + 300_000).toISOString(),
        });
      }
    );
    fetchMock.mockImplementation(async (url: string, request: RequestInit) => {
      const part = Number(url.split('-').at(-1));
      if (part < 3) await new Promise<void>((resolve) => inFlight.set(part, resolve));
      expect(new Headers(request.headers).get('x-amz-checksum-sha256')).toBe(
        verified ? expected[part - 1] : null
      );
      parts.set(part, confirmed[part - 1]);
      return new Response(null, { status: 200 });
    });

    const controller = new AbortController();
    const paused = vi.fn();
    const upload = uploadMultipartObject('demo', 'bucket-one', makeFile(), session.key, {
      signal: controller.signal,
      authorizeWrite,
      verifyChecksums: verified,
    }).then(paused);
    await vi.waitFor(() => expect([...inFlight.keys()]).toEqual([1, 2]));
    controller.abort();
    inFlight.get(1)?.();
    await vi.waitFor(() => expect([...parts.keys()]).toEqual([1]));
    expect(paused).not.toHaveBeenCalled();
    inFlight.get(2)?.();
    await upload;
    expect(paused).toHaveBeenCalledWith(null);
    expect(calls.post.mock.calls.map(([path]) => path)).not.toContain(completionPath);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(stored.size).toBe(1);

    vi.resetModules();
    const { uploadMultipartObject: resume } = await import('./object-storage');
    const newAuthorization = vi.fn().mockResolvedValue({ if_match: '"newer"' });
    await expect(
      resume('demo', 'bucket-one', makeFile(), session.key, {
        authorizeWrite: newAuthorization,
        verifyChecksums: !verified,
      })
    ).resolves.toMatchObject({ id: session.id, state: 'completed' });
    expect(newAuthorization).not.toHaveBeenCalled();
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'https://s3.gregale.dev/part-1',
      'https://s3.gregale.dev/part-2',
      'https://s3.gregale.dev/part-3',
    ]);
    expect(calls.post.mock.calls.filter(([path]) => path === multipartPath)).toHaveLength(1);
    expect(stored.size).toBe(0);
  }
);

it.each([undefined, createHash('sha256').update('bad!').digest('base64')])(
  'refuses to resume a same-size stored part with an absent or different checksum (%s)',
  async (checksum_sha256) => {
    calls.get.mockResolvedValue(ok({ items: [{ ...confirmedFixture[0], checksum_sha256 }] }));
    await expect(
      transferMultipartParts(
        'demo',
        'bucket-one',
        {
          ...session,
          state: 'active',
          checksum_algorithm: 'SHA256',
        },
        makeFile()
      )
    ).rejects.toThrow('Storage could not verify part 1');
    expect(calls.post).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  }
);

it('checks the completed checksum against the saved manifest after a lost response', async () => {
  let fingerprint: string;
  let checksum = combinedChecksum;
  const receipt = () => ({
    ...session,
    state: 'completed',
    etag: '"provider-result"',
    resume_fingerprint: fingerprint,
    checksum_algorithm: 'SHA256',
    checksum_sha256: checksum,
  });
  calls.get.mockImplementation((path: string) =>
    ok(
      path === statusPath
        ? receipt()
        : {
            items: confirmedFixture.map((part, i) => ({
              ...part,
              checksum_sha256: partChecksums[i],
            })),
          }
    )
  );
  calls.post.mockImplementation((path: string, request: UploadRequest) => {
    if (path === multipartPath) {
      fingerprint = request.body.resume_fingerprint;
      return ok({ ...session, resume_fingerprint: fingerprint, checksum_algorithm: 'SHA256' });
    }
    expect(path).toBe(completionPath);
    checksum = partChecksums[0] + '-3';
    throw new TypeError('The completion response was lost');
  });

  await expect(
    uploadMultipartObject('demo', 'bucket-one', makeFile(), session.key, {
      verifyChecksums: true,
    })
  ).rejects.toThrow('The completed object checksum did not match');
  expect(stored.size).toBe(1);
  checksum = combinedChecksum;
  await expect(
    uploadMultipartObject('demo', 'bucket-one', makeFile(), session.key)
  ).resolves.toMatchObject({
    state: 'completed',
    checksum_sha256: combinedChecksum,
  });
  expect(calls.post).toHaveBeenCalledTimes(2);
  expect(fetchMock).not.toHaveBeenCalled();
  expect(stored.size).toBe(0);
});

function partUploadHarness(verified = false) {
  const confirmed = confirmedFixture.map((part, i) => ({
    ...part,
    ...(verified
      ? { checksum_sha256: createHash('sha256').update(['0123', '4567', '89'][i]).digest('base64') }
      : {}),
  }));
  const remote = new Map<number, (typeof confirmed)[number]>();
  const write = (part: number) => {
    remote.set(part, confirmed[part - 1]);
    return new Response(null, { status: 200, headers: { ETag: confirmed[part - 1].etag } });
  };
  calls.get.mockImplementation(
    (
      _path: string,
      { params: { query } }: { params: { query: { part_number_marker: number; limit: number } } }
    ) =>
      ok({
        items: [...remote.values()]
          .filter((part) => part.part_number > query.part_number_marker)
          .sort((a, b) => a.part_number - b.part_number)
          .slice(0, query.limit),
      })
  );
  calls.post.mockImplementation(
    (_path: string, { params, body }: UploadRequest & { body: { checksum_sha256?: string } }) =>
      ok({
        url: `https://s3.gregale.dev/part-${params.path.part}`,
        method: 'PUT',
        headers: body.checksum_sha256 ? { 'x-amz-checksum-sha256': body.checksum_sha256 } : {},
        expires_at: new Date(Date.now() + 300_000).toISOString(),
      })
  );
  return {
    write,
    manifest: confirmed.map(({ size_bytes: _, ...part }) => part),
    upload: (onProgress?: (state: MultipartProgress) => void) =>
      transferMultipartParts(
        'demo',
        'bucket-one',
        { ...session, state: 'active', ...(verified ? { checksum_algorithm: 'SHA256' } : {}) },
        makeFile(),
        {
          onProgress,
        }
      ),
  };
}

it('holds at most two parts in flight and counts confirmed bytes as parts finish out of order', async () => {
  const { write, upload } = partUploadHarness();
  const inFlight = new Map<number, () => void>();
  const progress = vi.fn();
  fetchMock.mockImplementation(async (url: string) => {
    const part = Number(url.split('-').at(-1));
    return new Promise<Response>((resolve) => {
      inFlight.set(part, () => {
        inFlight.delete(part);
        resolve(write(part));
      });
    });
  });

  const result = upload(progress);
  await vi.waitFor(() => expect([...inFlight.keys()]).toEqual([1, 2]));
  expect(fetchMock).toHaveBeenCalledTimes(2);
  inFlight.get(2)!();
  await vi.waitFor(() => expect([...inFlight.keys()]).toEqual([1, 3]));
  inFlight.get(3)!();
  await vi.waitFor(() =>
    expect(progress).toHaveBeenLastCalledWith({ confirmedBytes: 6, totalBytes: 10 })
  );
  inFlight.get(1)!();

  await expect(result).resolves.toEqual(savedParts);
  expect(progress.mock.calls.map(([state]) => state.confirmedBytes)).toEqual([0, 4, 6, 10]);
});

it.each([false, true])(
  'checks a committed part after losing the response with checksums enabled=%s',
  async (verified) => {
    vi.useFakeTimers();
    const { write, upload, manifest } = partUploadHarness(verified);
    fetchMock.mockImplementation(async (url: string) => {
      const part = Number(url.split('-').at(-1));
      const response = write(part);
      if (part === 1) throw new TypeError('The part response was lost');
      return response;
    });

    const result = upload();
    await vi.runAllTimersAsync();
    await expect(result).resolves.toEqual(manifest);
    expect(calls.get).toHaveBeenCalledWith(
      expect.stringMatching(/\/parts$/),
      expect.objectContaining({
        params: expect.objectContaining({ query: { part_number_marker: 0, limit: 1 } }),
      })
    );
    expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/part-1'))).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  }
);

it('honors Retry-After across both workers and retries only the missing part on the same URL', async () => {
  vi.useFakeTimers();
  const { write, upload } = partUploadHarness();
  let finishSecond!: () => void;
  let partOne = 0;
  fetchMock.mockImplementation(async (url: string) => {
    const part = Number(url.split('-').at(-1));
    if (part === 1 && partOne++ === 0)
      return new Response(null, { status: 503, headers: { 'Retry-After': '1' } });
    if (part === 2)
      return new Promise<Response>((resolve) => {
        finishSecond = () => resolve(write(part));
      });
    return write(part);
  });

  const result = upload();
  await vi.advanceTimersByTimeAsync(0);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  finishSecond();
  await vi.advanceTimersByTimeAsync(999);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(calls.post).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(1);
  await expect(result).resolves.toEqual(savedParts);
  expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/part-1'))).toHaveLength(2);
  expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/part-2'))).toHaveLength(1);
  expect(calls.post).toHaveBeenCalledTimes(3);
});

it('halts without resending a part whose storage status could not be checked', async () => {
  vi.useFakeTimers();
  const { write, upload } = partUploadHarness();
  const list = calls.get.getMockImplementation()!;
  calls.get.mockImplementation((path: string, init: { params: { query: { limit: number } } }) =>
    init.params.query.limit === 1
      ? Promise.reject(new Error('Part status was unavailable'))
      : list(path, init)
  );
  fetchMock.mockImplementation(async (url: string) => {
    const part = Number(url.split('-').at(-1));
    if (part === 1) throw new TypeError('Lost response');
    return write(part);
  });

  const result = expect(upload()).rejects.toThrow('Part status was unavailable');
  await vi.runAllTimersAsync();
  await result;
  expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/part-1'))).toHaveLength(1);
});
