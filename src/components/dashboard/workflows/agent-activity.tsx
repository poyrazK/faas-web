import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { CopyableId } from '@/components/ui/copyable-id';
import { useConfirm } from '@/components/ui/confirm';
import { Timestamp } from '@/components/ui/timestamp';
import { useToast } from '@/components/ui/toast';
import { errorMessage } from '@/lib/api/errors';
import { useSendWorkflowEvent, type WorkflowRun, type WorkflowStep } from '@/lib/api/workflows';
import { JsonReadout } from '../automation-editor';
import { Panel } from '../primitives';
import { WorkflowStatus } from './workflow-status';

type RecordValue = Record<string, unknown>;
function record(value: unknown): RecordValue {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as RecordValue) : {};
}
const descriptor = (step: WorkflowStep) => record(record(step.input).gregale_code_op);
const operation = /^agent\.(.+)\.(turn|tool|notify|approval)\.(\d+)(?:\.(\d+))?$/;
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

interface Request {
  event: string;
  label: string;
  content: unknown;
  digest?: string;
  draft?: string;
}
interface Item {
  step: WorkflowStep;
  label: string;
  detail?: string;
  jobId?: string;
  request?: Request;
  status?: string | null;
}

// Only offer publication for a complete coding-agent draft. The workflow
// independently checks the digest and rechecks the revision before posting.
function review(steps: WorkflowStep[], run: WorkflowRun): Request | undefined {
  if (run.workflow_name !== 'review') return;
  const draft = record(
    steps.find(
      (s) => s.step_name === 'draft' && s.status === 'succeeded' && descriptor(s).kind === 'step'
    )?.output
  );
  const { repository, pull, head, base, body, digest } = draft;
  const job = record(draft.job);
  if (
    typeof repository !== 'string' ||
    !repository ||
    !Number.isSafeInteger(pull) ||
    Number(pull) < 1 ||
    typeof head !== 'string' ||
    !/^[a-f0-9]{40}$/.test(head) ||
    typeof base !== 'string' ||
    !/^[a-f0-9]{40}$/.test(base) ||
    typeof body !== 'string' ||
    !body ||
    typeof digest !== 'string' ||
    !/^[a-f0-9]{64}$/.test(digest) ||
    typeof job.id !== 'string' ||
    !uuid.test(job.id) ||
    job.state !== 'succeeded' ||
    job.commit !== head
  )
    return;
  return {
    event: 'review-decision',
    label: 'Publish review on ' + repository + ' #' + String(pull),
    digest,
    content: { repository, pull, head, base, job: job.id },
    draft: body,
  };
}

const stopLabels = new Map([
  ['end_turn', 'Completed'],
  ['stop', 'Completed'],
  ['max_turns', 'Turn limit reached'],
  ['max_tool_calls', 'Tool call limit reached'],
  ['max_sandbox_jobs', 'Sandbox job limit reached'],
  ['max_cost_usd', 'Estimated cost limit reached'],
  ['max_duration', 'Time limit reached'],
  ['max_tokens', 'Token limit reached'],
  ['usage_unavailable', 'Model usage unavailable'],
  ['journal_limit', 'Journal limit reached'],
]);

function jobStatus(state: unknown) {
  return state === 'succeeded' || state === 'failed' || state === 'cancelled' ? state : undefined;
}

function budgetSummary(output: RecordValue, final: boolean): string | undefined {
  const limits = record(output.limits);
  const used = record(output.used);
  const values: string[] = [];
  function measure(
    label: string,
    value: unknown,
    limit: unknown,
    format = (n: number) => String(n)
  ) {
    const cap = typeof limit === 'number' && Number.isFinite(limit) ? format(limit) : undefined;
    if (final && typeof value === 'number' && Number.isFinite(value)) {
      values.push(label + ' ' + format(value) + (cap ? ' / ' + cap : ''));
    } else if (!final && cap) values.push(label + ' ' + cap);
  }
  measure('Turns', used.turns, limits.maxTurns);
  measure('Tool slots', used.toolCalls, limits.maxToolCalls);
  measure('Sandbox slots', used.sandboxJobs, limits.maxSandboxJobs);
  measure('Tokens', used.tokens, limits.maxTokens);
  measure('Estimated cost', used.estimatedCostUSD, limits.maxCostUSD, (value) =>
    value > 0 && value < 0.000001
      ? '<$0.000001'
      : '$' + value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 })
  );
  measure('Time', used.elapsedMs, limits.maxDurationMs, (ms) =>
    ms < 1000 ? ms + 'ms' : Number((ms / 1000).toFixed(1)) + 's'
  );
  return values.join(' · ') || undefined;
}

