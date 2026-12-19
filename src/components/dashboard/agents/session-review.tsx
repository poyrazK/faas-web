import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Check, ShieldCheck, Xmark } from 'iconoir-react';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import { sessions, type Run, type Progress } from '@/lib/api/agent-sessions';

function Proposal({ input }: { input: unknown }) {
  const value =
    typeof input === 'object' && input !== null && !Array.isArray(input)
      ? (input as Record<string, unknown>)
      : null;
  const file =
    value &&
    typeof value.path === 'string' &&
    typeof value.content === 'string' &&
    Object.keys(value).every((k) => k === 'path' || k === 'content');
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-background">
      {file && (
        <div className="border-b border-border px-3 py-2 font-mono text-xs [overflow-wrap:anywhere]">
          {String(value.path)}
        </div>
      )}
      <pre
        tabIndex={0}
        aria-label="Proposed tool input"
        className="max-h-56 overflow-auto p-3 font-mono text-xs leading-5 whitespace-pre-wrap [overflow-wrap:anywhere]"
      >
        {file ? String(value.content) : JSON.stringify(input, null, 2)}
      </pre>
    </div>
  );
}

export function Review({ path, event }: { path: Run; event: Progress }) {
  const id = String(event.data.approvalId);
  const tool = String(event.data.tool);
  const [reason, setReason] = useState('');
  const decision = useMutation({
    mutationFn: (approved: boolean) => sessions.decide(path, id, approved, reason),
    retry: false,
  });
  const request = useQuery({
    queryKey: ['session-review', path, id],
    queryFn: ({ signal }) => sessions.review(path, id, tool, signal),
    enabled: !decision.isSuccess,
    retry: false,
    gcTime: 0,
  });
  const error = decision.error ?? request.error;
  const expired = error instanceof ApiError && error.status === 409;
  if (expired || decision.isSuccess)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {expired
          ? 'This request has expired or was already handled.'
          : decision.data?.approved
            ? 'Approved. Waiting for the tool.'
            : 'Rejected. Waiting for the agent.'}
      </p>
    );
  return (
    <section
      aria-label="Tool approval"
      className="flex min-w-0 flex-col gap-3 rounded-xl border border-amber-500/35 bg-amber-500/[.035] p-3.5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <ShieldCheck className="size-4 text-[color:var(--status-warning)]" aria-hidden />
        <h4 className="font-medium">Approval required</h4>
        <code className="ml-auto rounded bg-muted px-2 py-1 text-xs [overflow-wrap:anywhere]">
          {tool}
        </code>
      </div>
      {request.isPending && <p>Loading proposed action…</p>}
      {request.data && !request.error && (
        <>
          <Proposal input={request.data.input} />
          <input
            className="rounded-md border border-border bg-background px-3 py-2 text-sm"
            placeholder="Rejection reason (optional)"
            aria-label="Rejection reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={256}
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={decision.isPending} onClick={() => decision.mutate(true)}>
              <Check aria-hidden />
              Approve
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={decision.isPending}
              onClick={() => decision.mutate(false)}
            >
              <Xmark aria-hidden />
              Reject
            </Button>
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="text-sm">
          {errorMessage(error)}{' '}
          {request.error && (
            <Button size="xs" variant="outline" onClick={() => void request.refetch()}>
              Try again
            </Button>
          )}
        </p>
      )}
    </section>
  );
}
