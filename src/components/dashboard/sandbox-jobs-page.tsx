import { useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { Timestamp } from '@/components/ui/timestamp';
import {
  useSandboxJobs,
  useSandboxJobTrigger,
  useSavedSandboxJobs,
  type SandboxJob,
  type SandboxJobFilter,
  type SandboxJobTrigger,
  type SavedSandboxJob,
} from '@/lib/api/sandbox-jobs';
import { describeCron, parseCron } from '@/lib/cron-explain';
import { ToneLabel } from './agents/agent-bits';
import { CliCommand } from './cli-command';
import { RunSandboxJobDialog, SandboxJobTriggerDialog } from './sandbox-job-dialogs';
import { InlinePhase, PageHeader, Panel, queryPhase } from './primitives';
import { jobAnswer } from './sandbox-job-page';
import { SegmentedControl } from './tabs';

const LINK = 'text-brand underline underline-offset-4';
/** Each row reads its own trigger, so the list opens with a few. */
const SAVED_ROWS = 10;

const STATES = [
  { key: '', label: 'All' },
  { key: 'failed', label: 'Failed' },
  { key: 'succeeded', label: 'Passed' },
  { key: 'cancelled', label: 'Cancelled' },
];

/** Why a due run did not start, in the words of the failure email (faas `job_failure_email.go`). */
const SCHEDULE_ERRORS: Record<string, string> = {
  branch_deleted: 'the branch does not exist',
  github_unavailable: 'Gregale could not read the branch from GitHub',
  missed: 'Gregale missed the scheduled time',
  account_inactive: 'the account cannot start jobs at the moment',
  SandboxJobPullRequestRunsWaitingMax: 'too many runs were waiting to start',
};

function branches(names: string[]): string {
  return names.length > 3 ? `${names.length} branches` : names.join(', ');
}

/** What starts the job, one line for each way. */
export function triggerLines(trigger: SandboxJobTrigger): string[] {
  const lines: string[] = [];
  if (!trigger.skip_pull_requests) {
    const base = trigger.base_branches ?? [];
    lines.push(base.length > 0 ? `Pull requests into ${branches(base)}` : 'Every pull request');
  }
  if (trigger.push_branches?.length) lines.push(`Pushes to ${branches(trigger.push_branches)}`);
  if (trigger.schedule) {
    const { cron, timezone, branch } = trigger.schedule;
    const parsed = parseCron(cron);
    const when = parsed.ok ? describeCron(parsed.cron) : cron;
    lines.push(
      `Schedule on ${branch}: ${when[0].toLowerCase()}${when.slice(1)} (${timezone || 'UTC'})`
    );
  }
  return lines;
}

function Trigger({ name }: { name: string }) {
  const query = useSandboxJobTrigger(name);
  const phase = queryPhase({
    error: query.data === undefined ? query.error : undefined,
    loading: query.isPending,
    isEmpty: query.data === null,
  });
  if (phase !== 'ready' || !query.data) {
    return (
      <InlinePhase
        phase={phase}
        error={query.error}
        emptyMessage="Starts only from the CLI or the API."
        onRetry={() => void query.refetch()}
      />
    );
  }
  const trigger = query.data;
  const jobs = Object.values(trigger.matrix ?? {}).reduce((n, values) => n * values.length, 1);
  return (
    <div className="flex flex-col gap-0.5 text-sm text-muted-foreground">
      <p>{trigger.repository}</p>
      {triggerLines(trigger).map((line) => (
        <p key={line}>{line}</p>
      ))}
      {trigger.workflow && <p>Runs the pipeline {trigger.workflow}</p>}
      {jobs > 1 && <p>{jobs} jobs for each commit</p>}
      {trigger.schedule?.next_run_at && (
        <p>
          Next scheduled run <Timestamp value={trigger.schedule.next_run_at} />
        </p>
      )}
      {trigger.schedule?.last_error && (
        <p style={{ color: 'var(--status-critical)' }}>
          The last scheduled run did not start:{' '}
          {SCHEDULE_ERRORS[trigger.schedule.last_error] ?? trigger.schedule.last_error}
        </p>
      )}
    </div>
  );
}

/** One row per name. A job can have an active revision, a draft or both. */
function savedRows(items: SavedSandboxJob[], drafts: SavedSandboxJob[]) {
  const rows = new Map<string, SavedRow>();
  for (const { name, revision } of items) rows.set(name, { name, active: revision });
  for (const { name, revision } of drafts) {
    rows.set(name, { ...rows.get(name), name, draft: revision });
  }
  return [...rows.values()].sort((a, b) => a.name.localeCompare(b.name));
}

interface SavedRow {
  name: string;
  active?: number;
  draft?: number;
}

/** What a person can do with one saved job. */
function SavedJobActions({ row, onPick }: { row: SavedRow; onPick: (name: string) => void }) {
  const trigger = useSandboxJobTrigger(row.name);
  const [open, setOpen] = useState<'run' | 'trigger'>();
  // Saving replaces the whole trigger, so the dialog needs the current one.
  const known = trigger.data !== undefined;
  const action = (label: string, onClick: () => void, ready = true) => (
    <Button
      size="sm"
      variant="outline"
      aria-label={`${label}: ${row.name}`}
      disabled={!ready}
      onClick={onClick}
    >
      {label}
    </Button>
  );
  return (
    <div className="flex shrink-0 flex-wrap gap-2 self-start">
      {action('Run', () => setOpen('run'), !trigger.isPending)}
      {row.active !== undefined &&
        action(trigger.data ? 'Edit triggers' : 'Add triggers', () => setOpen('trigger'), known)}
      {action('Show runs', () => onPick(row.name))}
      {open === 'run' && (
        <RunSandboxJobDialog
          name={row.name}
          draft={row.active === undefined ? row.draft : undefined}
          trigger={trigger.data ?? null}
          onClose={() => setOpen(undefined)}
        />
      )}
      {open === 'trigger' && known && (
        <SandboxJobTriggerDialog
          name={row.name}
          trigger={trigger.data ?? null}
          onClose={() => setOpen(undefined)}
        />
      )}
    </div>
  );
}

function SavedJobs({ onPick }: { onPick: (name: string) => void }) {
  const query = useSavedSandboxJobs();
  const [shown, setShown] = useState(SAVED_ROWS);
  const rows = savedRows(query.data?.items ?? [], query.data?.drafts ?? []);
  const phase = queryPhase({
    error: query.data ? undefined : query.error,
    loading: query.isPending,
    isEmpty: rows.length === 0,
  });
  if (phase === 'empty') {
    return (
      <Panel title="Saved jobs">
        <div className="flex max-w-xl flex-col gap-3">
          <p className="text-sm text-muted-foreground">
            Save a job once, then run it on each pull request, on pushes or at set times.
          </p>
          <CliCommand
            label="Save a job from a file"
            command="gregale sandbox job definition set ci --file sandbox-job.json"
            copyLabel="command that saves a sandbox job"
          />
        </div>
      </Panel>
    );
  }
  if (phase !== 'ready') {
    return (
      <Panel title="Saved jobs">
        <InlinePhase phase={phase} error={query.error} onRetry={() => void query.refetch()} />
      </Panel>
    );
  }
  return (
    <Panel title="Saved jobs" padded={false}>
      <ul aria-label="Saved jobs" className="divide-y divide-border">
        {rows.slice(0, shown).map((row) => (
          <li
            key={row.name}
            className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start sm:gap-6"
          >
            <div className="flex min-w-0 flex-col gap-0.5 sm:w-56 sm:shrink-0">
              <span className="font-mono text-sm [overflow-wrap:anywhere]">{row.name}</span>
              <span className="text-xs text-muted-foreground">
                {[
                  row.active && `Revision ${row.active}`,
                  row.draft && `${row.active ? 'draft' : 'Draft'} revision ${row.draft}`,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <Trigger name={row.name} />
            </div>
            <SavedJobActions row={row} onPick={onPick} />
          </li>
        ))}
      </ul>
      {rows.length > shown && (
        <div className="px-5 py-3">
          <Button size="sm" variant="outline" onClick={() => setShown(shown + SAVED_ROWS)}>
            Show more saved jobs
          </Button>
        </div>
      )}
    </Panel>
  );
}

function JobRow({ job }: { job: SandboxJob }) {
  const { tone, text } = jobAnswer(job);
  const facts = [
    job.workflow_step && `stage ${job.workflow_step}`,
    ...Object.entries(job.matrix ?? {}).map(([name, value]) => `${name}=${value}`),
    job.repository &&
      (job.checkout
        ? `${job.repository} at ${job.checkout.commit_sha.slice(0, 7)}`
        : job.repository),
  ].filter(Boolean);
  return (
    <li className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
      <div className="flex min-w-0 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Link
            to="/dashboard/sandbox-jobs/$jobId"
            params={{ jobId: job.id }}
            className={`font-mono text-sm ${LINK}`}
          >
            {job.definition?.name ?? `job ${job.id.slice(0, 8)}`}
          </Link>
          <ToneLabel tone={tone}>{text}</ToneLabel>
        </span>
        {facts.length > 0 && (
          <span className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
            {facts.join(' · ')}
          </span>
        )}
      </div>
      <span className="shrink-0 text-xs text-muted-foreground">
        <Timestamp value={job.created_at} />
      </span>
    </li>
  );
}

function RecentJobs({
  filter,
  onFilter,
}: {
  filter: SandboxJobFilter;
  onFilter: (next: SandboxJobFilter) => void;
}) {
  const query = useSandboxJobs(filter);
  const jobs = query.data?.pages.flatMap((page) => page.items) ?? [];
  const phase = queryPhase({
    error: query.data ? undefined : query.error,
    loading: query.isPending,
    isEmpty: jobs.length === 0,
  });
  const filtered = Boolean(filter.definition || filter.state);
  return (
    <Panel
      title={filter.definition ? `Runs of ${filter.definition}` : 'Recent jobs'}
      padded={phase !== 'ready'}
      actions={
        <>
          {filter.definition && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onFilter({ ...filter, definition: undefined })}
            >
              Show all jobs
            </Button>
          )}
          <SegmentedControl
            label="Result"
            value={filter.state ?? ''}
            options={STATES}
            onChange={(state) => onFilter({ ...filter, state: state || undefined })}
          />
        </>
      }
    >
      {phase === 'ready' ? (
        <ul aria-label="Recent jobs" className="divide-y divide-border">
          {jobs.map((job) => (
            <JobRow key={job.id} job={job} />
          ))}
        </ul>
      ) : (
        <InlinePhase
          phase={phase}
          error={query.error}
          emptyMessage={filtered ? 'No matching jobs.' : 'No jobs yet.'}
          onRetry={() => void query.refetch()}
        />
      )}
      {query.hasNextPage && (
        <div className="px-5 py-3">
          <Button
            size="sm"
            variant="outline"
            disabled={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            Show older jobs
          </Button>
        </div>
      )}
    </Panel>
  );
}

/** The account's sandbox jobs: what ran, what is saved and what starts it. */
export function SandboxJobsPage({
  filter,
  onFilter,
}: {
  filter: SandboxJobFilter;
  onFilter: (next: SandboxJobFilter) => void;
}) {
  const top = useRef<HTMLDivElement>(null);
  // The runs are above the saved jobs, so choosing one there must show them.
  const pick = (definition: string) => {
    onFilter({ ...filter, definition });
    top.current?.scrollIntoView({ block: 'start' });
  };
  return (
    <div ref={top} className="flex flex-col gap-6">
      <PageHeader
        title="Sandbox jobs"
        help="A sandbox job runs commands in a fresh sandbox, for example the tests of a pull request."
      />
      <RecentJobs filter={filter} onFilter={onFilter} />
      <SavedJobs onPick={pick} />
    </div>
  );
}
