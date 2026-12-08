import { useMemo, useState, useEffect, useRef } from 'react';
import { Link } from '@tanstack/react-router';
import { Clock, EditPencil, Play, Plus, Trash } from 'iconoir-react';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { FIELD, useFormValidation, Select } from '@/components/ui/field';
import { Switch } from '@/components/ui/switch';
import { Modal } from '@/components/ui/modal';
import { Timestamp } from '@/components/ui/timestamp';
import { InlinePhase, PageHeader, queryPhase } from '@/components/dashboard/primitives';
import { Pill, ResourceTable, type Column } from '@/components/dashboard/resource-table';
import { useToast } from '@/components/ui/toast';
import { useConfirm } from '@/components/ui/confirm';
import {
  useApps,
  useCreateCron,
  useCronRuns,
  useCrons,
  useDeleteCron,
  useRunCron,
  useUpdateCron,
  useFireNowRequest,
} from '@/lib/api/queries';
import { slugIndex } from '@/lib/api/adapters';
import { inScope } from '@/lib/project-scope';
import { useEnvironmentScope } from '@/lib/environment-scope';
import { EnvironmentNote } from './environment-values-gate';
import { scopedIn, useScopeGate } from './scope-gate';
import type { components } from '@/lib/api/schema';
import { errorMessage } from '@/lib/api/errors';
import { formatRelative } from '@/lib/mock-data';
import type { JobsSelectionProps } from './jobs-search';
import { CancelCronRunButton, CronOccurrences } from './cron-occurrences';
import { CronExecutionReceipt } from './cron-execution-receipt';
import {
  occurrenceRunId,
  sameCronReceiptId,
  useCronReceiptOccurrence,
} from '@/lib/api/cron-receipt';
import { Tabs, tabId } from './tabs';
import { ScheduleField, useScheduleClock } from './schedule-field';
import { EditCronDialog } from './cron-edit-dialog';
import {
  cronScheduleError,
  OverlapField,
  overlapPolicy,
  TimezoneField,
  type Overlap,
} from './cron-fields';
import { describeCronSchedule, formatCronTime, upcomingCronRuns } from '@/lib/cron-schedule';

/**
 * Scheduled requests into an app.
 *
 * This page could delete a cron and fire one by hand, and that was all: no
 * way to create one, no way to pause one (the State column showed a pill
 * nothing could change), and no way to see whether the last run worked —
 * `useCronRuns` had been written and imported nowhere.
 */

interface CronRow {
  id: string;
  app: string;
  schedule: string;
  /** The HTTP path, or `$ argv…` for a command cron, which has no path. */
  target: string;
  /** Command crons run app tasks, which can be cancelled; HTTP runs cannot. */
  command: boolean;
  suspended: boolean;
  enabled: boolean;
  lastFiredAt: string | null;
  description: string;
  nextRunAt: string | null;
  timezone: string;
  /** The API row, for the edit dialog to prefill from. */
  source: components['schemas']['CronResponse'];
}

/**
 * Whether a cron runs in `environment`. A cron's environment is fixed when it
 * is created; omitted (or `production`) is the app's production environment.
 */
export function cronInEnvironment(cron: { environment?: string }, environment: string): boolean {
  return (cron.environment || 'production') === environment;
}

function formatWhen(value: string | null | undefined): string {
  if (!value) return 'Never';
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? 'Never' : formatRelative(ms);
}

const OUTCOME_COLOR: Record<string, string | undefined> = {
  success: 'var(--status-good)',
  failed: 'var(--status-critical)',
  timeout: 'var(--status-serious)',
  dead_letter: 'var(--status-critical)',
  running: 'var(--status-warning)',
};

