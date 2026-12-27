import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, unwrap } from './client';
import { retryPolicy } from './queries';

/**
 * One sandbox job and its output (faas `pkg/api/client_sandbox_jobs.go`).
 *
 * Sandboxes are not in `api/openapi.yaml` yet, so the typed client does not
 * know these calls. The types below hold only what the pages show;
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

export interface SavedSandboxJob {
  name: string;
  revision: number;
}

export interface SandboxJob {
  id: string;
  state: string;
  definition?: SavedSandboxJob;
  /** The stage, when a pipeline started the job. */
  workflow_step?: string;
  /** The job this one repeats. */
  rerun_of?: string;
  cancel_requested?: boolean;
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

interface CallInit {
  params: { path?: Record<string, string>; query?: Record<string, string | number> };
  headers?: Record<string, string>;
  body?: unknown;
}

function call<T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, init: CallInit) {
  const untyped = api as unknown as Record<
    typeof method,
    (path: string, init: CallInit) => Promise<{ data?: T; error?: unknown; response: Response }>
  >;
  return unwrap(untyped[method](path, init));
}

const get = <T>(path: string, init: CallInit) => call<T>('GET', path, init);

interface SandboxJobPage {
  items: SandboxJob[];
  next_before?: string;
}

/** What starts a saved job on GitHub (faas `pkg/api/client_sandbox_job_trigger.go`). */
export interface SandboxJobTrigger {
  repository: string;
  installation_id?: number;
  base_branches?: string[];
  push_branches?: string[];
  schedule?: {
    cron: string;
    timezone?: string;
    branch: string;
    next_run_at?: string;
    last_error?: string;
  };
  matrix?: Record<string, string[]>;
  /** The pipeline it runs instead of the job alone. */
  workflow?: string;
  /** Only a commit that changes matching files runs the job. */
  changes?: { include?: string[]; exclude?: string[] };
  /** Pull requests are tested as merged into their base branch. */
  merge_result?: boolean;
  skip_failure_email?: boolean;
  skip_pull_requests?: boolean;
}

export interface SandboxJobFilter {
  definition?: string;
  state?: string;
}

const PAGE = 25;
/** A list costs more to read than one job, so it follows more slowly. */
const LIST_POLL_MS = 15_000;

/** The account's jobs, newest first. */
export function useSandboxJobs(filter: SandboxJobFilter) {
  return useInfiniteQuery({
    queryKey: ['sandbox-jobs', filter.definition ?? '', filter.state ?? ''],
    initialPageParam: '',
    queryFn: ({ pageParam }) =>
      get<SandboxJobPage>('/v1/sandbox-jobs', {
        params: {
          query: {
            limit: PAGE,
            ...(filter.definition && { definition: filter.definition }),
            ...(filter.state && { state: filter.state }),
            ...(pageParam && { before: pageParam }),
          },
        },
      }),
    getNextPageParam: (last) => last.next_before || undefined,
    retry: retryPolicy,
    refetchInterval: (query) =>
      query.state.data?.pages.some((page) => page.items.some((job) => !sandboxJobDone(job)))
        ? LIST_POLL_MS
        : false,
  });
}

/** Saved jobs. A draft is a revision that waits for its activation. */
export function useSavedSandboxJobs() {
  return useQuery({
    queryKey: ['sandbox-job-definitions'],
    queryFn: () =>
      get<{ items: SavedSandboxJob[] | null; drafts?: SavedSandboxJob[] }>(
        '/v1/sandbox-job-definitions',
        { params: {} }
      ),
    retry: retryPolicy,
  });
}

async function readTrigger(name: string): Promise<SandboxJobTrigger | null> {
  try {
    return await get<SandboxJobTrigger>('/v1/sandbox-job-definitions/{name}/trigger', {
      params: { path: { name } },
    });
  } catch (error) {
    if (error instanceof ApiError && error.code === 'sandbox_job_trigger_not_found') return null;
    throw error;
  }
}

/** What starts one saved job, or null when nothing on GitHub does. */
export function useSandboxJobTrigger(name: string) {
  return useQuery({
    queryKey: ['sandbox-job-definitions', name, 'trigger'],
    queryFn: () => readTrigger(name),
    retry: retryPolicy,
  });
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

/** Forget what the pages read, so a write shows at once. */
function useJobsChanged() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: ['sandbox-jobs'] });
}

export interface SandboxJobRun {
  name: string;
  repository: string;
  ref?: string;
  installation_id?: number;
  /** A draft runs only by its number. */
  revision?: number;
}

/** Starts a saved job. The same key never starts it twice. */
export function useRunSavedSandboxJob() {
  const changed = useJobsChanged();
  return useMutation({
    retry: false,
    mutationFn: ({ key, run: { name, ...body } }: { key: string; run: SandboxJobRun }) =>
      call<SandboxJob>('POST', '/v1/sandbox-job-definitions/{name}/run', {
        params: { path: { name } },
        headers: { 'Idempotency-Key': key },
        body,
      }),
    onSuccess: changed,
  });
}

/** Starts a new job on the same commit. */
export function useRerunSandboxJob(id: string) {
  const changed = useJobsChanged();
  return useMutation({
    retry: false,
    mutationFn: (key: string) =>
      call<SandboxJob>('POST', '/v1/sandbox-jobs/{id}/rerun', {
        params: { path: { id } },
        headers: { 'Idempotency-Key': key },
      }),
    onSuccess: changed,
  });
}

export function useCancelSandboxJob(id: string) {
  const client = useQueryClient();
  const changed = useJobsChanged();
  return useMutation({
    retry: false,
    mutationFn: () =>
      call<SandboxJob>('POST', '/v1/sandbox-jobs/{id}/cancel', { params: { path: { id } } }),
    onSuccess: (job) => {
      client.setQueryData(['sandbox-job', id], job);
      return changed();
    },
  });
}

/**
 * Sets what starts a saved job, or removes it with null. PUT replaces the whole
 * trigger without a version check, so this reads it again first and refuses
 * when `unchanged` says that somebody else changed it.
 */
export function useSetSandboxJobTrigger(
  name: string,
  unchanged: (stored: SandboxJobTrigger | null) => boolean
) {
  const client = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async (trigger: SandboxJobTrigger | null) => {
      const path = '/v1/sandbox-job-definitions/{name}/trigger';
      const params = { path: { name } };
      if (!unchanged(await readTrigger(name))) {
        throw new Error(
          'Someone changed these settings after you opened them. Close this and open it again.'
        );
      }
      if (trigger) await call('PUT', path, { params, body: trigger });
      else await call('DELETE', path, { params });
    },
    // Also after a refusal, so the dialog opens with the new settings.
    onSettled: () =>
      client.invalidateQueries({ queryKey: ['sandbox-job-definitions', name, 'trigger'] }),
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
