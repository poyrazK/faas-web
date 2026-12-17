import { useState } from 'react';
import { NavArrowLeft, NavArrowRight, RefreshDouble } from 'iconoir-react';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm';
import { CopyableId } from '@/components/ui/copyable-id';
import { Timestamp } from '@/components/ui/timestamp';
import { useToast } from '@/components/ui/toast';
import { ApiError, errorMessage } from '@/lib/api/errors';
import {
  active,
  useHostedRuns,
  useHostedRun,
  useToolRequests,
  useHostedOutputs,
  useRunAction,
  type HostedRun,
  type ToolRequest,
  type Decision,
} from '@/lib/api/hosted-runs';
import { JsonReadout } from '../automation-editor';
import { InlinePhase, Panel, queryPhase } from '../primitives';
import { WorkflowStatus } from '../workflows/workflow-status';

function status(run: HostedRun) {
  return active(run) && run.cancel_requested_at ? 'stopping' : run.state;
}

export function HostedRuns({ inbox }: { inbox: boolean }) {
  const [id, setId] = useState<string | null>(null);
  return id ? (
    <RunDetail id={id} back={() => setId(null)} inbox={inbox} />
  ) : (
    <RunList inbox={inbox} open={setId} />
  );
}

function RunList({ inbox, open }: { inbox: boolean; open: (id: string) => void }) {
  const query = useHostedRuns(inbox);
  // A moving cursor can return the same run twice while a request is closing.
  const runs = Array.from(
    new Map(query.data?.pages.flatMap((p) => p.items.map((run) => [run.id, run] as const))).values()
  );
  return (
    <Panel
      title={inbox ? 'Runs awaiting approval' : 'Hosted runs'}
      help={
        inbox
          ? 'Each run appears once. Open it to review every pending tool request. Requests leave the inbox when decided, released or expired.'
          : 'Runs of versioned agents on your personal account, newest first. Workflow agents appear in the app’s workflow history.'
      }
      actions={
        <Button
          size="sm"
          variant="ghost"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          <RefreshDouble aria-hidden className="size-3.5" /> Refresh
        </Button>
      }
    >
      <InlinePhase
        phase={queryPhase({ loading: query.isPending, error: query.error, isEmpty: !runs.length })}
        error={query.error}
        onRetry={() => void query.refetch()}
        loadingMessage="Loading hosted runs…"
        emptyMessage={
          inbox ? 'No tool requests are waiting for your decision.' : 'No hosted agent runs yet.'
        }
      />
      <ul className="divide-y divide-border">
        {runs.map((run) => (
          <li key={run.id}>
            <button
              type="button"
              className="group grid w-full grid-cols-[1fr_auto] items-center gap-2 rounded-md px-2 py-3 text-left hover:bg-muted focus-visible:outline-brand sm:grid-cols-[minmax(0,1fr)_auto_8rem_auto]"
              onClick={() => open(run.id)}
            >
              <span className="min-w-0">
                <span className="block truncate font-medium">
                  {run.agent}{' '}
                  <span className="text-xs text-muted-foreground">v{run.agent_version}</span>
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  <span className="font-mono">{run.id.slice(0, 8)}</span> · {run.trigger}
                  {run.github && ' · ' + run.github.repository + ' #' + run.github.number}
                </span>
              </span>
              <WorkflowStatus status={inbox ? 'awaiting_approval' : status(run)} />
              <Timestamp
                className="text-xs text-muted-foreground sm:text-right"
                value={run.queued_at}
              />
              <NavArrowRight
                className="hidden size-4 text-muted-foreground group-hover:text-foreground sm:block"
                aria-hidden
              />
            </button>
          </li>
        ))}
      </ul>
      {query.hasNextPage && (
        <Button
          className="mt-3"
          variant="outline"
          size="sm"
          busy={query.isFetchingNextPage}
          disabled={query.isFetching}
          onClick={() => void query.fetchNextPage()}
        >
          Load older runs
        </Button>
      )}
    </Panel>
  );
}

function RunDetail({ id, back, inbox }: { id: string; back: () => void; inbox: boolean }) {
  const query = useHostedRun(id);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div>
        <Button size="sm" variant="ghost" onClick={back}>
          <NavArrowLeft aria-hidden className="size-3.5" />
          {inbox ? 'Approval inbox' : 'Hosted runs'}
        </Button>
      </div>
      {query.data && !query.error ? (
        <RunBody key={id} run={query.data} />
      ) : (
        <InlinePhase
          phase={queryPhase({ loading: query.isPending, error: query.error })}
          error={query.error}
          onRetry={() => void query.refetch()}
          loadingMessage="Loading run…"
        />
      )}
    </div>
  );
}

