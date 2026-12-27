import { useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm';
import { CopyableId } from '@/components/ui/copyable-id';
import { Timestamp } from '@/components/ui/timestamp';
import { useToast } from '@/components/ui/toast';
import { errorMessage } from '@/lib/api/errors';
import {
  logText,
  sandboxJobDone,
  useCancelSandboxJob,
  useRerunSandboxJob,
  useSandboxJob,
  useSandboxJobLog,
  type SandboxJob,
  type SandboxJobStep,
} from '@/lib/api/sandbox-jobs';
import { ApiError } from '@/lib/api/client';
import type { AgentTone } from '@/lib/agents';
import { useDocumentTitle } from '@/lib/seo';
import { Answer, ToneLabel } from './agents/agent-bits';
import { CliCommand } from './cli-command';
import {
  EmptyState,
  ErrorState,
  InlinePhase,
  LoadingState,
  PageHeader,
  Panel,
  UnreachableState,
  queryPhase,
} from './primitives';

/** "exit code 1", "signal 9", or nothing for a command that did not end. */
function ending(result: { exit_code?: number; signal?: number }): string | undefined {
  if (result.signal) return `signal ${result.signal}`;
  return result.exit_code === undefined ? undefined : `exit code ${result.exit_code}`;
}

/** What happened to the job, in one sentence. */
export function jobAnswer(job: SandboxJob): { tone: AgentTone; text: string } {
  if (job.cancel_requested && !sandboxJobDone(job)) {
    return { tone: 'warning', text: 'The job is stopping.' };
  }
  switch (job.state) {
    case 'succeeded':
      return { tone: 'good', text: 'The job passed.' };
    case 'cancelled':
      return { tone: 'none', text: 'The job was cancelled.' };
    case 'failed': {
      const step = job.steps?.find((s) => s.state === 'failed');
      if (step) {
        const why = ending(step);
        return {
          tone: 'critical',
          text: `Step ${step.name} failed${why ? ` with ${why}` : ''}.`,
        };
      }
      return { tone: 'critical', text: job.failure?.message || 'The job failed.' };
    }
    case 'queued':
      return { tone: 'warning', text: 'The job is waiting for its turn.' };
    default: {
      const step = job.steps?.find((s) => s.state === 'running');
      return {
        tone: 'warning',
        text: step ? `Step ${step.name} is running.` : 'The job is running.',
      };
    }
  }
}

function stepTone(state: string): AgentTone {
  if (state === 'succeeded') return 'good';
  if (state === 'failed') return 'critical';
  return state === 'running' ? 'warning' : 'none';
}

function seconds(ms: number): string {
  return ms < 60_000
    ? `${(ms / 1000).toFixed(1)} s`
    : `${Math.floor(ms / 60_000)} min ${Math.round((ms % 60_000) / 1000)} s`;
}

function Stream({ label, bytes }: { label: string; bytes: Uint8Array }) {
  if (bytes.length === 0) return null;
  return (
    <pre
      aria-label={label}
      tabIndex={0}
      className="max-h-[32rem] overflow-auto rounded-md border border-border bg-background p-3 font-mono text-xs [overflow-wrap:anywhere] whitespace-pre-wrap"
    >
      {logText(bytes)}
    </pre>
  );
}

function Log({ jobId, step, name }: { jobId: string; step?: string; name: string }) {
  const log = useSandboxJobLog(jobId, step, true);
  const phase = queryPhase({
    error: log.data ? undefined : log.error,
    loading: log.isPending,
    isEmpty: log.data && log.data.stdout.length + log.data.stderr.length === 0,
  });
  if (phase !== 'ready' || !log.data) {
    return (
      <InlinePhase
        phase={phase}
        error={log.error}
        emptyMessage={log.data?.done ? 'No output.' : 'No output yet.'}
        onRetry={() => void log.refetch()}
      />
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <Stream label={`Output of ${name}`} bytes={log.data.stdout} />
      {log.data.stderr.length > 0 && (
        <>
          <p className="text-xs font-medium">Error output</p>
          <Stream label={`Error output of ${name}`} bytes={log.data.stderr} />
        </>
      )}
      {log.data.truncated && (
        <p className="text-xs text-muted-foreground">
          Gregale keeps a limited amount of output, so part of this log is missing.
        </p>
      )}
    </div>
  );
}

function StepRow({ jobId, step, start }: { jobId: string; step: SandboxJobStep; start: boolean }) {
  const [open, setOpen] = useState(start);
  const ran = step.state !== 'pending' && step.state !== 'skipped';
  const facts = [
    step.state === 'succeeded' ? undefined : ending(step),
    step.duration_ms ? seconds(step.duration_ms) : undefined,
    step.attempts && step.attempts > 1 ? `${step.attempts} attempts` : undefined,
  ].filter(Boolean);
  const heading = (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="font-mono text-sm">{step.name}</span>
      <ToneLabel tone={stepTone(step.state)}>{step.state}</ToneLabel>
      {facts.length > 0 && (
        <span className="text-xs text-muted-foreground">{facts.join(' · ')}</span>
      )}
    </span>
  );
  if (!ran) return <li className="px-5 py-3 pl-9">{heading}</li>;
  return (
    <li className="px-5 py-3">
      <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
        <summary className="cursor-pointer">{heading}</summary>
        {open && (
          <div className="pt-3">
            <Log jobId={jobId} step={step.name} name={step.name} />
          </div>
        )}
      </details>
    </li>
  );
}

/** Stop while it runs, run again after. */
function JobActions({ job }: { job: SandboxJob }) {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { toast } = useToast();
  const cancel = useCancelSandboxJob(job.id);
  const rerun = useRerunSandboxJob(job.id);
  // One key for the page, so a second press after a lost answer finds the same job.
  const [key] = useState(() => crypto.randomUUID());

  if (sandboxJobDone(job)) {
    const again = async () => {
      try {
        const next = await rerun.mutateAsync(key);
        void navigate({ to: '/dashboard/sandbox-jobs/$jobId', params: { jobId: next.id } });
      } catch (error) {
        toast({
          kind: 'error',
          title: 'Could not run the job again',
          description: errorMessage(error),
          error,
        });
      }
    };
    return (
      <Button size="sm" variant="outline" busy={rerun.isPending} onClick={() => void again()}>
        Run again
      </Button>
    );
  }
  const stop = async () => {
    const ok = await confirm({
      title: 'Stop this job?',
      description: 'Its command ends, and the steps that are left do not run.',
      confirmLabel: 'Stop job',
      destructive: true,
    });
    if (!ok) return;
    try {
      await cancel.mutateAsync();
    } catch (error) {
      toast({
        kind: 'error',
        title: 'Could not stop the job',
        description: errorMessage(error),
        error,
      });
    }
  };
  return (
    <Button
      size="sm"
      variant="outline"
      busy={cancel.isPending}
      disabled={job.cancel_requested}
      onClick={() => void stop()}
    >
      Stop job
    </Button>
  );
}

function Commit({ job }: { job: SandboxJob }) {
  const sha = job.checkout?.commit_sha;
  if (!job.repository || !sha) return null;
  return (
    <p className="text-sm text-muted-foreground">
      Commit{' '}
      <a
        href={`https://github.com/${job.repository}/commit/${sha}`}
        target="_blank"
        rel="noreferrer"
        className="font-mono text-brand underline underline-offset-4"
      >
        {sha.slice(0, 7)}
      </a>{' '}
      of {job.repository}
      {job.definition && `, revision ${job.definition.revision} of the saved job`}
      {', started '}
      <Timestamp value={job.created_at} />
    </p>
  );
}

/**
 * One sandbox job with the output of each step. GitHub Checks link here, so a
 * visitor may be signed in to an account that does not own the job.
 */
export function SandboxJobPage({ jobId }: { jobId: string }) {
  const query = useSandboxJob(jobId);
  const job = query.data;
  const title = job?.definition?.name ?? 'Sandbox job';
  useDocumentTitle(job ? title : undefined);

  if (!job) {
    if (query.error instanceof ApiError && query.error.status === 404) {
      return (
        <EmptyState message="This account has no such job. It belongs to another Gregale account, or its record has expired." />
      );
    }
    const phase = queryPhase({ error: query.error, loading: query.isPending });
    const retry = () => void query.refetch();
    if (phase === 'unreachable') return <UnreachableState onRetry={retry} />;
    if (phase === 'error') return <ErrorState error={query.error} onRetry={retry} />;
    return <LoadingState />;
  }

  const answer = jobAnswer(job);
  const steps = job.steps ?? [];
  // Open what the visitor came for: the step that failed, or the one running.
  const first = steps.find((s) => s.state === 'failed') ?? steps.find((s) => s.state === 'running');
  const matrix = Object.entries(job.matrix ?? {});
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={title}
        actions={<JobActions job={job} />}
        meta={
          matrix.length > 0 && (
            <span className="font-mono text-xs text-muted-foreground">
              {matrix.map(([name, value]) => `${name}=${value}`).join(', ')}
            </span>
          )
        }
      />
      <div className="flex flex-col gap-2">
        <Answer label="Job result" tone={answer.tone}>
          {answer.text}
        </Answer>
        <Commit job={job} />
        {job.rerun_of && (
          <p className="text-sm text-muted-foreground">
            Runs{' '}
            <Link
              to="/dashboard/sandbox-jobs/$jobId"
              params={{ jobId: job.rerun_of }}
              className="text-brand underline underline-offset-4"
            >
              an earlier job
            </Link>{' '}
            again. Its result does not change a GitHub Check.
          </p>
        )}
        {job.state === 'failed' && job.failure?.next_action && (
          <p className="text-sm text-muted-foreground">{job.failure.next_action}</p>
        )}
      </div>
      {steps.length > 0 ? (
        <Panel title="Steps" padded={false}>
          <ul className="divide-y divide-border">
            {steps.map((step) => (
              // Remounting when it becomes the step to read opens it.
              <StepRow
                key={`${step.name} ${step === first}`}
                jobId={job.id}
                step={step}
                start={step === first}
              />
            ))}
          </ul>
        </Panel>
      ) : (
        <Panel title="Output">
          {job.state === 'queued' ? (
            <p className="text-sm text-muted-foreground">No output yet.</p>
          ) : (
            <Log jobId={job.id} name={title} />
          )}
        </Panel>
      )}
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
          Job id and command line
        </summary>
        <div className="mt-3 flex max-w-xl flex-col gap-3">
          <CopyableId value={job.id} label="sandbox job id" />
          <CliCommand
            label={
              sandboxJobDone(job) ? 'Read this log in a terminal' : 'Follow this log in a terminal'
            }
            command={`gregale sandbox job logs ${job.id}`}
            copyLabel="command that prints this job's log"
          />
        </div>
      </details>
    </div>
  );
}
