import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  clearOrganicVisit,
  organicAccount,
  organicDeploymentHistory,
  organicEntry,
  organicLive,
  organicProductClick,
  organicSignupAttempt,
} from './organic-analytics';

const track = vi.fn();
const post = vi.fn(async (_url: string, init: RequestInit) => {
  const { stage, ...labels } = JSON.parse(String(init.body));
  track(stage, labels);
  return new Response(null, { status: 204 });
});
const start = Date.parse('2026-12-14T10:00:00Z');
const entry = 'https://gregale.dev/articles/free-docker-container-hosting';
const source = 'https://www.google.com/search?q=private';
const attributes = { engine: 'google', landing: 'docker_hosting' };
const account = { id: 'private-account', created_at: new Date(start + 5000).toISOString() };
const key = 'gregale.organic.v1';

function open(url = entry, referrer = source, signedIn = false) {
  vi.stubGlobal('location', new URL(url));
  vi.spyOn(document, 'referrer', 'get').mockReturnValue(referrer);
  organicEntry(signedIn);
}

function click(path: string, submit = false) {
  const parent = document.createElement(submit ? 'form' : 'a');
  parent.setAttribute(submit ? 'action' : 'href', new URL(path, entry).href);
  const target = parent.appendChild(document.createElement('span'));
  const type = submit ? 'submit' : 'click';
  parent.addEventListener(type, organicProductClick);
  target.dispatchEvent(new Event(type, { bubbles: true }));
}