function RunBody({ run }: { run: HostedRun }) {
  const approvals = useToolRequests(run);
  const action = useRunAction(run.id);
  const confirm = useConfirm();
  const { toast } = useToast();
  const all = approvals.data?.items.filter((a) => a.run_id === run.id) ?? [];
  const live = active(run);
  const waiting =
    run.state === 'running' && live && !run.cancel_requested_at && !approvals.error
      ? all.filter(
          (a) => a.state === 'pending' && Date.parse(a.expires_at) > approvals.dataUpdatedAt
        )
      : [];

  async function cancel() {
    const ok = await confirm({
      title: 'Cancel ' + run.agent + '?',
      description:
        'This stops the run and closes pending tool requests. External changes already made remain in place.',
      confirmLabel: 'Cancel run',
      destructive: true,
    });
    if (!ok) return;
    try {
      const result = await action.mutateAsync({ cancel: true });
      toast({
        kind: 'success',
        title:
          result.state === 'cancelled'
            ? 'Run cancelled'
            : 'cancel_requested_at' in result && result.cancel_requested_at
              ? 'Cancellation requested'
              : 'The run already finished',
      });
    } catch (error) {
      toast({ kind: 'error', title: 'Could not cancel the run', description: errorMessage(error) });
    }
  }

  async function decide(request: ToolRequest, body: Decision) {
    const allow = body.decision === 'approve';
    const ok = await confirm({
      title: (allow ? 'Approve ' : 'Deny ') + request.tool + '?',
      description:
        run.agent +
        ' v' +
        run.agent_version +
        ' · Run ' +
        run.id.slice(0, 8) +
        '. ' +
        (allow
          ? 'This allows the agent to execute this call once.'
          : 'This call will be refused. The run may continue.'),
      confirmLabel: allow ? 'Approve call' : 'Deny call',
    });
    if (!ok) return;
    try {
      const result = await action.mutateAsync({ request, body });
      toast({
        kind: 'success',
        title: result.state === 'approved' ? 'Tool call approved' : 'Tool call denied',
      });
    } catch (error) {
      const closed = error instanceof ApiError && error.code === 'agent_run_approval_closed';
      toast({
        kind: 'error',
        title: closed ? 'This request has already closed' : 'Could not confirm the decision',
        description: closed ? 'The run has been refreshed.' : errorMessage(error),
      });
    }
  }

  return (
    <>
      <Panel
        title={run.agent + ' · v' + run.agent_version}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <WorkflowStatus status={status(run)} />
            {live && !run.cancel_requested_at && (
              <Button
                size="sm"
                variant="outline"
                disabled={action.isPending}
                onClick={() => void cancel()}
              >
                Cancel run
              </Button>
            )}
          </div>
        }
      >
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
          <CopyableId value={run.id} label="run ID" />
          <span>Trigger · {run.trigger}</span>
          <span>Attempt {run.attempt}</span>
          <span>Timeout {run.timeout_sec}s</span>
          {run.tenant && <CopyableId value={run.tenant} label="tenant ID" />}
          {run.github && (
            <span>
              {run.github.repository} #{run.github.number}
            </span>
          )}
          {run.checkout && (
            <span>
              {run.checkout.repository} · <CopyableId label="commit" value={run.checkout.commit} />
            </span>
          )}
        </div>
        {run.outcome && (
          <p className="mt-3 text-sm [overflow-wrap:anywhere]">
            {run.outcome.message || run.outcome.code}
          </p>
        )}
      </Panel>
      {waiting.length > 0 && (
        <Panel
          title="Needs your decision"
          help="Each decision applies to a single call. The argument summary comes from the agent and may be incomplete."
        >
          <div className="divide-y divide-border">
            {waiting.map((request) => (
              <ReviewCall
                key={request.id}
                request={request}
                busy={action.isPending}
                decide={decide}
              />
            ))}
          </div>
        </Panel>
      )}
      <Panel title="Run timeline">
        <InlinePhase
          phase={queryPhase({ loading: approvals.isPending, error: approvals.error })}
          error={approvals.error}
          loadingMessage="Loading tool requests…"
          onRetry={() => void approvals.refetch()}
        />
        <ol className="ml-1 border-l border-border">
          {timeline(run, all).map((event, index) => (
            <li
              className="relative flex flex-wrap items-baseline justify-between gap-x-4 py-2 pl-5"
              key={index}
            >
              <span
                aria-hidden
                className="absolute top-3.5 -left-[4.5px] size-2 rounded-full bg-brand"
              />
              <div className="min-w-0 text-sm [overflow-wrap:anywhere]">
                {event.label}
                {event.note && <p className="text-xs text-muted-foreground">{event.note}</p>}
              </div>
              <Timestamp
                className="font-mono text-xs text-muted-foreground"
                mode="absolute"
                value={event.at}
              />
            </li>
          ))}
        </ol>
      </Panel>
      {!live && <Outputs id={run.id} />}
    </>
  );
}