/** The last runs of one cron — outcome, duration, and the error if any. */
function RunHistory({
  cron,
  onClose,
  search,
  onSelection,
}: { cron: CronRow; onClose: () => void } & JobsSelectionProps) {
  const [view, setView] = useState<'runs' | 'occurrences'>('runs');
  const manualQuery = useFireNowRequest(search.cronRequest ?? '');
  const manualRecord = manualQuery.error ? undefined : manualQuery.data;
  const manualRunId = cron.command ? manualRecord?.task_id : manualRecord?.invocation_id;
  // A URL may contain valid identifiers for two different crons. Never show
  // a manual request until both its request ID and its own cron match.
  const manual =
    manualRecord &&
    sameCronReceiptId(manualRecord.request_id, search.cronRequest) &&
    sameCronReceiptId(manualRecord.cron_id, cron.id) &&
    (!search.execution || sameCronReceiptId(manualRunId, search.execution))
      ? manualRecord
      : undefined;
  const occurrenceQuery = useCronReceiptOccurrence(
    view === 'runs' && !search.cronRequest ? cron.id : '',
    { occurrenceId: search.cronOccurrence, runId: search.execution }
  );
  const occurrence = occurrenceQuery.error ? undefined : occurrenceQuery.data;
  const executionId = search.cronRequest
    ? manual
      ? (manualRunId ?? undefined)
      : undefined
    : search.cronOccurrence
      ? occurrence
        ? occurrenceRunId(occurrence)
        : undefined
      : search.execution;
  const runs = useCronRuns(cron.id, executionId);
  const execution = runs.error
    ? undefined
    : runs.data?.runs.find((run) => sameCronReceiptId(run.id, executionId));
  const selectionError = search.cronRequest
    ? manualQuery.error || (!manualQuery.isPending && !manual)
    : search.cronOccurrence
      ? occurrenceQuery.error || (!occurrenceQuery.isPending && !occurrence)
      : search.execution && runs.data && !runs.error && !execution;
  const receiptLoading = search.cronRequest ? manualQuery.isPending : occurrenceQuery.isPending;
  const runsPhase = queryPhase({
    error: runs.error,
    loading: runs.isPending,
    isEmpty: (runs.data?.runs ?? []).length === 0,
  });
  return (
    <Modal open onClose={onClose} title={`${cron.schedule} → ${cron.target}`} width="max-w-2xl">
      <Tabs
        label="Cron history"
        value={view}
        options={[
          { key: 'runs', label: 'Runs' },
          { key: 'occurrences', label: 'Occurrences' },
        ]}
        onChange={setView}
        panelId="cron-history"
        className="mb-4"
      />
      {view === 'occurrences' ? (
        <div id="cron-history" role="tabpanel" aria-labelledby={tabId('cron-history', view)}>
          <CronOccurrences
            cron={cron}
            onOpenRun={(execution) => {
              setView('runs');
              onSelection({ execution, cronOccurrence: undefined, cronRequest: undefined });
            }}
            onOpenOccurrence={(cronOccurrence, execution) => {
              setView('runs');
              onSelection({ execution, cronOccurrence, cronRequest: undefined });
            }}
          />
        </div>
      ) : (
        <div id="cron-history" role="tabpanel" aria-labelledby={tabId('cron-history', view)}>
          {selectionError && (
            <p role="status" className="mb-3 text-sm text-muted-foreground">
              {search.cronRequest || search.cronOccurrence
                ? 'This receipt could not be verified for this cron.'
                : 'Execution not found'}
            </p>
          )}
          {!selectionError && (execution || manual || (search.cronOccurrence && occurrence)) && (
            <CronExecutionReceipt
              cronId={cron.id}
              appId={cron.source.app_id}
              command={cron.command}
              runId={executionId}
              run={execution}
              occurrence={occurrence}
              manual={manual}
              loading={receiptLoading}
            />
          )}
          {!selectionError && (search.cronOccurrence || search.cronRequest) && receiptLoading && (
            <p role="status" className="text-sm text-muted-foreground">
              Reading receipt…
            </p>
          )}
          {runsPhase !== 'ready' ? (
            <InlinePhase
              phase={runsPhase}
              error={runs.error}
              loadingMessage="Loading runs…"
              emptyMessage="This cron has not run yet."
              onRetry={() => void runs.refetch()}
            />
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {(runs.data?.runs ?? []).map((r) => (
                <li
                  key={r.id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-sm"
                >
                  <button
                    type="button"
                    aria-pressed={sameCronReceiptId(executionId, r.id)}
                    onClick={() =>
                      onSelection({
                        execution: sameCronReceiptId(executionId, r.id) ? undefined : r.id,
                        cronOccurrence: undefined,
                        cronRequest: undefined,
                      })
                    }
                    className="font-mono text-xs hover:underline"
                  >
                    Execution {r.id}
                  </button>
                  <Pill label={r.outcome} color={OUTCOME_COLOR[r.outcome]} />
                  <Timestamp value={r.started_at} className="text-xs text-muted-foreground" />
                  <span className="font-mono text-xs [font-variant-numeric:tabular-nums]">
                    {r.duration_ms != null ? `${(r.duration_ms / 1000).toFixed(1)}s` : '—'}
                  </span>
                  {r.attempts > 1 && (
                    <span className="text-xs text-muted-foreground">{r.attempts} attempts</span>
                  )}
                  {r.error && (
                    <span className="font-mono text-xs text-muted-foreground">{r.error}</span>
                  )}
                  {cron.command && r.outcome === 'running' && (
                    <span className="ml-auto">
                      <CancelCronRunButton cronId={cron.id} runId={r.task_id ?? r.id} />
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Modal>
  );
}

export function ScheduledRequestsBody({ search, onSelection }: JobsSelectionProps) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const { data, isPending, error, refetch } = useCrons();
  const appQuery = useApps();
  const gate = useScopeGate();
  const { scope } = gate;
  // Inside a project, a new schedule can target only the project's apps.
  const apps = useMemo(
    () => (appQuery.data ? inScope(appQuery.data, scope, (app) => app.slug) : undefined),
    [appQuery.data, scope]
  );
  // A cron is placed by its app's slug, so a scoped list waits for the app
  // list and project membership rather than showing every cron first.
  const scopeLoading = Boolean(scope.project) && (gate.pending || appQuery.isPending);
  const appsPending = appQuery.isPending || (Boolean(scope.project) && gate.pending);
  const scopeError = scope.project ? (gate.error ?? appQuery.error ?? undefined) : undefined;
  const runCron = useRunCron();
  const deleteCron = useDeleteCron();
  const updateCron = useUpdateCron();
  const createCron = useCreateCron();
  // Inside a project the page follows the top bar's environment: it lists
  // that environment's crons and creates new ones there. A protected stage is
  // read-only. Outside a project nothing changes.
  const env = useEnvironmentScope();
  const staged = env.applies && env.environment !== 'production';
  // Fails closed: until the list says this stage isn't protected (or if it
  // can't be read), no write control shows. faas doesn't check protection on
  // cron writes, so the console is the only guard.
  const readOnly =
    staged &&
    (env.choices === null ||
      Boolean(env.choices.find((choice) => choice.slug === env.environment)?.protected));

  // A dialog belongs to the environment it was opened in: switching the top
  // bar, or the stage turning protected, closes it rather than letting its
  // submit write somewhere the page no longer shows. faas doesn't check
  // protection on cron writes, so the console is the only guard.
  const here = env.applies ? env.environment : '';
  const [creatingIn, setCreatingIn] = useState<string | null>(null);
  const creating = creatingIn === here && !readOnly;
  const setCreating = (open: boolean) => setCreatingIn(open ? here : null);
  const [editingIn, setEditingIn] = useState<string | null>(null);
  const [creationError, setCreationError] = useState<string | null>(null);
  const [appId, setAppId] = useState('');
  const [schedule, setSchedule] = useState('');
  const scheduleInput = useRef<HTMLInputElement>(null);
  const [path, setPath] = useState('/');
  const [timezone, setTimezone] = useState('UTC');
  const [overlap, setOverlap] = useState<Overlap>('allow');
  const [editingId, setEditingId] = useState<string | null>(null);
  const validation = useFormValidation<'schedule'>();

  const targetApp = apps?.find((app) => app.id === appId)?.id || apps?.[0]?.id || '';
  const now = useScheduleClock();
  const scheduleError = cronScheduleError(schedule, now);
  const shownScheduleError = validation.submitAttempted ? scheduleError : undefined;

  useEffect(() => {
    if (!creating) return;
    const frame = requestAnimationFrame(() => scheduleInput.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [creating]);

  const closeCreation = () => {
    if (createCron.isPending) return;
    setCreating(false);
    setSchedule('');
    setPath('/');
    setTimezone('UTC');
    setOverlap('allow');
    setCreationError(null);
    validation.resetValidation();
  };

  const rows = useMemo<CronRow[]>(() => {
    const bySlug = slugIndex(appQuery.data ?? []);
    const all = (data ?? []).map((c) => ({
      id: c.id,
      app: bySlug.get(c.app_id) ?? c.app_id,
      schedule: c.schedule,
      target: c.path ?? (c.command?.length ? `$ ${c.command.join(' ')}` : '—'),
      command: c.kind === 'command',
      suspended: Boolean(c.suspended_reason),
      enabled: c.enabled,
      lastFiredAt: c.last_fired_at ?? null,
      timezone: c.timezone || 'UTC',
      source: c,
      description: describeCronSchedule(c.schedule).replace(/\bUTC\b/g, c.timezone || 'UTC'),
      nextRunAt:
        c.enabled && (!c.timezone || c.timezone === 'UTC')
          ? (upcomingCronRuns(c.schedule, new Date(now), 1)?.[0]?.toISOString() ?? null)
          : null,
    }));
    const scoped = inScope(all, scope, (row) => row.app);
    return env.applies
      ? scoped.filter((row) => cronInEnvironment(row.source, env.environment))
      : scoped;
  }, [data, appQuery.data, scope, now, env.applies, env.environment]);
  const history = rows.find((cron) => cron.id === search.schedule) ?? null;
  const editing =
    editingIn === here && !readOnly ? (rows.find((cron) => cron.id === editingId) ?? null) : null;

  const setEnabled = (c: CronRow, enabled: boolean) =>
    void updateCron
      .mutateAsync({ id: c.id, enabled })
      .then(() => toast({ kind: 'success', title: enabled ? 'Cron resumed' : 'Cron paused' }))
      .catch((err: unknown) => toast({ kind: 'error', title: 'Could not update', error: err }));

  const columns: Column<CronRow>[] = [
    {
      key: 'schedule',
      label: 'Schedule',
      render: (c) => (
        <div className="flex flex-col gap-1">
          <span className="text-sm">{c.description}</span>
          <span className="text-xs text-muted-foreground">
            <code>{c.schedule}</code> · {c.timezone}
          </span>
        </div>
      ),
    },
    {
      key: 'app',
      label: 'App',
      priority: 'secondary',
      render: (c) => <span className="font-mono text-xs text-muted-foreground">{c.app}</span>,
    },
    {
      key: 'target',
      label: 'Target',
      priority: 'secondary',
      render: (c) => <span className="font-mono text-xs text-muted-foreground">{c.target}</span>,
    },
    {
      key: 'enabled',
      label: 'Enabled',
      width: 'w-24',
      render: (c) =>
        readOnly ? (
          <span className="text-xs text-muted-foreground">{c.enabled ? 'On' : 'Paused'}</span>
        ) : (
          <Switch
            size="sm"
            checked={c.enabled}
            onCheckedChange={(on) => setEnabled(c, on)}
            aria-label={`${c.enabled ? 'Pause' : 'Resume'} ${c.schedule}`}
            className="data-[state=checked]:bg-brand"
          />
        ),
    },
    {
      key: 'nextRunAt',
      label: 'Next scheduled',
      priority: 'secondary',
      render: (c) =>
        c.enabled ? (
          c.timezone !== 'UTC' ? (
            <span
              className="text-xs text-muted-foreground"
              title={`Next-run previews are available for UTC schedules. This schedule uses ${c.timezone}.`}
            >
              Preview unavailable
            </span>
          ) : c.nextRunAt ? (
            <time className="text-xs text-muted-foreground" dateTime={c.nextRunAt}>
              {formatCronTime(new Date(c.nextRunAt))}
            </time>
          ) : (
            <span className="text-xs text-muted-foreground">No upcoming run</span>
          )
        ) : (
          <span className="text-xs text-muted-foreground">Paused</span>
        ),
    },
    {
      key: 'lastFiredAt',
      label: 'Last fired',
      priority: 'secondary',
      numeric: true,
      render: (c) => (
        <span className="text-xs text-muted-foreground">{formatWhen(c.lastFiredAt)}</span>
      ),
    },
    {
      key: 'id',
      label: '',
      width: 'w-36',
      render: (c) => (
        <span className="flex items-center gap-3">
          {!readOnly && (
            <IconButton
              type="button"
              aria-label={`Edit scheduled request ${c.schedule}`}
              onClick={() => {
                setEditingId(c.id);
                setEditingIn(here);
              }}
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              <EditPencil className="h-3.5 w-3.5" />
            </IconButton>
          )}
          <IconButton
            type="button"
            aria-label={`Run history for ${c.schedule}`}
            onClick={() =>
              onSelection({
                schedule: c.id,
                execution: undefined,
                cronOccurrence: undefined,
                cronRequest: undefined,
              })
            }
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            <Clock className="h-3.5 w-3.5" />
          </IconButton>
          {!readOnly && (
            <>
              <IconButton
                type="button"
                aria-label={`Run ${c.schedule} now`}
                onClick={() => {
                  void runCron
                    .mutateAsync(c.id)
                    .then((fired) => {
                      toast({
                        kind: 'success',
                        title: 'Run now queued',
                        description: 'Follow the request in its receipt.',
                      });
                      onSelection({
                        schedule: c.id,
                        execution: undefined,
                        cronOccurrence: undefined,
                        cronRequest: fired.request_id,
                      });
                    })
                    .catch((err: unknown) =>
                      toast({ kind: 'error', title: 'Could not fire', error: err })
                    );
                }}
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                <Play className="h-3.5 w-3.5" />
              </IconButton>
              <IconButton
                type="button"
                aria-label={`Delete cron ${c.id}`}
                onClick={async () => {
                  if (
                    !(await confirm({
                      title: 'Delete this cron?',
                      description: `${c.schedule} → ${c.target} stops firing. This cannot be undone.`,
                      confirmLabel: 'Delete cron',
                      destructive: true,
                    }))
                  )
                    return;
                  void deleteCron
                    .mutateAsync(c.id)
                    .then(() => toast({ kind: 'success', title: 'Cron deleted' }))
                    .catch((err: unknown) =>
                      toast({
                        kind: 'error',
                        title: 'Could not delete',
                        error: err,
                      })
                    );
                }}
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                <Trash className="h-3.5 w-3.5" />
              </IconButton>
            </>
          )}
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Scheduled requests"
        help="Firing one by hand does not change its schedule."
        actions={
          readOnly ? undefined : (
            <Button type="button" onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" />
              New scheduled request
            </Button>
          )
        }
      />
      {staged && (
        <EnvironmentNote
          name={env.name}
          readOnly={readOnly}
          lead={`Showing ${env.name}’s scheduled requests.`}
        />
      )}
      {search.schedule && data && !scopeLoading && !history && (
        <p role="status">Scheduled request not found</p>
      )}

      {creating && (
        <Modal
          open
          onClose={closeCreation}
          title="New scheduled request"
          description="Sends an HTTP GET to an app on a schedule."
          placement="right"
          width="sm:max-w-[560px]"
        >
          <form
            noValidate
            className="flex flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (
                readOnly ||
                !validation.validate({ schedule: scheduleError }, e.currentTarget) ||
                !targetApp ||
                appsPending ||
                appQuery.error ||
                createCron.isPending
              )
                return;
              setCreationError(null);
              void createCron
                .mutateAsync({
                  app_id: targetApp,
                  schedule: schedule.trim(),
                  path: path.trim() || '/',
                  // A cron's environment is fixed at creation; production is
                  // the default, so it is sent only for another environment.
                  ...(staged ? { environment: env.environment } : {}),
                  // Defaults are left out so the API's own defaults apply.
                  ...(timezone.trim() && timezone.trim() !== 'UTC'
                    ? { timezone: timezone.trim() }
                    : {}),
                  // `allow` is the API default, so only a stricter choice is sent.
                  ...(overlap !== 'allow' ? { schedule_policy: overlapPolicy({}, overlap) } : {}),
                })
                .then((c) => {
                  setCreating(false);
                  setSchedule('');
                  setPath('/');
                  setTimezone('UTC');
                  setOverlap('allow');
                  validation.resetValidation();
                  toast({
                    kind: 'success',
                    title: 'Scheduled request created',
                    description: `${c.schedule} → ${c.path ?? path}`,
                  });
                })
                .catch((err: unknown) => setCreationError(errorMessage(err)));
            }}
          >
            <div className="space-y-5 p-1">
              <fieldset disabled={createCron.isPending} className="space-y-5">
                <label className="flex flex-col gap-1.5">
                  <span className="label-mono text-muted-foreground">App</span>
                  <Select
                    value={targetApp}
                    onChange={(e) => setAppId(e.target.value)}
                    className={`${FIELD} w-full`}
                    disabled={!targetApp || appsPending || Boolean(appQuery.error)}
                  >
                    {!targetApp && <option value="">Select an app</option>}
                    {(apps ?? []).map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.slug}
                      </option>
                    ))}
                  </Select>
                </label>
                <ScheduleField
                  value={schedule}
                  onChange={setSchedule}
                  inputRef={scheduleInput}
                  error={shownScheduleError}
                  timezone={timezone}
                />
                <TimezoneField value={timezone} onChange={setTimezone} />
                <label className="flex flex-col gap-1.5">
                  <span className="label-mono text-muted-foreground">Path</span>
                  <input
                    value={path}
                    onChange={(e) => setPath(e.target.value)}
                    placeholder="/run"
                    spellCheck={false}
                    className={`${FIELD} w-full font-mono`}
                  />
                </label>
                <p className="-mt-3 text-xs text-muted-foreground">
                  The request runs against this path on your app. Leave / to use its root.
                </p>
                <OverlapField value={overlap} onChange={setOverlap} />
              </fieldset>
              {creationError && (
                <p role="alert" className="text-sm" style={{ color: 'var(--status-critical)' }}>
                  {creationError}
                </p>
              )}
              {!appsPending && !appQuery.error && !targetApp && (
                <p className="text-sm text-muted-foreground">
                  Create an app before scheduling requests.{' '}
                  <Link to="/dashboard/apps/new" className="underline underline-offset-4">
                    Create an app
                  </Link>
                </p>
              )}
              {(appsPending || appQuery.error) && (
                <div className="mt-3">
                  <InlinePhase
                    phase={queryPhase({ loading: appsPending, error: appQuery.error })}
                    loadingMessage="Loading apps…"
                    error={appQuery.error}
                    onRetry={() => void appQuery.refetch()}
                  />
                </div>
              )}
            </div>
            {/* The modal body is what scrolls, and the footer sticks to its
                bottom: a nested max-height guessed at the header's height, so a
                description that wrapped to a third line on a phone pushed the
                buttons out of the panel. */}
            <footer className="sticky -bottom-4 -mx-5 -mb-4 flex justify-end gap-2 border-t border-border bg-popover px-5 py-3.5">
              <Button
                type="button"
                variant="ghost"
                disabled={createCron.isPending}
                onClick={closeCreation}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!targetApp || appsPending || Boolean(appQuery.error)}
                busy={createCron.isPending}
                aria-label="Create scheduled request"
              >
                Create scheduled request
              </Button>
            </footer>
          </form>
        </Modal>
      )}

      <ResourceTable
        rows={rows}
        columns={columns}
        initialSort={{ key: 'schedule', dir: 'asc' }}
        searchKeys={rows.length ? ['schedule', 'description', 'target', 'app'] : undefined}
        searchPlaceholder="Filter by schedule, app, or path…"
        emptyMessage={
          scope.project
            ? `No scheduled requests ${scopedIn(scope)} yet.`
            : 'No scheduled requests yet.'
        }
        emptyAction={
          readOnly || appsPending || appQuery.error ? undefined : targetApp ? (
            <Button size="sm" onClick={() => setCreating(true)}>
              Create your first scheduled request
            </Button>
          ) : (
            <Link to="/dashboard/apps/new" className="text-sm underline underline-offset-4">
              Create an app
            </Link>
          )
        }
        minWidth="min-w-[960px]"
        loading={isPending || (!error && !scopeError && scopeLoading)}
        error={error ?? scopeError}
        onRetry={() => {
          if (gate.error) gate.retry();
          if (appQuery.error) void appQuery.refetch();
          void refetch();
        }}
      />

      {editing && (
        <EditCronDialog
          cron={editing.source}
          target={editing.target}
          onClose={() => setEditingId(null)}
        />
      )}

      {history && (
        <RunHistory
          key={history.id}
          cron={history}
          search={search}
          onSelection={onSelection}
          onClose={() =>
            onSelection({
              schedule: undefined,
              execution: undefined,
              cronOccurrence: undefined,
              cronRequest: undefined,
            })
          }
        />
      )}
    </div>
  );
}
