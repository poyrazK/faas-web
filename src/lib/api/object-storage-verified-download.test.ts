import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  saveVerifiedDownload,
  type VerifiedDownloadSource,
} from './object-storage-verified-download';

const key = 'exports/report.txt';
const etag = '"original"';
const source = { key, etag, bytes: 3 };
const versionId = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c03';
const checksum = createHash('sha256').update('abc').digest('base64');
const encoder = new TextEncoder();

function downloadResponse(chunks: string[], overrides: HeadersInit = {}, status = 200) {
  const headers = new Headers({
    ETag: etag,
    'X-Amz-Checksum-Sha256': checksum,
    'X-Amz-Checksum-Type': 'FULL_OBJECT',
  });
  new Headers(overrides).forEach((value, name) => headers.set(name, value));
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
        controller.close();
      },
    }),
    { headers, status }
  );
}

describe('verified downloads', () => {
  const writer = {
    write: vi.fn(async (_value: Uint8Array) => {}),
    truncate: vi.fn(async (_size: number) => {}),
    seek: vi.fn(async (_offset: number) => {}),
    close: vi.fn(async () => {}),
    abort: vi.fn(async () => {}),
  };
  const createWritable = vi.fn(async () => writer);
  const picker = vi.fn(async (_options: { suggestedName: string }) => ({ createWritable }));
  const fetch = vi.fn<typeof globalThis.fetch>();
  const sign = vi.fn<Parameters<typeof saveVerifiedDownload>[1]>(async (request) => {
    const headers: Record<string, string> = { 'X-Amz-Checksum-Mode': 'ENABLED' };
    if (request.if_match) headers['If-Match'] = request.if_match;
    if (request.resume_range) {
      const { offset, size_bytes } = request.resume_range;
      headers.Range = `bytes=${offset}-${size_bytes - 1}`;
    }
    return {
      url: 'https://storage.example/download',
      expires_at: '2026-11-27T09:00:00Z',
      method: 'GET',
      headers,
    };
  });

  const multipartSource = { ...source, bytes: 9 };
  const partDigests = ['ab', 'cdef', 'ghi'].map((part) =>
    createHash('sha256').update(part).digest()
  );
  const multipartChecksum = {
    checksum_sha256:
      createHash('sha256').update(Buffer.concat(partDigests)).digest('base64') + '-3',
    parts: partDigests.map((digest, index) => ({
      part_number: index + 1,
      size_bytes: [2, 4, 3][index],
      checksum_sha256: digest.toString('base64'),
    })),
  };

  function signMultipart(manifest = multipartChecksum) {
    const signed = vi.fn<Parameters<typeof saveVerifiedDownload>[1]>(async (request) => ({
      ...(await sign(request)),
      multipart_checksum: manifest,
    }));
    return signed;
  }

  function multipartResponse(chunks: string[], checksum = multipartChecksum.checksum_sha256) {
    return downloadResponse(chunks, {
      'X-Amz-Checksum-Type': 'COMPOSITE',
      'X-Amz-Checksum-Sha256': checksum,
    });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('window', { showSaveFilePicker: picker });
    vi.stubGlobal('fetch', fetch);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('pins the current ETag and commits the streamed file once the bytes verify', async () => {
    fetch.mockResolvedValueOnce(downloadResponse(['a', 'bc'], { 'Content-Length': '3' }));

    expect(await saveVerifiedDownload(source, sign)).toBe(true);
    expect(picker).toHaveBeenCalledWith({ suggestedName: 'report.txt' });
    expect(picker.mock.invocationCallOrder[0]).toBeLessThan(sign.mock.invocationCallOrder[0]);
    expect(sign).toHaveBeenCalledWith({
      method: 'GET',
      key,
      expires_in: 300,
      checksum_mode: 'ENABLED',
      if_match: etag,
    });
    expect(fetch).toHaveBeenCalledWith(
      'https://storage.example/download',
      expect.objectContaining({ method: 'GET', credentials: 'omit', redirect: 'error' })
    );
    const headers = new Headers(fetch.mock.calls[0][1]?.headers);
    expect(headers.get('If-Match')).toBe(etag);
    expect(headers.get('X-Amz-Checksum-Mode')).toBe('ENABLED');
    expect(writer.write.mock.calls).toEqual([[encoder.encode('a')], [encoder.encode('bc')]]);
    expect(writer.write.mock.invocationCallOrder[1]).toBeLessThan(
      writer.close.mock.invocationCallOrder[0]
    );
    expect(writer.abort).not.toHaveBeenCalled();
  });

  it('selects an immutable version and checks the returned public version ID', async () => {
    const version = { key, versionId, bytes: 3 };
    fetch.mockResolvedValueOnce(downloadResponse(['abc'], { 'X-Amz-Version-Id': versionId }));
    fetch.mockResolvedValueOnce(downloadResponse(['abc'], { 'X-Amz-Version-Id': 'different' }));

    expect(await saveVerifiedDownload(version, sign)).toBe(true);
    expect(sign).toHaveBeenCalledWith({
      method: 'GET',
      key,
      expires_in: 300,
      checksum_mode: 'ENABLED',
      version_id: versionId,
    });
    expect(new Headers(fetch.mock.calls[0][1]?.headers).has('If-Match')).toBe(false);
    await expect(saveVerifiedDownload(version, sign)).rejects.toThrow(/different object revision/);
    expect(createWritable).toHaveBeenCalledTimes(1);
    expect(writer.close).toHaveBeenCalledTimes(1);
  });

  it.each([
    { bytes: ['abd'], error: /failed SHA-256 verification/ },
    { bytes: ['ab'], error: /ended before the complete file/ },
    { bytes: ['abcd'], error: /more bytes than expected/ },
  ])('discards the staged file when receiving $bytes', async ({ bytes, error }) => {
    fetch.mockResolvedValueOnce(downloadResponse(bytes));

    await expect(saveVerifiedDownload(source, sign)).rejects.toThrow(error);
    expect(writer.abort).toHaveBeenCalledOnce();
    expect(writer.close).not.toHaveBeenCalled();
  });

  it.each([
    { status: 412, headers: {}, error: /selected object changed/ },
    { status: 200, headers: { ETag: '"replaced"' }, error: /different object revision/ },
    {
      status: 200,
      headers: { 'X-Amz-Checksum-Type': 'COMPOSITE' },
      error: /verification is unavailable/,
    },
    { status: 200, headers: { 'X-Amz-Checksum-Sha256': '' }, error: /verification is unavailable/ },
    { status: 200, headers: { 'Content-Encoding': 'gzip' }, error: /verification is unavailable/ },
    {
      status: 206,
      headers: { 'Content-Range': 'bytes 0-2/6' },
      error: /could not return the complete file/,
    },
  ])(
    'refuses an unverifiable response before staging bytes ($status $headers)',
    async ({ status, headers, error }) => {
      fetch.mockResolvedValueOnce(
        downloadResponse(['abc'], new Headers(Object.entries(headers)), status)
      );

      await expect(saveVerifiedDownload(source, sign)).rejects.toThrow(error);
      expect(createWritable).not.toHaveBeenCalled();
    }
  );

  it('verifies multipart boundaries and the composite checksum using one streamed GET', async () => {
    fetch.mockResolvedValueOnce(multipartResponse(['abcd', 'e', 'fghi']));
    const signer = signMultipart();

    expect(await saveVerifiedDownload(multipartSource, signer, true)).toBe(true);
    expect(signer).toHaveBeenCalledWith({
      method: 'GET',
      key,
      expires_in: 300,
      checksum_mode: 'ENABLED',
      if_match: etag,
      verify_multipart: true,
    });
    expect(fetch).toHaveBeenCalledOnce();
    expect(writer.close).toHaveBeenCalledOnce();
    expect(writer.abort).not.toHaveBeenCalled();
  });

  it('can still verify a full-object response on a multipart-enabled bucket', async () => {
    fetch.mockResolvedValueOnce(downloadResponse(['abc']));

    expect(await saveVerifiedDownload(source, sign, true)).toBe(true);
    expect(sign).toHaveBeenCalledWith(expect.objectContaining({ verify_multipart: true }));
    expect(writer.close).toHaveBeenCalledOnce();
  });

  it.each([
    { chunks: ['abcd', 'x', 'fghi'], error: /part 2 failed SHA-256/ },
    { chunks: ['abcdefgh'], error: /ended before the complete file/ },
  ])(
    'discards a staged multipart download with corrupted or truncated bytes',
    async ({ chunks, error }) => {
      fetch.mockResolvedValueOnce(multipartResponse(chunks));

      await expect(saveVerifiedDownload(multipartSource, signMultipart(), true)).rejects.toThrow(
        error
      );
      expect(writer.abort).toHaveBeenCalledOnce();
      expect(writer.close).not.toHaveBeenCalled();
    }
  );

  it('refuses a changed composite checksum before opening a staging file', async () => {
    const replacement = createHash('sha256').update('other').digest('base64') + '-3';
    fetch.mockResolvedValueOnce(multipartResponse(['abcdefghi'], replacement));

    await expect(saveVerifiedDownload(multipartSource, signMultipart(), true)).rejects.toThrow(
      /different multipart checksum/
    );
    expect(createWritable).not.toHaveBeenCalled();
  });

  it('rejects missing part numbers before downloading any bytes', async () => {
    const malformed = {
      ...multipartChecksum,
      parts: [multipartChecksum.parts[0], multipartChecksum.parts[2], multipartChecksum.parts[2]],
    };
    const signer = signMultipart(malformed);

    await expect(saveVerifiedDownload(multipartSource, signer, true)).rejects.toThrow(
      /complete multipart checksum manifest/
    );
    expect(fetch).not.toHaveBeenCalled();
    expect(createWritable).not.toHaveBeenCalled();
  });

  it('verifies the composite independently of the signed response and individual parts', async () => {
    const checksum = createHash('sha256').update('other').digest('base64') + '-3';
    const wrongComposite = { ...multipartChecksum, checksum_sha256: checksum };
    fetch.mockResolvedValueOnce(multipartResponse(['abcdefghi'], checksum));

    await expect(
      saveVerifiedDownload(multipartSource, signMultipart(wrongComposite), true)
    ).rejects.toThrow(/parts failed composite SHA-256/);
    expect(writer.abort).toHaveBeenCalledOnce();
    expect(writer.close).not.toHaveBeenCalled();
  });

  function resumedResponse(chunks: string[], headers: Record<string, string> = {}) {
    return downloadResponse(
      chunks,
      {
        'Content-Range': 'bytes 2-8/9',
        'Content-Length': '7',
        ...headers,
      },
      206
    );
  }

  it('keeps the verified prefix after a network drop halfway through a part', async () => {
    let sentPrefix = false;
    const dropped = new Response(
      new ReadableStream({
        pull(controller) {
          if (sentPrefix) controller.error(new TypeError('Connection dropped'));
          else {
            sentPrefix = true;
            controller.enqueue(encoder.encode('abcd'));
          }
        },
      }),
      {
        headers: {
          ETag: etag,
          'X-Amz-Checksum-Type': 'COMPOSITE',
          'X-Amz-Checksum-Sha256': multipartChecksum.checksum_sha256,
        },
      }
    );
    fetch.mockResolvedValueOnce(dropped).mockResolvedValueOnce(resumedResponse(['cdef', 'ghi']));
    const signer = signMultipart();

    expect(await saveVerifiedDownload(multipartSource, signer, true, true)).toBe(true);
    expect(signer).toHaveBeenCalledTimes(2);
    expect(signer).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        if_match: etag,
        resume_range: { offset: 2, size_bytes: 9 },
      })
    );
    expect(new Headers(fetch.mock.calls[1][1]?.headers).get('Range')).toBe('bytes=2-8');
    expect(writer.truncate).toHaveBeenCalledExactlyOnceWith(2);
    expect(writer.seek).toHaveBeenCalledExactlyOnceWith(2);
    expect(writer.write.mock.calls).toEqual([
      [encoder.encode('abcd')],
      [encoder.encode('cdef')],
      [encoder.encode('ghi')],
    ]);
    expect(writer.seek.mock.invocationCallOrder[0]).toBeLessThan(
      writer.write.mock.invocationCallOrder[1]
    );
    expect(writer.close).toHaveBeenCalledOnce();
    expect(writer.abort).not.toHaveBeenCalled();
  });

  it('refreshes an expired retry URL at the same immutable version and boundary', async () => {
    const selected = { key, versionId, bytes: 9 };
    const versionHeaders = { 'X-Amz-Version-Id': versionId };
    const signer = signMultipart();
    signer.mockImplementationOnce(async (request) => ({
      ...(await sign(request)),
      multipart_checksum: multipartChecksum,
    }));
    signer.mockImplementationOnce(async (request) => ({
      ...(await sign(request)),
      expires_at: '2000-01-01T00:00:00Z',
      multipart_checksum: multipartChecksum,
    }));
    fetch
      .mockResolvedValueOnce(
        downloadResponse(['abcd'], {
          ...versionHeaders,
          'X-Amz-Checksum-Type': 'COMPOSITE',
          'X-Amz-Checksum-Sha256': multipartChecksum.checksum_sha256,
        })
      )
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
      .mockResolvedValueOnce(resumedResponse(['cdefghi'], versionHeaders));

    expect(await saveVerifiedDownload(selected, signer, true, true)).toBe(true);
    expect(signer).toHaveBeenCalledTimes(3);
    for (const [request] of signer.mock.calls.slice(1)) {
      expect(request.version_id).toBe(versionId);
      expect(request.if_match).toBeUndefined();
      expect(request.resume_range).toEqual({ offset: 2, size_bytes: 9 });
    }
    expect(writer.close).toHaveBeenCalledOnce();
  });

  it('refreshes an expired initial URL without a range before any part verifies', async () => {
    const signer = signMultipart();
    signer.mockImplementationOnce(async (request) => ({
      ...(await sign(request)),
      expires_at: '2000-01-01T00:00:00Z',
      multipart_checksum: multipartChecksum,
    }));
    fetch
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
      .mockResolvedValueOnce(multipartResponse(['abcdefghi']));

    expect(await saveVerifiedDownload(multipartSource, signer, true, true)).toBe(true);
    expect(signer).toHaveBeenCalledTimes(2);
    expect(signer.mock.calls[1][0].resume_range).toBeUndefined();
    expect(writer.truncate).not.toHaveBeenCalled();
    expect(writer.close).toHaveBeenCalledOnce();
  });

  it.each([
    { response: () => new Response(null, { status: 412 }), error: /selected object changed/ },
    {
      response: () => resumedResponse(['cdefghi'], { ETag: '"replacement"' }),
      error: /different object revision/,
    },
    {
      response: () => multipartResponse(['abcdefghi']),
      error: /did not return the signed download range/,
    },
    {
      response: () => resumedResponse(['cdefghi'], { 'Content-Range': 'bytes 2-8/10' }),
      error: /did not return the signed download range/,
    },
    { response: () => resumedResponse(['cdxfghi']), error: /part 2 failed SHA-256/ },
  ])('does not save a failed retry ($error)', async ({ response, error }) => {
    const signer = signMultipart();
    fetch.mockResolvedValueOnce(multipartResponse(['abcd'])).mockResolvedValueOnce(response());

    await expect(saveVerifiedDownload(multipartSource, signer, true, true)).rejects.toThrow(error);
    expect(signer).toHaveBeenCalledTimes(2);
    expect(writer.write.mock.calls).toEqual([[encoder.encode('abcd')]]);
    expect(writer.abort).toHaveBeenCalledOnce();
    expect(writer.close).not.toHaveBeenCalled();
  });

  it('refuses a refreshed manifest with different part checksums before fetching a range', async () => {
    const signer = signMultipart();
    signer.mockImplementationOnce(async (request) => ({
      ...(await sign(request)),
      multipart_checksum: multipartChecksum,
    }));
    signer.mockImplementationOnce(async (request) => ({
      ...(await sign(request)),
      multipart_checksum: {
        ...multipartChecksum,
        parts: [
          multipartChecksum.parts[0],
          { ...multipartChecksum.parts[1], checksum_sha256: checksum },
          multipartChecksum.parts[2],
        ],
      },
    }));
    fetch.mockResolvedValueOnce(multipartResponse(['abcd']));

    await expect(saveVerifiedDownload(multipartSource, signer, true, true)).rejects.toThrow(
      /different multipart checksum/
    );
    expect(fetch).toHaveBeenCalledOnce();
    expect(writer.abort).toHaveBeenCalledOnce();
  });

  it('bounds retries after repeated interruptions', async () => {
    const signer = signMultipart();
    fetch
      .mockResolvedValueOnce(multipartResponse(['abcd']))
      .mockResolvedValueOnce(resumedResponse(['cd']))
      .mockResolvedValueOnce(resumedResponse(['cd']));

    await expect(saveVerifiedDownload(multipartSource, signer, true, true)).rejects.toThrow(
      /ended before the complete file/
    );
    expect(signer).toHaveBeenCalledTimes(3);
    expect(writer.abort).toHaveBeenCalledOnce();
    expect(writer.close).not.toHaveBeenCalled();
  });

  it('does not request a URL when the save picker is dismissed', async () => {
    picker.mockRejectedValueOnce(new DOMException('Dismissed', 'AbortError'));

    expect(await saveVerifiedDownload(source, sign)).toBe(false);
    expect(sign).not.toHaveBeenCalled();
  });

  it('saves only verified small downloads when the save picker is unavailable', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('window', {});
    const link = { click: vi.fn(), href: '', download: '' };
    vi.stubGlobal('document', { createElement: vi.fn(() => link) });
    const makeURL = vi.spyOn(URL, 'createObjectURL');
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    fetch.mockResolvedValueOnce(downloadResponse(['xyz']));
    fetch.mockResolvedValueOnce(downloadResponse(['abc']));

    await expect(saveVerifiedDownload(source, sign)).rejects.toThrow(/failed SHA-256 verification/);
    expect(link.click).not.toHaveBeenCalled();
    expect(await saveVerifiedDownload(source, sign)).toBe(true);
    expect(link.click).toHaveBeenCalledOnce();
    expect(link.download).toBe('report.txt');
    const blob = makeURL.mock.calls[0][0];
    expect(blob).toBeInstanceOf(Blob);
    expect(await (blob as Blob).text()).toBe('abc');
    vi.runOnlyPendingTimers();
    expect(revoke).toHaveBeenCalledWith(link.href);
  });

  it('rejects large downloads before allocating when a save picker is unavailable', async () => {
    vi.stubGlobal('window', {});
    const large: VerifiedDownloadSource = { ...source, bytes: 64 * 1024 ** 2 + 1 };
    await expect(saveVerifiedDownload(large, sign)).rejects.toThrow(/requires a browser/);
    expect(sign).not.toHaveBeenCalled();
  });
});