function ReviewCall({
  request,
  busy,
  decide,
}: {
  request: ToolRequest;
  busy: boolean;
  decide: (request: ToolRequest, body: Decision) => Promise<void>;
}) {
  const [note, setNote] = useState('');
  const bytes = new TextEncoder().encode(note).length;
  const submit = (decision: Decision['decision']) =>
    void decide(request, { decision, ...(note && { note }) });
  return (
    <section className="space-y-3 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap justify-between gap-2">
        <strong className="font-mono text-sm">{request.tool}</strong>
        <span className="text-xs text-muted-foreground">
          Expires <Timestamp value={request.expires_at} />
        </span>
      </div>
      <p className="text-xs text-muted-foreground">
        Agent-provided summary · Treat as untrusted text
      </p>
      <pre
        dir="auto"
        className="max-h-56 overflow-auto rounded-md border border-border bg-background p-3 font-mono text-xs whitespace-pre-wrap break-all [unicode-bidi:plaintext]"
      >
        {request.arguments_summary || 'No summary provided.'}
      </pre>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        Arguments SHA-256 <CopyableId label="arguments digest" value={request.arguments_sha256} />
      </div>
      <label className="block text-xs">
        Decision note (optional)
        <textarea
          className="mt-1 block w-full rounded-md border border-border bg-background p-2 text-sm"
          rows={2}
          value={note}
          disabled={busy}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      {bytes > 1024 && <p role="alert">Shorten the note to 1,024 UTF-8 bytes or less.</p>}
      <div className="flex gap-2">
        <Button size="sm" disabled={busy || bytes > 1024} onClick={() => submit('approve')}>
          Approve
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={busy || bytes > 1024}
          onClick={() => submit('deny')}
        >
          Deny
        </Button>
      </div>
    </section>
  );
}

type Event = { at: string; label: string; note?: string };
function timeline(run: HostedRun, requests: ToolRequest[]) {
  const events: Event[] = [{ at: run.queued_at, label: 'Queued' }];
  if (run.started_at) events.push({ at: run.started_at, label: 'Starting agent' });
  if (run.running_at) events.push({ at: run.running_at, label: 'Agent running' });
  if (run.cancel_requested_at)
    events.push({ at: run.cancel_requested_at, label: 'Cancellation requested' });
  for (const a of requests) {
    events.push({
      at: a.created_at,
      label: 'Requested ' + a.tool,
      note: a.state === 'closed' ? 'Request closed' : undefined,
    });
    if (a.decided_at)
      events.push({
        at: a.decided_at,
        label: (a.state === 'approved' ? 'Approved ' : 'Denied ') + a.tool,
        note: a.note,
      });
    else if (a.state === 'expired') events.push({ at: a.expires_at, label: 'Expired · ' + a.tool });
  }
  if (run.finished_at)
    events.push({ at: run.finished_at, label: 'Finished · ' + run.state.replaceAll('_', ' ') });
  return events.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

function Outputs({ id }: { id: string }) {
  const query = useHostedOutputs(id);
  const data = query.data;
  return (
    <Panel title="Outputs">
      <InlinePhase
        phase={queryPhase({ loading: query.isPending, error: query.error })}
        error={query.error}
        loadingMessage="Loading outputs…"
        onRetry={() => void query.refetch()}
      />
      {data && (
        <div className="space-y-3 text-sm">
          {data.result !== undefined && <JsonReadout value={data.result} />}
          {data.files.map((file) => (
            <div key={file.name} className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-xs break-all">{file.name}</span>
              <span className="text-xs text-muted-foreground">
                {file.size.toLocaleString()} bytes
              </span>
              <CopyableId value={file.sha256} label="file digest" />
            </div>
          ))}
          {data.deliveries?.map((item, i) => (
            <p key={i}>
              {item.type} · {item.state} · {item.attempts} attempts
            </p>
          ))}
          {data.log_tail && (
            <details>
              <summary className="cursor-pointer">
                Log tail{data.log_truncated ? ' (truncated)' : ''}
              </summary>
              <JsonReadout value={data.log_tail} />
            </details>
          )}
          {data.result === undefined &&
            !data.files.length &&
            !data.log_tail &&
            !data.deliveries?.length && <p>No outputs were retained.</p>}
        </div>
      )}
    </Panel>
  );
}
