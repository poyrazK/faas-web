import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  bodyView,
  createBin,
  curlCommand,
  deleteBin,
  formatBytes,
  pathAfterBin,
  pollRequests,
  queryParams,
  shellQuote,
  WebhookTesterError,
  type CapturedRequest,
} from './webhook-tester-client';
import {
  WEBHOOK_RESPONSE_STATUSES,
  WEBHOOK_TESTER_API,
  WEBHOOK_TESTER_LIMITS,
} from './webhook-tester';

const ID = 'abcdefghijklmnop';
const API = 'https://hooks.example.test';

function captured(overrides: Partial<CapturedRequest> = {}): CapturedRequest {
  return {
    seq: 1,
    receivedAt: '2026-12-08T10:00:00.000Z',
    method: 'POST',
    path: `/h/${ID}/stripe?mode=test`,
    headers: [
      ['Host', 'webhook-tester.gregale.app'],
      ['Content-Type', 'application/json'],
      ['Content-Length', '23'],
      ['Stripe-Signature', "t=1,v1=it's"],
    ],
    ip: '203.0.113.9',
    size: 23,
    body: '{"type":"invoice.paid"}',
    bodyEncoding: 'utf8',
    bodyTruncated: false,
    bodyRejected: false,
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('request helpers', () => {
  it('strips the bin prefix and reads the query string', () => {
    expect(pathAfterBin(`/h/${ID}/stripe?mode=test`, ID)).toBe('/stripe?mode=test');
    expect(pathAfterBin(`/h/${ID}`, ID)).toBe('/');
    expect(pathAfterBin(`/h/${ID}?a=1`, ID)).toBe('/?a=1');
    expect(queryParams(`/h/${ID}?a=1&b=two%20words&a=3`)).toEqual([
      ['a', '1'],
      ['b', 'two words'],
      ['a', '3'],
    ]);
    expect(queryParams(`/h/${ID}`)).toEqual([]);
  });

  it('pretty-prints JSON, splits forms, and keeps text and binary as they are', () => {
    expect(bodyView(captured())).toEqual({
      kind: 'json',
      text: '{\n  "type": "invoice.paid"\n}',
    });
    expect(
      bodyView(
        captured({
          headers: [['content-type', 'application/x-www-form-urlencoded']],
          body: 'a=1&b=x+y',
        })
      )
    ).toEqual({
      kind: 'form',
      fields: [
        ['a', '1'],
        ['b', 'x y'],
      ],
    });
    expect(bodyView(captured({ headers: [], body: 'hello' }))).toEqual({
      kind: 'text',
      text: 'hello',
    });
    expect(bodyView(captured({ body: '{"cut', bodyTruncated: true }))).toEqual({
      kind: 'text',
      text: '{"cut',
    });
    expect(bodyView(captured({ body: '/w==', bodyEncoding: 'base64' }))).toEqual({
      kind: 'binary',
      base64: '/w==',
    });
    expect(bodyView(captured({ body: '' }))).toEqual({ kind: 'empty' });
  });

  it('builds a curl replay that quotes safely and skips hop headers', () => {
    const { command, complete } = curlCommand(captured(), ID, 'http://localhost:3000/');
    expect(complete).toBe(true);
    expect(command).toBe(
      [
        'curl -X POST',
        "'http://localhost:3000/stripe?mode=test'",
        "-H 'Content-Type: application/json'",
        `-H 'Stripe-Signature: t=1,v1=it'\\''s'`,
        `--data-binary '{"type":"invoice.paid"}'`,
      ].join(' ')
    );
    expect(
      curlCommand(captured({ method: 'GET', body: '', headers: [] }), ID, 'http://x').command
    ).toBe("curl 'http://x/stripe?mode=test'");
    expect(
      curlCommand(captured({ method: 'HEAD', body: '', headers: [] }), ID, 'http://x').command
    ).toBe("curl -I 'http://x/stripe?mode=test'");
  });

  it('pipes binary bodies through base64 and flags incomplete replays', () => {
    const binary = curlCommand(
      captured({ body: '/w==', bodyEncoding: 'base64', headers: [] }),
      ID,
      'http://x'
    );
    expect(binary.command).toBe(
      "printf %s '/w==' | base64 --decode | curl -X POST 'http://x/stripe?mode=test' --data-binary @-"
    );
    expect(curlCommand(captured({ bodyTruncated: true }), ID, 'http://x').complete).toBe(false);
    expect(curlCommand(captured({ bodyRejected: true, body: '' }), ID, 'http://x').complete).toBe(
      false
    );
  });

  it('quotes for a POSIX shell and formats sizes', () => {
    expect(shellQuote("a'b")).toBe(`'a'\\''b'`);
    expect(shellQuote('$(rm -rf /)')).toBe(`'$(rm -rf /)'`);
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(64 * 1024)).toBe('64 KB');
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.0 MB');
  });
});

describe('API client', () => {
  it('creates a bin and polls it with its key', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === `${API}/api/bins`) {
        expect(init?.method).toBe('POST');
        return new Response(
          JSON.stringify({
            id: ID,
            key: 'k'.repeat(32),
            status: 200,
            createdAt: '2026-12-08T10:00:00.000Z',
            expiresAt: '2026-12-09T10:00:00.000Z',
            received: 0,
            dropped: 0,
          }),
          { status: 201 }
        );
      }
      expect(url).toBe(`${API}/api/bins/${ID}/requests?after=4&wait=20`);
      expect((init?.headers as Record<string, string>).authorization).toBe(
        `Bearer ${'k'.repeat(32)}`
      );
      return new Response(JSON.stringify({ bin: { id: ID }, requests: [captured()] }), {
        status: 200,
      });
    });
    vi.stubGlobal('fetch', fetchMock);
    const bin = await createBin(API);
    expect(bin).toEqual({
      id: ID,
      key: 'k'.repeat(32),
      status: 200,
      expiresAt: '2026-12-09T10:00:00.000Z',
    });
    const page = await pollRequests(API, bin, 4, 20);
    expect(page?.requests).toHaveLength(1);
  });

  it('reports a gone bin as undefined and passes on server messages', async () => {
    const bin = { id: ID, key: 'k', status: 200, expiresAt: '' };
    vi.stubGlobal('fetch', async () => new Response('{"error":"not_found"}', { status: 404 }));
    expect(await pollRequests(API, bin, 0, 0)).toBeUndefined();
    await expect(deleteBin(API, bin)).resolves.toBeUndefined();

    vi.stubGlobal(
      'fetch',
      async () =>
        new Response('{"error":"rate_limited","message":"Too many webhook URLs."}', {
          status: 429,
        })
    );
    const error = await createBin(API).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(WebhookTesterError);
    expect((error as WebhookTesterError).message).toBe('Too many webhook URLs.');
    expect((error as WebhookTesterError).status).toBe(429);
  });
});

describe('page constants', () => {
  it('match the backend limits and statuses', async () => {
    const server = (await import('../../services/webhook-tester/server.mjs' as string)) as {
      DEFAULTS: Record<string, unknown>;
      RESPONSE_STATUSES: readonly number[];
    };
    expect([...WEBHOOK_RESPONSE_STATUSES]).toEqual([...server.RESPONSE_STATUSES]);
    expect(WEBHOOK_TESTER_LIMITS).toEqual({
      ttlHours: Number(server.DEFAULTS.binTtlMs) / 3_600_000,
      requestsKept: server.DEFAULTS.maxRequestsPerBin,
      storedBodyKb: Number(server.DEFAULTS.storedBodyBytes) / 1024,
      maxBodyMb: Number(server.DEFAULTS.maxBodyBytes) / (1024 * 1024),
      requestsPerMinute: server.DEFAULTS.binRequestsPerMinute,
      urlsPerHour: server.DEFAULTS.ipBinsPerHour,
    });
    expect(server.DEFAULTS.allowedOrigins).toEqual(['https://gregale.dev']);
    expect(WEBHOOK_TESTER_API).toMatch(/^https:\/\/[a-z0-9-]+\.gregale\.app$/);
  });
});
