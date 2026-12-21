import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import {
  createBucketBinding,
  observeObjectWriteCondition,
  revokeBucketBinding,
  rotateBucketBinding,
  uploadSignedObject,
} from './object-storage';
import { errorMessage } from './errors';
import { checkObjectPut } from './object-storage-write-receipts';
import { spyApi } from '@/test/api';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('direct object uploads', () => {
  it('omits Gregale credentials and lets the browser supply the signed length', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const file = new File(['abc'], 'file.txt');
    await uploadSignedObject(
      {
        url: 'https://objects.example.test/signed',
        method: 'PUT',
        headers: { 'Content-Length': '3', 'Content-Type': 'text/plain' },
        expires_at: '2026-09-05T12:00:00Z',
      },
      file
    );
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://objects.example.test/signed');
    expect(options).toMatchObject({
      method: 'PUT',
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      body: file,
    });
    expect(options.headers.has('Content-Length')).toBe(false);
    expect(options.headers.has('Authorization')).toBe(false);
    expect(options.headers.get('Content-Type')).toBe('text/plain');
  });

  it('only treats a definitive missing key as create-only and requires a strong ETag for replacement', async () => {
    spyApi('POST').mockResolvedValue({
      data: {
        url: 'https://objects.example.test/head',
        method: 'HEAD',
        headers: {},
        expires_at: '',
      },
      response: new Response(),
    } as never);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { headers: { ETag: '"current"' } }))
      .mockResolvedValueOnce(new Response(null, { headers: { ETag: 'W/"weak"' } }))
      .mockResolvedValueOnce(new Response(null, { status: 403 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(observeObjectWriteCondition('demo', 'bucket', 'key')).resolves.toEqual({
      if_none_match: '*',
    });
    await expect(observeObjectWriteCondition('demo', 'bucket', 'key')).resolves.toEqual({
      if_match: '"current"',
    });
    await expect(observeObjectWriteCondition('demo', 'bucket', 'key')).rejects.toThrow(
      /did not return an ETag/
    );
    await expect(observeObjectWriteCondition('demo', 'bucket', 'key')).rejects.toThrow(/403/);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://objects.example.test/head',
      expect.objectContaining({
        method: 'HEAD',
        credentials: 'omit',
        redirect: 'error',
        cache: 'no-store',
      })
    );
  });

  it('rejects an unguarded signed request and reports a stale write without exposing provider errors', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('provider detail', { status: 412 }));
    vi.stubGlobal('fetch', fetchMock);
    const file = new File(['x'], 'file.txt');
    const signed = {
      url: 'https://objects.example.test/put',
      method: 'PUT' as const,
      headers: {},
      expires_at: '',
    };
    const condition = { if_match: '"observed"' };
    await expect(uploadSignedObject(signed, file, condition)).rejects.toThrow(
      /confirm overwrite protection/
    );
    expect(fetchMock).not.toHaveBeenCalled();
    await expect(
      uploadSignedObject(
        { ...signed, headers: { 'If-Match': condition.if_match } },
        file,
        condition
      )
    ).rejects.toThrow(/object changed during the upload/);
    expect(fetchMock.mock.calls[0][1].headers.get('If-Match')).toBe('"observed"');
  });

  it('preserves the empty-upload integrity header', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await uploadSignedObject(
      {
        url: 'https://objects.example.test/signed',
        method: 'PUT',
        headers: { 'Content-Md5': '1B2M2Y8AsgTpgAmY7PhCfg==' },
        expires_at: '2026-09-05T12:00:00Z',
      },
      new File([], 'empty')
    );
    expect(fetchMock.mock.calls[0][1].headers.get('Content-Md5')).toBe('1B2M2Y8AsgTpgAmY7PhCfg==');
  });

  it('requires the checksum on both the signed PUT and its acknowledgment', async () => {
    const checksum = createHash('sha256').update('abc').digest('base64');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response())
      .mockResolvedValueOnce(
        new Response(null, { headers: { 'x-amz-checksum-sha256': checksum } })
      );
    vi.stubGlobal('fetch', fetchMock);
    const file = new File(['abc'], 'file.txt');
    const signed = {
      url: 'https://objects.example.test/put',
      method: 'PUT' as const,
      headers: {},
      expires_at: '',
    };
    await expect(uploadSignedObject(signed, file, undefined, checksum)).rejects.toThrow(
      /signed upload request/
    );
    expect(fetchMock).not.toHaveBeenCalled();
    const withChecksum = { ...signed, headers: { 'x-amz-checksum-sha256': checksum } };
    await expect(uploadSignedObject(withChecksum, file, undefined, checksum)).rejects.toThrow(
      /matching checksum/
    );
    await uploadSignedObject(withChecksum, file, undefined, checksum);
    expect(fetchMock.mock.calls[1][1].headers.get('x-amz-checksum-sha256')).toBe(checksum);
  });

  it('reports failure without exposing upstream diagnostics', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('secret provider detail', { status: 403 }))
    );
    await expect(
      uploadSignedObject(
        {
          url: 'https://objects.example.test/signed',
          method: 'PUT',
          headers: {},
          expires_at: '2026-09-05T12:00:00Z',
        },
        new File(['abc'], 'file')
      )
    ).rejects.toThrow('Upload failed (403)');
  });

  it('blames the storage endpoint, not the API, when the signed URL cannot be reached', async () => {
    // What fetch throws for a CORS refusal, a DNS failure or a dropped connection.
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const failure = await uploadSignedObject(
      {
        url: 'https://objects.example.test/signed',
        method: 'PUT',
        headers: {},
        expires_at: '2026-09-05T12:00:00Z',
      },
      new File(['abc'], 'file')
    ).catch((error: unknown) => error);
    expect(errorMessage(failure)).toBe(
      'Could not reach the storage endpoint. Check your connection and try again.'
    );
  });
});

