import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WebhookTester } from './webhook-tester';

const API = 'https://hooks.example.test';
const ID = 'abcdefghijklmnop';
const KEY = 'k'.repeat(32);
const BIN = {
  id: ID,
  status: 200,
  createdAt: '2026-12-08T10:00:00.000Z',
  expiresAt: '2099-01-01T00:00:00.000Z',
  received: 1,
  dropped: 0,
};
const REQUEST = {
  seq: 1,
  receivedAt: '2026-12-08T10:00:05.000Z',
  method: 'POST',
  path: `/h/${ID}/stripe?mode=test`,
  headers: [
    ['Content-Type', 'application/json'],
    ['Stripe-Signature', 't=1,v1=abc'],
  ],
  ip: '203.0.113.9',
  size: 23,
  body: '{"type":"invoice.paid"}',
  bodyEncoding: 'utf8',
  bodyTruncated: false,
  bodyRejected: false,
};

const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });

/** Fetch stub: first poll returns `firstPoll`, later polls wait until aborted. */
function stubFetch(firstPoll: () => Response) {
  let polls = 0;
  const calls: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      calls.push({ url, init });
      if (url === `${API}/api/bins`) return Promise.resolve(json({ ...BIN, key: KEY }, 201));
      if (url.includes('/requests?')) {
        polls += 1;
        if (polls === 1) return Promise.resolve(firstPoll());
        return new Promise((_, reject) =>
          init?.signal?.addEventListener('abort', () => reject(new DOMException('', 'AbortError')))
        );
      }
      if (init?.method === 'PATCH') {
        const { status } = JSON.parse(String(init.body)) as { status: number };
        return Promise.resolve(json({ ...BIN, status }));
      }
      return Promise.resolve(new Response(null, { status: 204 }));
    })
  );
  return calls;
}

beforeEach(() => {
  Object.defineProperty(document, 'hidden', { configurable: true, value: false });
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('WebhookTester', () => {
  it('creates a URL, shows each request, and replays it as curl', async () => {
    stubFetch(() => json({ bin: BIN, requests: [REQUEST] }));
    render(<WebhookTester api={API} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Get a webhook URL' }));
    });

    expect(await screen.findByText(`${API}/h/${ID}`)).toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem('gregale:webhook-tester')!)).toMatchObject({
      id: ID,
      key: KEY,
    });

    const list = await screen.findByRole('list', { name: 'Received requests' });
    expect(within(list).getByText('/stripe?mode=test')).toBeInTheDocument();
    const detail = screen.getByRole('region', { name: 'Request 1' });
    expect(within(detail).getByText('Stripe-Signature')).toBeInTheDocument();
    expect(within(detail).getByText('mode')).toBeInTheDocument();
    expect(detail).toHaveTextContent('"type": "invoice.paid"');
    expect(detail).toHaveTextContent(
      `curl -X POST 'http://localhost:3000/stripe?mode=test' -H 'Content-Type: application/json'`
    );

    fireEvent.change(within(detail).getByLabelText('Send to'), {
      target: { value: 'http://127.0.0.1:8000' },
    });
    expect(detail).toHaveTextContent(`curl -X POST 'http://127.0.0.1:8000/stripe?mode=test'`);
  });

  it('changes the status the URL answers with', async () => {
    const calls = stubFetch(() => json({ bin: BIN, requests: [] }));
    window.localStorage.setItem(
      'gregale:webhook-tester',
      JSON.stringify({ id: ID, key: KEY, status: 200, expiresAt: BIN.expiresAt })
    );
    render(<WebhookTester api={API} />);
    expect(await screen.findByText('Waiting for the first request…')).toBeInTheDocument();
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Respond with'), { target: { value: '503' } });
    });
    const patch = calls.find((call) => call.init?.method === 'PATCH');
    expect(patch?.url).toBe(`${API}/api/bins/${ID}`);
    expect(JSON.parse(String(patch?.init?.body))).toEqual({ status: 503 });
    await waitFor(() => expect(screen.getByLabelText('Respond with')).toHaveValue('503'));
    expect(calls.some((call) => call.url === `${API}/api/bins`)).toBe(false);
  });

  it('says when a saved URL has expired', async () => {
    stubFetch(() => json({ error: 'not_found' }, 404));
    window.localStorage.setItem(
      'gregale:webhook-tester',
      JSON.stringify({ id: ID, key: KEY, status: 200, expiresAt: BIN.expiresAt })
    );
    render(<WebhookTester api={API} />);
    expect(await screen.findByText(/That URL has expired or was cleared/)).toBeInTheDocument();
    expect(window.localStorage.getItem('gregale:webhook-tester')).toBeNull();
  });
});