beforeEach(() => {
  vi.stubEnv('PROD', true);
  vi.stubGlobal('fetch', post);
  vi.spyOn(Date, 'now').mockReturnValue(start);
  sessionStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it.each([
  ['free-backend-hosting-tiers-compared', 'free_backend', 'https://chatgpt.com/c/private', ''],
  ['free-discord-bot-hosting-24-7', 'discord_hosting', '', '?utm_source=chatgpt.com'],
])('keeps only fixed ChatGPT labels for %s through first deploy', (path, landing, from, query) => {
  open('https://gregale.dev/articles/' + path + query, from);
  click('/signup');
  organicSignupAttempt();
  organicAccount(account);
  organicLive(account.id, 'live');
  const labels = { engine: 'chatgpt', landing };
  expect(track.mock.calls).toEqual([
    ['organic_landing', labels],
    ['organic_product_click', labels],
    ['organic_signup', labels],
    ['organic_first_deploy', labels],
  ]);
});

const referrals = [
  ['chatgpt.com', 'chatgpt'],
  ['chat.openai.com', 'chatgpt'],
  ['claude.ai', 'claude'],
  ['www.perplexity.ai', 'perplexity'],
  ['perplexity.ai', 'perplexity'],
  ['gemini.google.com', 'gemini'],
  ['copilot.microsoft.com', 'copilot'],
];

it.each(referrals)(
  'keeps the exact source %s separate from the integration guide through first deploy',
  (host, engine) => {
    open(
      'https://gregale.dev/integrations/claude-code?utm_source=elsewhere#private',
      'https://' + host + '/c/private?user=secret'
    );
    open('https://gregale.dev/integrations/chatgpt', entry);
    click('/signup');
    organicSignupAttempt();
    open('https://gregale.dev/login', 'https://accounts.google.com/', true);
    organicAccount(account);
    organicDeploymentHistory(
      account,
      [{ id: 'private-app' }],
      [{ app_id: 'private-app', status: 'live', created_at: account.created_at }]
    );
    organicLive(account.id, 'live');
    const labels = { engine, landing: 'integration_claude_code' };
    expect(track.mock.calls).toEqual([
      ['organic_landing', labels],
      ['organic_product_click', labels],
      ['organic_signup', labels],
      ['organic_first_deploy', labels],
    ]);
    expect(sessionStorage.getItem(key)).toBeNull();
  }
);

it.each(referrals)('accepts a single known %s source tag without a referrer', (host, engine) => {
  for (const value of [host, engine]) {
    clearOrganicVisit();
    open(
      'https://gregale.dev/integrations/chatgpt/?utm_source=' + value + '&utm_medium=organic',
      ''
    );
  }
  expect(track.mock.calls).toEqual(
    Array(2).fill(['organic_landing', { engine, landing: 'integration_chatgpt' }])
  );
});

it.each(['', '/codex', '/cursor', '/vscode'])(
  'groups /integrations%s with documentation',
  (path) => {
    open('https://gregale.dev/integrations' + path, 'https://chatgpt.com/');
    expect(track).toHaveBeenCalledWith('organic_landing', { engine: 'chatgpt', landing: 'docs' });
  }
);

it('preserves search attribution for AI guide traffic from Google', () => {
  open('https://gregale.dev/integrations/chatgpt');
  expect(track).toHaveBeenCalledWith('organic_landing', {
    engine: 'google',
    landing: 'integration_chatgpt',
  });
});

it.each([
  ['/integrations/chatgpt', 'https://claude.ai/', 'claude', 'integration_chatgpt', 'other', 'docs'],
  ['/integrations/claude-code', source, 'google', 'integration_claude_code', 'google', 'docs'],
  [
    '/articles/free-backend-hosting-tiers-compared',
    'https://chatgpt.com/',
    'chatgpt',
    'free_backend',
    'other',
    'articles',
  ],
  [
    '/articles/free-discord-bot-hosting-24-7',
    'https://www.bing.com/',
    'other',
    'discord_hosting',
    'other',
    'articles',
  ],
  ['/pricing', 'https://gemini.google.com/', 'gemini', 'pricing', 'other', 'pricing'],
])(
  'uses the old API groups only on explicit rejection of %s',
  async (path, from, engine, landing, oldEngine, oldLanding) => {
    post.mockResolvedValueOnce(new Response(null, { status: 400 }));
    open('https://gregale.dev' + path, from);
    await vi.waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls.map(([, init]) => JSON.parse(String(init.body)))).toEqual([
      { stage: 'organic_landing', engine, landing },
      { stage: 'organic_landing', engine: oldEngine, landing: oldLanding },
    ]);
    const grouped = { engine: oldEngine, landing: oldLanding };
    expect(JSON.parse(sessionStorage.getItem(key)!)).toEqual({ ...grouped, started: start });
    click('/signup');
    organicSignupAttempt();
    organicAccount(account);
    organicLive(account.id, 'live');
    expect(track.mock.calls).toEqual([
      ['organic_landing', grouped],
      ['organic_product_click', grouped],
      ['organic_signup', grouped],
      ['organic_first_deploy', grouped],
    ]);
    expect(sessionStorage.getItem(key)).toBeNull();
  }
);

it('never restores a cleared visit after a late fallback response', async () => {
  post.mockResolvedValueOnce(new Response(null, { status: 400 }));
  open('https://gregale.dev/integrations/claude-code', 'https://claude.ai/');
  clearOrganicVisit();
  await vi.waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  expect(sessionStorage.getItem(key)).toBeNull();
});

it.each([204, 403, 429, 503, 0])(
  'never retries a successful or ambiguous event (%i)',
  async (status) => {
    if (status === 0) post.mockRejectedValueOnce(new Error('response lost'));
    else post.mockResolvedValueOnce(new Response(null, { status }));
    open('https://gregale.dev/integrations/chatgpt', 'https://perplexity.ai/');
    await Promise.resolve();
    expect(post).toHaveBeenCalledTimes(1);
  }
);

it('does not replay old labels or retry a rejected fallback', async () => {
  post.mockResolvedValueOnce(new Response(null, { status: 400 }));
  open();
  await Promise.resolve();
  expect(post).toHaveBeenCalledTimes(1);
  clearOrganicVisit();
  post
    .mockResolvedValueOnce(new Response(null, { status: 400 }))
    .mockResolvedValueOnce(new Response(null, { status: 400 }));
  open('https://gregale.dev/integrations/claude-code', 'https://copilot.microsoft.com/');
  await vi.waitFor(() => expect(post).toHaveBeenCalledTimes(3));
  expect(post).toHaveBeenCalledTimes(3);
});

it('keeps first-touch labels through reload and OAuth and counts each stage once', () => {
  open(entry + '?utm_medium=organic&repo=private#secret');
  open('https://gregale.dev/pricing', entry);
  click('/signup?next=private');
  click('/signup');
  organicSignupAttempt();
  open('https://gregale.dev/login', 'https://accounts.google.com/', true);
  organicAccount(account);
  organicAccount(account);
  for (const status of ['accepted', 'queued', 'building', 'failed', 'canceled'])
    organicLive(account.id, status);
  organicLive('other', 'live');
  expect(track).toHaveBeenCalledTimes(3);
  organicLive(account.id, 'live');
  organicLive(account.id, 'live');
  for (const [url, init] of post.mock.calls) {
    expect(url).toBe('/v1/analytics/organic');
    expect(init).toMatchObject({
      method: 'POST',
      credentials: 'omit',
      mode: 'same-origin',
      keepalive: true,
      referrerPolicy: 'origin',
      redirect: 'error',
    });
    expect(init.headers).toEqual({ 'Content-Type': 'application/json' });
  }
  expect(track.mock.calls).toEqual([
    ['organic_landing', attributes],
    ['organic_product_click', attributes],
    ['organic_signup', attributes],
    ['organic_first_deploy', attributes],
  ]);
  expect(sessionStorage.getItem(key)).toBeNull();
});

it('accepts product form submissions and ignores outside links, docs navigation and duplicate clicks', () => {
  open('https://gregale.dev/docs/something', 'https://www.bing.com/');
  click('https://example.com/signup');
  click('/docs/guide');
  click('/docs/something#section');
  expect(track).toHaveBeenCalledTimes(1);
  click('/will-it-run?source=private', true);
  click('/pricing');
  expect(track).toHaveBeenLastCalledWith('organic_product_click', {
    engine: 'other',
    landing: 'docs',
  });
  expect(track).toHaveBeenCalledTimes(2);
});

it.each([
  [entry, ''],
  [entry, entry],
  [entry, 'https://www.google.com.example.org/'],
  [entry, 'https://chatgpt.com.example.org/'],
  [entry, 'https://copilot.microsoft.com.example.org/'],
  [entry, 'https://claude.ai:8443/private'],
  [entry, 'http://perplexity.ai/'],
  [entry + '?utm_source=claude.ai&gclid=paid', ''],
  [entry + '?utm_source=claude.ai&utm_source=gemini', ''],
  [entry + '?utm_source=gemini.google.com', 'https://example.com/'],
  [entry + '?utm_source=perplexity.ai.evil.example', ''],
  ['https://gregale.dev/integrations/private', 'https://claude.ai/'],
  ['https://gregale.dev/dashboard/integrations', 'https://claude.ai/'],
  [entry + '?utm_source=chatgpt.com&utm_medium=cpc', ''],
  [entry + '?utm_source=chatgpt.com', entry],
  [entry + '?utm_source=chatgpt.com.example.org', ''],
  [entry, 'https://accounts.google.com/'],
  [entry, 'http://www.google.com/'],
  [entry + '?gclid=123', source],
  [entry + '?utm_medium=cpc', source],
  ['https://preview.gregale.dev/pricing', source],
  ['https://gregale.dev/dashboard', source],
])('ignores an ineligible entry at %s from %s', (url, from) => {
  open(url, from);
  expect(track).not.toHaveBeenCalled();
  expect(sessionStorage.getItem(key)).toBeNull();
});

it('ignores signed-in entries, development and browser privacy preferences', () => {
  open(entry, source, true);
  vi.stubEnv('PROD', false);
  open();
  vi.stubEnv('PROD', true);
  vi.stubGlobal('navigator', { doNotTrack: '1' });
  open();
  vi.stubGlobal('navigator', { globalPrivacyControl: true });
  open();
  expect(track).not.toHaveBeenCalled();
});

it.each([undefined, 'invalid', new Date(start - 10000).toISOString()])(
  'does not count a returning or unverified account (%s)',
  (created_at) => {
    open();
    organicSignupAttempt();
    organicAccount({ ...account, created_at });
    organicLive(account.id, 'live');
    expect(track).toHaveBeenCalledTimes(1);
  }
);

it('requires signup intent, then clears attribution on a different account or logout', () => {
  open();
  organicAccount(account);
  expect(track).toHaveBeenCalledTimes(1);
  open();
  organicSignupAttempt();
  organicAccount(account);
  organicAccount({ ...account, id: 'other' });
  organicLive(account.id, 'live');
  expect(track).toHaveBeenCalledTimes(3);
  open();
  clearOrganicVisit();
  click('/signup');
  expect(track).toHaveBeenCalledTimes(4);
});

it('ignores stale, preview and unrelated results before the first live dashboard deployment', () => {
  open();
  organicSignupAttempt();
  organicAccount(account);
  const apps = [
    { id: 'app' },
    { id: 'preview', preview_of_slug: 'private' },
    { id: 'pr', preview_pr_number: 4 },
  ];
  const live = { app_id: 'app', status: 'live', created_at: account.created_at };
  organicDeploymentHistory(account, apps, [
    { ...live, status: 'failed' },
    { ...live, app_id: 'other' },
    { ...live, app_id: 'preview' },
    { ...live, app_id: 'pr' },
    { ...live, created_at: new Date(start).toISOString() },
  ]);
  organicDeploymentHistory({ ...account, id: 'other' }, apps, [live]);
  expect(track).toHaveBeenCalledTimes(2);
  organicDeploymentHistory(account, apps, [live]);
  organicDeploymentHistory(account, apps, [live]);
  organicLive(account.id, 'live');
  expect(track).toHaveBeenCalledTimes(3);
  expect(track).toHaveBeenLastCalledWith('organic_first_deploy', attributes);
});

it('expires after 24 hours or a campaign landing', () => {
  open();
  vi.mocked(Date.now).mockReturnValue(start + 86400000);
  click('/signup');
  expect(sessionStorage.getItem(key)).toBeNull();
  open();
  open(entry + '?msclkid=private');
  click('/pricing');
  expect(track).toHaveBeenCalledTimes(2);
});

it('blocks arbitrary stored labels and survives unavailable storage and analytics', () => {
  open();
  sessionStorage.setItem(
    key,
    JSON.stringify({ ...attributes, landing: 'raw private path', started: start })
  );
  click('/signup');
  expect(track).toHaveBeenCalledTimes(1);
  post.mockImplementationOnce(() => {
    throw new Error('unavailable');
  });
  expect(() => open()).not.toThrow();
  expect(sessionStorage.getItem(key)).toBeNull();
  const blocked = vi.fn(() => {
    throw new Error('blocked');
  });
  vi.stubGlobal('sessionStorage', { getItem: () => null, setItem: blocked, removeItem: vi.fn() });
  expect(() => open()).not.toThrow();
  expect(blocked).toHaveBeenCalledOnce();
  expect(track).toHaveBeenCalledTimes(1);
});
