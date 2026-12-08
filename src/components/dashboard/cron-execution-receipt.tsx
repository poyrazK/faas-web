import type { ReactNode } from 'react';
import { Link, useLocation } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { useCopy } from '@/components/ui/copy-button';
import { Timestamp } from '@/components/ui/timestamp';
import { Panel } from './primitives';
import { cronOccurrenceLabel } from './cron-occurrences';
import { useCronCommandReceipt, type CronRun } from '@/lib/api/cron-receipt';
import { type CronOccurrence } from '@/lib/api/cron-occurrences';
import type { components } from '@/lib/api/schema';

type ManualReceipt = components['schemas']['FireCronRequestResponse'];

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_minmax(0,1fr)] gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

const TASK_STATUS = {
  queued: 'Queued',
  restoring: 'Preparing command',
  running: 'In progress',
  succeeded: 'Succeeded',
  failed: 'Failed',
  timed_out: 'Timed out',
  cancelled: 'Cancelled',
} as const;

const OUTCOME: Record<CronRun['outcome'], string> = {
  success: 'Succeeded',
  failed: 'Failed',
  running: 'In progress',
  timeout: 'Timed out',
  dead_letter: 'Retry budget exhausted',
  cancelled: 'Cancelled',
  uncertain: 'Delivery uncertain',
};

function RunLink() {
  const { href } = useLocation();
  const { copy, copied } = useCopy();
  return (
    <Button
      type="button"
      size="xs"
      variant="outline"
      onClick={() => void copy(new URL(href, window.location.origin).href)}
    >
      {copied ? 'Link copied' : 'Copy receipt link'}
    </Button>
  );
}

export function CronExecutionReceipt({
  cronId,
  appId,
  command,
  runId,
  run,
  occurrence,
  manual,
  loading,
}: {
  cronId: string;
  appId: string;
  command: boolean;
  runId?: string;
  run?: CronRun;
  occurrence?: CronOccurrence | null;
  manual?: ManualReceipt;
  loading: boolean;
}) {
  const task = useCronCommandReceipt(cronId, command ? (run?.task_id ?? runId) : undefined, appId);
  const commandRun = task.error ? undefined : task.data;
  const title = runId ? `Execution ${runId}` : 'Cron receipt';
  const evidence = occurrence ?? undefined;
  const decision = commandRun?.work_decision ?? evidence?.work_decision;
  const dispatchOutcome = run ? (OUTCOME[run.outcome] ?? run.outcome) : undefined;
  const trigger = evidence
    ? 'Scheduled'
    : manual
      ? 'Manual (Run now)'
      : loading
        ? 'Checking…'
        : 'Not recorded';
  const reason =
    evidence?.reason ||
    decision?.reason ||
    commandRun?.failure?.message ||
    run?.error ||
    manual?.error;
  const triggerDate = evidence?.scheduled_for || manual?.requested_at;
  const startedAt = commandRun?.started_at || evidence?.started_at;
  const finishedAt = commandRun?.finished_at || evidence?.finished_at || run?.completed_at;
  const outcome = commandRun?.retry_at
    ? 'Waiting to retry'
    : commandRun
      ? (TASK_STATUS[commandRun.status] ?? dispatchOutcome)
      : dispatchOutcome;

  return (
    <Panel title={title}>
      <div className="flex flex-col gap-3">
        <div className="self-start">
          <RunLink />
        </div>
        <dl className="flex flex-col gap-1.5 text-sm">
          <Fact label="Trigger">{trigger}</Fact>
          {triggerDate && (
            <Fact label={evidence ? 'Due' : 'Requested'}>
              <Timestamp value={triggerDate} mode="absolute" />
            </Fact>
          )}
          {evidence?.start_deadline_at && (
            <Fact label="Start deadline">
              <Timestamp value={evidence.start_deadline_at} mode="absolute" />
            </Fact>
          )}
          {evidence && (
            <Fact label="Scheduler decision">{cronOccurrenceLabel(evidence.status)}</Fact>
          )}
          {manual && (
            <Fact label="Manual request">
              {manual.status}
              {runId && manual.status === 'succeeded' && !outcome
                ? ' · execution receipt pending'
                : ''}
            </Fact>
          )}
          {manual?.finished_at && (
            <Fact label="Request settled">
              <Timestamp value={manual.finished_at} mode="absolute" />
            </Fact>
          )}
          {outcome && <Fact label="Outcome">{outcome}</Fact>}
          {startedAt ? (
            <Fact label="Started">
              <Timestamp value={startedAt} mode="absolute" />
            </Fact>
          ) : (
            run && (
              <Fact label="Run created">
                <Timestamp value={run.started_at} mode="absolute" />
              </Fact>
            )
          )}
          {finishedAt && (
            <Fact label="Finished">
              <Timestamp value={finishedAt} mode="absolute" />
            </Fact>
          )}
          {run?.duration_ms != null && <Fact label="Elapsed">{run.duration_ms} ms</Fact>}
          {(commandRun || run) && (
            <Fact label="Attempts">{commandRun?.attempt_count ?? run?.attempts}</Fact>
          )}
          {commandRun?.retry_at && (
            <Fact label="Next retry">
              <Timestamp value={commandRun.retry_at} mode="absolute" />
            </Fact>
          )}
          {commandRun?.exit_code != null && <Fact label="Exit code">{commandRun.exit_code}</Fact>}
          {decision?.action && (
            <Fact label="Failure policy">{decision.action.replaceAll('_', ' ')}</Fact>
          )}
          {(evidence?.outcome_code || commandRun?.outcome_code) && (
            <Fact label="Result code">{evidence?.outcome_code ?? commandRun?.outcome_code}</Fact>
          )}
          {reason && <Fact label="Reason">{reason}</Fact>}
        </dl>
        {command && runId && (
          <section
            aria-label="Command output"
            className="space-y-2 border-t border-border pt-3 text-sm"
          >
            <h4 className="font-medium">Command output</h4>
            {task.error ? (
              <div className="space-y-2">
                <p className="text-muted-foreground">
                  The command output and exit code could not be read.
                </p>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => void task.refetch()}
                >
                  Retry receipt read
                </Button>
              </div>
            ) : task.isPending ? (
              <p className="text-muted-foreground">Reading command output…</p>
            ) : commandRun ? (
              <>
                {commandRun.output_truncated && (
                  <p className="text-muted-foreground">
                    Only the captured output tail is available.
                  </p>
                )}
                {(['stdout_tail', 'stderr_tail'] as const).map(
                  (stream) =>
                    commandRun[stream] && (
                      <div key={stream}>
                        <p className="label-mono text-muted-foreground">
                          {stream === 'stdout_tail' ? 'stdout' : 'stderr'}
                        </p>
                        <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-md bg-muted p-2 text-xs">
                          {commandRun[stream]}
                        </pre>
                      </div>
                    )
                )}
                {!commandRun.stdout_tail && !commandRun.stderr_tail && (
                  <p className="text-muted-foreground">No output recorded.</p>
                )}
              </>
            ) : null}
          </section>
        )}
        {!command && runId && (run || evidence?.invocation_id || manual?.invocation_id) && (
          <p className="text-xs text-muted-foreground">
            HTTP runs have no process exit code.{' '}
            <Link
              to="/dashboard/invocations"
              search={{ invocation: runId.replaceAll('-', '') }}
              className="text-brand underline-offset-4 hover:underline"
            >
              View invocation evidence
            </Link>
          </p>
        )}
      </div>
    </Panel>
  );
}