function activity(steps: WorkflowStep[], run: WorkflowRun): Item[] {
  const ordered = steps
    .filter((s) => Number.isInteger(descriptor(s).seq))
    .sort((a, b) => Number(descriptor(a).seq) - Number(descriptor(b).seq));
  const byName = new Map(ordered.map((s) => [s.step_name, s]));
  const toolAt = (name: string, turn: string, index: string) => {
    const model = byName.get('agent.' + name + '.turn.' + turn);
    if (!model || descriptor(model).kind !== 'step' || model.status !== 'succeeded') return {};
    const calls = record(model.output).tool_calls;
    return record(Array.isArray(calls) ? calls[Number(index)] : undefined);
  };
  const items: Item[] = [];
  for (const step of ordered) {
    const op = descriptor(step);
    const output = record(step.output);
    const match = operation.exec(step.step_name);
    const budget = /^agent\.([\w-]+)\.budget\.(start|end)$/.exec(step.step_name);
    if (budget && op.kind === 'step' && step.status === 'succeeded') {
      const final = budget[2] === 'end';
      const detail = budgetSummary(output, final);
      if (detail && (!final || typeof output.stopReason === 'string')) {
        const reason = String(output.stopReason);
        const title = final
          ? (stopLabels.get(reason) ?? reason.replaceAll('_', ' '))
          : 'Run limits';
        items.push({ step, label: budget[1] + ' · ' + title, detail, status: null });
      }
    } else if (
      op.kind === 'event' &&
      op.event === 'review-decision' &&
      step.step_name === 'approval'
    ) {
      const request = review(ordered, run);
      if (request) items.push({ step, label: 'Review decision', request });
    } else if (
      op.kind === 'event' &&
      typeof op.event === 'string' &&
      op.event.startsWith('sandbox.job.')
    ) {
      const jobId = op.event.slice('sandbox.job.'.length);
      if (uuid.test(jobId)) items.push({ step, label: 'Sandbox completion', jobId });
    } else if (op.kind === 'step' && step.step_name.match(/\.submit(#\d+)?$/)) {
      const job = record(output.job);
      const submission = /^agent\.([\w-]+)\.tool\.(\d+)\.(\d+)\.submit$/.exec(step.step_name);
      const tool = submission && toolAt(submission[1], submission[2], submission[3]);
      const command = record(tool?.input).command;
      const label =
        typeof tool?.name === 'string' &&
        typeof command === 'string' &&
        /^[\w-]{1,64}$/.test(command)
          ? 'Tool · ' + tool.name + ' · ' + command
          : undefined;
      if (typeof job.id === 'string' && uuid.test(job.id) && typeof output.deadline === 'number') {
        items.push({
          step,
          label: label ?? 'Sandbox submitted',
          jobId: job.id,
          status: jobStatus(job.state) ?? 'Submitted',
        });
      } else if (label) items.push({ step, label });
    } else if (op.kind === 'step' && step.step_name.match(/\.(status|cancel|recheck)(#\d+)?$/)) {
      const receipt = output.current ? record(output.current) : output;
      if (
        typeof receipt.id === 'string' &&
        uuid.test(receipt.id) &&
        typeof receipt.state === 'string' &&
        items.some((item) => item.jobId === receipt.id)
      ) {
        const cancelling = /\.cancel(#\d+)?$/.test(step.step_name);
        items.push({
          step,
          label: 'Sandbox result',
          jobId: receipt.id,
          detail: typeof receipt.exitCode === 'number' ? 'Exit ' + receipt.exitCode : undefined,
          status: jobStatus(receipt.state) ?? (cancelling ? 'stopping' : 'running'),
        });
      }
    } else if (match) {
      const [, name, kind, turn, index] = match;
      if (kind === 'turn' && op.kind === 'step') {
        if (step.status === 'succeeded' && step.output === null) continue;
        const usage = record(output.usage);
        const detail =
          typeof usage.input_tokens === 'number' && typeof usage.output_tokens === 'number'
            ? usage.input_tokens + ' input · ' + usage.output_tokens + ' output tokens'
            : undefined;
        items.push({ step, label: name + ' · Model turn ' + turn, detail });
        continue;
      }
      const tool = toolAt(name, turn, index);
      if (typeof tool.name !== 'string' || !tool.name) continue;
      if (
        kind === 'approval' &&
        op.kind === 'event' &&
        op.event === step.step_name &&
        tool.input !== undefined
      ) {
        items.push({
          step,
          label: 'Approval · ' + tool.name,
          request: { event: step.step_name, label: 'Run ' + tool.name, content: tool.input },
        });
      } else if (kind === 'tool' && op.kind === 'step')
        items.push({ step, label: 'Tool · ' + tool.name });
    }
  }
  return items;
}

export function AgentActivity({
  slug,
  run,
  steps,
}: {
  slug: string;
  run: WorkflowRun;
  steps: WorkflowStep[];
}) {
  const items = activity(steps, run);
  if (!items.length) return null;
  return (
    <Panel
      title="Agent activity"
      help="Model turns, tool requests, sandbox jobs and run budgets recorded in the workflow journal."
    >
      <ol className="divide-y divide-border">
        {items.map(({ step, label, detail, jobId, request, status = step.status }) => (
          <li key={step.step_name} className="space-y-3 py-3 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center gap-2">
              <Timestamp
                className="font-mono text-xs text-muted-foreground"
                mode="clock"
                value={step.started_at ?? step.created_at}
              />
              <span className="mr-auto text-sm font-medium [overflow-wrap:anywhere]">{label}</span>
              {detail && <span className="text-xs text-muted-foreground">{detail}</span>}
              {jobId && <CopyableId label="sandbox job ID" value={jobId} />}
              {request && step.status === 'succeeded' ? (
                <span className="text-xs text-muted-foreground">
                  {step.output === undefined || step.output === null
                    ? 'No decision received'
                    : record(step.output).approved === true &&
                        (!request.digest || record(step.output).digest === request.digest)
                      ? 'Approved'
                      : 'Withheld'}
                </span>
              ) : (
                status && <WorkflowStatus status={status} />
              )}
            </div>
            {request &&
              run.status === 'awaiting_event' &&
              !run.cancelled_at &&
              !run.platform_tenant_id &&
              step.status === 'awaiting_event' && (
                <Decision
                  key={run.id + step.step_name + String(descriptor(step).seq)}
                  request={request}
                  slug={slug}
                  id={run.id}
                  seq={Number(descriptor(step).seq)}
                />
              )}
          </li>
        ))}
      </ol>
    </Panel>
  );
}

function Decision({
  request,
  slug,
  id,
  seq,
}: {
  request: Request;
  slug: string;
  id: string;
  seq: number;
}) {
  const confirm = useConfirm();
  const { toast } = useToast();
  const send = useSendWorkflowEvent(slug);
  const [submitted, setSubmitted] = useState(false);
  async function decide(approved: boolean) {
    if (
      !(await confirm({
        title: approved ? request.label + '?' : 'Deny this request?',
        description:
          'This sends your decision to the waiting workflow. The workflow controls the next action.',
        confirmLabel: approved ? 'Send approval' : 'Send denial',
      }))
    )
      return;
    try {
      // The same event key across retries and tabs makes opposing decisions
      // conflict instead of queuing a second answer for this wait.
      await send.mutateAsync({
        id,
        eventName: request.event,
        key: 'agent-decision-' + id + '-' + seq,
        payload: request.digest ? { approved, digest: request.digest } : { approved },
      });
      setSubmitted(true);
      toast({ kind: 'success', title: 'Decision sent to workflow' });
    } catch (error) {
      toast({
        kind: 'error',
        title: 'Could not confirm the decision',
        description: errorMessage(error),
      });
    }
  }
  return (
    <div className="space-y-3 rounded-md border border-border p-3">
      <p className="font-medium">{request.label}</p>
      <p className="text-xs text-muted-foreground">
        Review this agent-provided content before deciding.
      </p>
      {request.draft && (
        <div className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words border-l-2 border-brand pl-3 text-sm [unicode-bidi:plaintext]">
          {request.draft}
        </div>
      )}
      <JsonReadout value={request.content} />
      {request.digest && <CopyableId label="draft digest" value={request.digest} />}
      {submitted ? (
        <p role="status">Decision sent. Waiting for the workflow to resume.</p>
      ) : (
        <div className="flex gap-2">
          <Button size="sm" disabled={send.isPending} onClick={() => void decide(true)}>
            Approve
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={send.isPending}
            onClick={() => void decide(false)}
          >
            Deny
          </Button>
        </div>
      )}
    </div>
  );
}
