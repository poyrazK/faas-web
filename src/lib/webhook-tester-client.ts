/**
 * Browser client for the webhook tester backend (`services/webhook-tester`),
 * plus the pure helpers the page uses to show and replay a captured request.
 */

export interface WebhookBin {
  id: string;
  /** Bearer key for reading the bin; stays in this browser. */
  key: string;
  status: number;
  expiresAt: string;
}

export interface BinSummary {
  id: string;
  status: number;
  createdAt: string;
  expiresAt: string;
  received: number;
  dropped: number;
}

export interface CapturedRequest {
  seq: number;
  receivedAt: string;
  method: string;
  path: string;
  headers: [string, string][];
  ip: string;
  size: number;
  body: string;
  bodyEncoding: 'utf8' | 'base64';
  bodyTruncated: boolean;
  bodyRejected: boolean;
}

export class WebhookTesterError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

async function failure(res: Response): Promise<WebhookTesterError> {
  let message = `The webhook tester answered ${res.status}.`;
  try {
    const body = (await res.json()) as { message?: unknown };
    if (typeof body.message === 'string') message = body.message;
  } catch {
    // keep the generic message
  }
  return new WebhookTesterError(message, res.status);
}

const auth = (bin: WebhookBin) => ({ authorization: `Bearer ${bin.key}` });

export function webhookUrl(api: string, id: string): string {
  return `${api}/h/${id}`;
}

export async function createBin(api: string, signal?: AbortSignal): Promise<WebhookBin> {
  const res = await fetch(`${api}/api/bins`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
    signal,
  });
  if (res.status !== 201) throw await failure(res);
  const body = (await res.json()) as BinSummary & { key: string };
  return { id: body.id, key: body.key, status: body.status, expiresAt: body.expiresAt };
}

/** Long-polls for requests after `after`; `undefined` means the bin is gone. */
export async function pollRequests(
  api: string,
  bin: WebhookBin,
  after: number,
  waitSeconds: number,
  signal?: AbortSignal
): Promise<{ bin: BinSummary; requests: CapturedRequest[] } | undefined> {
  const res = await fetch(`${api}/api/bins/${bin.id}/requests?after=${after}&wait=${waitSeconds}`, {
    headers: auth(bin),
    signal,
  });
  if (res.status === 404) return undefined;
  if (!res.ok) throw await failure(res);
  return (await res.json()) as { bin: BinSummary; requests: CapturedRequest[] };
}

export async function setBinStatus(
  api: string,
  bin: WebhookBin,
  status: number
): Promise<BinSummary> {
  const res = await fetch(`${api}/api/bins/${bin.id}`, {
    method: 'PATCH',
    headers: { ...auth(bin), 'content-type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw await failure(res);
  return (await res.json()) as BinSummary;
}

export async function deleteBin(api: string, bin: WebhookBin): Promise<void> {
  const res = await fetch(`${api}/api/bins/${bin.id}`, { method: 'DELETE', headers: auth(bin) });
  if (!res.ok && res.status !== 404) throw await failure(res);
}

/** The part of the captured path after `/h/<id>`, always starting with `/`. */
export function pathAfterBin(path: string, id: string): string {
  const prefix = `/h/${id}`;
  const rest = path.startsWith(prefix) ? path.slice(prefix.length) : path;
  if (!rest) return '/';
  return rest.startsWith('/') ? rest : `/${rest}`;
}

export function queryParams(path: string): [string, string][] {
  const at = path.indexOf('?');
  if (at < 0) return [];
  return [...new URLSearchParams(path.slice(at + 1))];
}

export function headerValue(request: CapturedRequest, name: string): string | undefined {
  const lower = name.toLowerCase();
  return request.headers.find(([key]) => key.toLowerCase() === lower)?.[1];
}

export type BodyView =
  | { kind: 'empty' }
  | { kind: 'json'; text: string }
  | { kind: 'form'; fields: [string, string][] }
  | { kind: 'text'; text: string }
  | { kind: 'binary'; base64: string };

export function bodyView(request: CapturedRequest): BodyView {
  if (request.bodyEncoding === 'base64') return { kind: 'binary', base64: request.body };
  if (!request.body) return { kind: 'empty' };
  const type = headerValue(request, 'content-type')?.toLowerCase() ?? '';
  if (!request.bodyTruncated && (type.includes('json') || /^\s*[[{]/.test(request.body))) {
    try {
      return { kind: 'json', text: JSON.stringify(JSON.parse(request.body), null, 2) };
    } catch {
      // not JSON after all
    }
  }
  if (type.startsWith('application/x-www-form-urlencoded') && !request.bodyTruncated) {
    return { kind: 'form', fields: [...new URLSearchParams(request.body)] };
  }
  return { kind: 'text', text: request.body };
}

export function shellQuote(value: string): string {
  return `'${value.replaceAll("'", `'\\''`)}'`;
}

/** Headers curl sets itself, or that only describe the hop to the tester. */
const NOT_REPLAYED = new Set([
  'host',
  'content-length',
  'connection',
  'keep-alive',
  'transfer-encoding',
  'te',
  'trailer',
  'upgrade',
  'expect',
  'accept-encoding',
]);

/**
 * A curl command that sends the captured request to `target` (for example
 * `http://localhost:3000`). `complete` is false when the stored body was cut
 * short or refused, so the replay would not carry the original body.
 */
export function curlCommand(
  request: CapturedRequest,
  binId: string,
  target: string
): { command: string; complete: boolean } {
  const url = target.replace(/\/+$/, '') + pathAfterBin(request.path, binId);
  const parts = ['curl'];
  if (request.method === 'HEAD') parts.push('-I');
  else if (request.method !== 'GET' || request.body) parts.push('-X', request.method);
  parts.push(shellQuote(url));
  for (const [name, value] of request.headers) {
    if (!NOT_REPLAYED.has(name.toLowerCase())) parts.push('-H', shellQuote(`${name}: ${value}`));
  }
  const complete = !request.bodyTruncated && !request.bodyRejected;
  if (request.body && request.bodyEncoding === 'base64') {
    parts.push('--data-binary', '@-');
    return {
      command: `printf %s ${shellQuote(request.body)} | base64 --decode | ${parts.join(' ')}`,
      complete,
    };
  }
  if (request.body) parts.push('--data-binary', shellQuote(request.body));
  return { command: parts.join(' '), complete };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