describe('direct upload receipts', () => {
  const scope = { slug: 'demo', bucket: 'bucket' };
  const attempt = { id: '5f2b8c1e-5d4a-4e7b-9a10-6c2d8e4f1a77', key: 'notes.txt', bytes: 1 };

  it('requires the receipt to identify this write attempt exactly', async () => {
    const completed = {
      ...attempt,
      bucket_id: scope.bucket,
      operation: 'put',
      status: 'completed',
      etag: '"stored"',
    };
    const get = spyApi('GET');
    for (const change of [
      { id: 'different' },
      { bucket_id: 'wrong' },
      { key: 'other' },
      { bytes: 2 },
      { operation: 'copy' },
      { etag: '' },
    ]) {
      get.mockResolvedValueOnce({ data: { ...completed, ...change }, response: new Response() });
      await expect(checkObjectPut(scope, attempt)).rejects.toThrow(/invalid receipt/);
    }
    get.mockResolvedValueOnce({ data: completed, response: new Response() });
    await expect(checkObjectPut(scope, attempt)).resolves.toBe('completed');
    get.mockResolvedValueOnce({
      data: { ...completed, status: 'failed', etag: '' },
      response: new Response(),
    });
    await expect(checkObjectPut(scope, attempt)).resolves.toBe('failed');
  });

  it('calls a receipt missing only when storage API confirms that outcome', async () => {
    const get = spyApi('GET')
      .mockResolvedValueOnce({ response: new Response(null, { status: 404 }) })
      .mockResolvedValueOnce({
        response: new Response(null, { status: 404 }),
        error: { code: 'object_storage_not_found', status: 404, title: 'Missing' },
      });
    await expect(checkObjectPut(scope, attempt)).rejects.toMatchObject({ code: 'http_404' });
    await expect(checkObjectPut(scope, attempt)).resolves.toBe('missing');
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('requires checksum proof for a checksummed receipt even when its ETag matches', async () => {
    const checksumSHA256 = createHash('sha256').update('x').digest('base64');
    const verifiedAttempt = { ...attempt, checksumSHA256 };
    const completed = {
      ...attempt,
      bucket_id: scope.bucket,
      operation: 'put',
      status: 'completed',
      etag: '"same-etag"',
    };
    spyApi('GET')
      .mockResolvedValueOnce({ data: completed, response: new Response() })
      .mockResolvedValueOnce({
        data: { ...completed, checksum_sha256: createHash('sha256').update('y').digest('base64') },
        response: new Response(),
      })
      .mockResolvedValueOnce({
        data: { ...completed, checksum_sha256: checksumSHA256 },
        response: new Response(),
      });
    await expect(checkObjectPut(scope, verifiedAttempt)).rejects.toThrow(/checksum did not match/);
    await expect(checkObjectPut(scope, verifiedAttempt)).rejects.toThrow(/checksum did not match/);
    await expect(checkObjectPut(scope, verifiedAttempt)).resolves.toBe('completed');
  });
});

describe('compute bindings, versioning and lifecycle', () => {
  const ok = (data: unknown) => ({ data, response: new Response() }) as never;

  it('binds a bucket to its app with the chosen permission, sending a prefix only when one is set', async () => {
    const post = spyApi('POST').mockResolvedValue(ok({ id: 'b1' }));
    await createBucketBinding('shop', 'bkt', { permission: 'read' });
    expect(post).toHaveBeenLastCalledWith('/v1/apps/{slug}/buckets/{bucket}/compute-bindings', {
      params: { path: { slug: 'shop', bucket: 'bkt' } },
      body: { permission: 'read' },
    });
    await createBucketBinding('shop', 'bkt', { permission: 'read_write', prefix: 'MEDIA' });
    expect(post).toHaveBeenLastCalledWith('/v1/apps/{slug}/buckets/{bucket}/compute-bindings', {
      params: { path: { slug: 'shop', bucket: 'bkt' } },
      body: { permission: 'read_write', prefix: 'MEDIA' },
    });
  });

  it('rotates and revokes a binding by its id', async () => {
    const post = spyApi('POST').mockResolvedValue(ok({ id: 'b1' }));
    const del = spyApi('DELETE').mockResolvedValue(ok(undefined));
    await rotateBucketBinding('shop', 'bkt', 'b1');
    expect(post).toHaveBeenLastCalledWith(
      '/v1/apps/{slug}/buckets/{bucket}/compute-bindings/{binding}/rotate',
      { params: { path: { slug: 'shop', bucket: 'bkt', binding: 'b1' } } }
    );
    await revokeBucketBinding('shop', 'bkt', 'b1');
    expect(del).toHaveBeenLastCalledWith(
      '/v1/apps/{slug}/buckets/{bucket}/compute-bindings/{binding}',
      { params: { path: { slug: 'shop', bucket: 'bkt', binding: 'b1' } } }
    );
  });
});
