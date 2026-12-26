import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from './client';
import { retryPolicy } from './queries';

/**
 * One sandbox job and its output (faas `pkg/api/client_sandbox_jobs.go`).
 *
 * Sandboxes are not in `api/openapi.yaml` yet, so the typed client does not
 * know these two reads. The types below hold only what the job page shows;
 * replace them with `components['schemas']` when the contract has them.
 */
export interface SandboxJobStep {
  name: string;
  state: string;
  attempts?: number;
  duration_ms?: number;
  exit_code?: number;
  signal?: number;
}

export interface SandboxJob {
  id: string;
  state: string;
  definition?: { name: string; revision: number };
  matrix?: Record<string, string>;
  repository?: string;
  checkout?: { commit_sha: string; ref: string };
  steps?: SandboxJobStep[];
  exit_code?: number;
  signal?: number;
  failure?: { message: string; next_action: string };
  created_at: string;
  updated_at: string;
}

interface LogPage {
  stdout: string | null;
  stderr: string | null;
  stdout_offset: number;
  stderr_offset: number;
  truncated?: boolean;
  done: boolean;
}

/** The output read so far. Bytes, because a page can end inside a character. */
export interface SandboxJobLog {
  stdout: Uint8Array;
  stderr: Uint8Array;
  truncated: boolean;
  done: boolean;
}

interface ReadInit {
  params: { path: { id: string }; query?: Record<string, string | number> };
}

function get<T>(path: string, init: ReadInit) {
  const untyped = api as unknown as {
    GET: (
      path: string,
      init: ReadInit
    ) => Promise<{ data?: T; error?: unknown; response: Response }>;
  };
  return unwrap(untyped.GET(path, init));
}

const POLL_MS = 3_000;
/** More than the output a job keeps, so a server that never ends stops us. */
const MAX_LOG_PAGES = 200;

export function sandboxJobDone(job: SandboxJob): boolean {
  return ['succeeded', 'failed', 'cancelled'].includes(job.state);
}

export function useSandboxJob(id: string) {
  return useQuery({
    queryKey: ['sandbox-job', id],
    queryFn: () => get<SandboxJob>('/v1/sandbox-jobs/{id}', { params: { path: { id } } }),
    retry: retryPolicy,
    refetchInterval: (query) =>
      query.state.data && !sandboxJobDone(query.state.data) ? POLL_MS : false,
  });
}

/** Reads one step's output, or the whole job's when it has no steps, and follows it. */
export function useSandboxJobLog(id: string, step: string | undefined, enabled: boolean) {
  const client = useQueryClient();
  const queryKey = ['sandbox-job', id, 'log', step ?? ''];
  return useQuery({
    queryKey,
    enabled,
    retry: retryPolicy,
    queryFn: () => readLog(id, step, client.getQueryData<SandboxJobLog>(queryKey)),
    refetchInterval: (query) => (query.state.data && !query.state.data.done ? POLL_MS : false),
  });
}

async function readLog(
  id: string,
  step: string | undefined,
  previous: SandboxJobLog | undefined
): Promise<SandboxJobLog> {
  const stdout = [previous?.stdout ?? new Uint8Array()];
  const stderr = [previous?.stderr ?? new Uint8Array()];
  const offsets = { stdout_offset: stdout[0].length, stderr_offset: stderr[0].length };
  let truncated = false;
  let done = false;
  for (let page = 0; page < MAX_LOG_PAGES && !done; page++) {
    const next = await get<LogPage>('/v1/sandbox-jobs/{id}/logs', {
      params: { path: { id }, query: step === undefined ? { ...offsets } : { ...offsets, step } },
    });
    const [out, err] = [decodeBase64(next.stdout), decodeBase64(next.stderr)];
    truncated = Boolean(next.truncated);
    done = next.done;
    if (out.length + err.length === 0) break; // Nothing new yet.
    stdout.push(out);
    stderr.push(err);
    offsets.stdout_offset = next.stdout_offset;
    offsets.stderr_offset = next.stderr_offset;
  }
  return { stdout: join(stdout), stderr: join(stderr), truncated, done };
}

function decodeBase64(value: string | null): Uint8Array {
  return value ? Uint8Array.from(atob(value), (c) => c.charCodeAt(0)) : new Uint8Array();
}

function join(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

// Colours and cursor moves, which a browser would print as text.
// eslint-disable-next-line no-control-regex
const TERMINAL_CODES = /\u001b(?:\[[0-?]*[ -/]*[@-~]|\][^\u0007\u001b]*(?:\u0007|\u001b\\))/g;

export function logText(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes).replace(TERMINAL_CODES, '').replace(/\r\n/g, '\n');
}
