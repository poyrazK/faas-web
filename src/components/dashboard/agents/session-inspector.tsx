import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Check,
  Clock,
  Code,
  Folder,
  GitCompare,
  ShieldCheck,
  Sparks,
  WarningTriangle,
} from 'iconoir-react';
import { CopyableId } from '@/components/ui/copyable-id';
import { Button } from '@/components/ui/button';
import {
  active,
  sessions,
  type Progress,
  type Run,
  type Session,
  type Turn,
} from '@/lib/api/agent-sessions';
import { errorMessage } from '@/lib/api/errors';
import { useWorkflowDiagnostics, useWorkflowSteps } from '@/lib/api/workflows';
import { Tabs, tabId } from '../tabs';
import type { Feed } from './run-feed';

const tabs = [
  { key: 'timeline', label: 'Timeline' },
  { key: 'changes', label: 'Changes' },
  { key: 'usage', label: 'Usage' },
  { key: 'debug', label: 'Debug' },
] as const;
const labels: Record<string, string> = {
  'run.queued': 'Queued',
  'run.started': 'Session verified',
  'workspace.ready': 'Workspace ready',
  'workspace.changed': 'File updated',
  'workspace.saved': 'Snapshot saved',
  'workspace.closed': 'Workspace closed',
  'patch.ready': 'Patch ready',
  'approval.requested': 'Approval requested',
  'approval.resolved': 'Decision recorded',
  'message.started': 'Generating a response',
  'message.completed': 'Response saved',
  'tool.started': 'Tool started',
  'tool.completed': 'Tool finished',
  'run.completed': 'Run completed',
  'run.failed': 'Run failed',
  'run.cancelled': 'Run cancelled',
};
const count = (x: unknown) => (typeof x === 'number' ? x.toLocaleString() : '—');
const money = (x: unknown) =>
  typeof x === 'number'
    ? x.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 6 })
    : '—';

function Timeline({ feed }: { feed: Feed }) {
  const rows = feed.entries.filter((e) => e.type !== 'usage.updated');
  if (!rows.length)
    return (
      <p className="p-5 text-sm text-muted-foreground">
        Activity will appear here when the run starts.
      </p>
    );
  return (
    <ol className="px-5 py-4" aria-label="Run timeline">
      {rows.map((e, i) => {
        const d = e.data;
        const waiting = feed.pending.some((p) => p.id === e.id);
        const bad = e.type === 'run.failed' || d.ok === false;
        const Icon = bad
          ? WarningTriangle
          : waiting
            ? Clock
            : e.type.startsWith('tool.')
              ? Code
              : e.type.startsWith('approval.')
                ? ShieldCheck
                : e.type.startsWith('workspace.')
                  ? Folder
                  : e.type === 'patch.ready'
                    ? GitCompare
                    : e.type.startsWith('message.')
                      ? Sparks
                      : Check;
        const label =
          e.type === 'approval.resolved'
            ? d.approved
              ? 'Approved'
              : 'Rejected'
            : e.type === 'tool.completed'
              ? d.ok
                ? 'Tool completed'
                : 'Tool failed'
              : (labels[e.type] ?? e.type);
        const detail = [
          d.tool,
          d.path,
          typeof d.exitCode === 'number' ? 'exit ' + d.exitCode : null,
          d.stopReason,
        ]
          .filter((x) => typeof x === 'string' && x)
          .join(' · ');
        return (
          <li key={e.id} className="relative flex min-h-12 items-start gap-3 pb-3 last:pb-0">
            {i + 1 < rows.length && (
              <span className="absolute top-6 bottom-0 left-3 border-l border-border" />
            )}
            <span
              className={
                'grid size-6 shrink-0 place-items-center rounded-full ' +
                (bad
                  ? 'bg-destructive/10 text-destructive'
                  : waiting
                    ? 'bg-amber-500/15 text-[color:var(--status-warning)]'
                    : e.type === 'run.completed'
                      ? 'bg-brand/15 text-brand'
                      : 'bg-muted text-muted-foreground')
              }
            >
              <Icon aria-hidden className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1 text-sm leading-6">
              <p>{label}</p>
              {detail && (
                <p className="font-mono text-xs text-muted-foreground [overflow-wrap:anywhere]">
                  {detail}
                </p>
              )}
            </div>
            {typeof d.turn === 'number' && (
              <span className="text-xs leading-6 text-muted-foreground">Turn {d.turn}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Changes({ path, feed }: { path: Run; feed: Feed }) {
  const files = [
    ...new Set(
      feed.entries.filter((e) => e.type === 'workspace.changed').map((e) => String(e.data.path))
    ),
  ];
  const ready = feed.entries.some((e) => e.type === 'patch.ready');
  const patch = useQuery({
    queryKey: ['session-patch', path],
    queryFn: ({ signal }) => sessions.patch(path, signal),
    enabled: ready,
    retry: false,
    gcTime: 0,
  });
  const lines = patch.data?.patch.split('\n') ?? [];
  return (
    <div className="space-y-4 p-4 text-sm">
      {files.length > 0 && (
        <ul aria-label="Written files">
          {files.map((f) => (
            <li
              key={f}
              className="flex items-center gap-2 py-1 font-mono text-xs [overflow-wrap:anywhere]"
            >
              <Code className="size-4 shrink-0 text-brand" />
              {f}
            </li>
          ))}
        </ul>
      )}
      {!ready ? (
        <p className="text-muted-foreground">
          No saved patch for this run. Enable <code>savePatch</code> on the workspace agent to
          capture a diff.
        </p>
      ) : patch.error ? (
        <p role="alert">
          {errorMessage(patch.error)}{' '}
          <Button variant="outline" size="xs" onClick={() => void patch.refetch()}>
            Try again
          </Button>
        </p>
      ) : patch.isPending ? (
        <p>Loading patch…</p>
      ) : (
        <>
          {patch.data.truncated && (
            <p role="status" className="text-[color:var(--status-warning)]">
              The patch was truncated. Review the full workspace before applying it.
            </p>
          )}
          {patch.data.patch ? (
            <>
              <div className="flex items-center gap-2 text-xs">
                <span className="mr-auto font-medium">Git diff</span>
                <span className="text-[color:var(--status-good)]">
                  +{lines.filter((l) => l.startsWith('+') && !l.startsWith('+++')).length}
                </span>
                <span className="text-[color:var(--status-critical)]">
                  −{lines.filter((l) => l.startsWith('-') && !l.startsWith('---')).length}
                </span>
              </div>
              <pre
                tabIndex={0}
                aria-label="Git patch"
                className="overflow-x-auto rounded-lg border border-border bg-background py-2 font-mono text-xs leading-6"
              >
                {lines.map((l, i) => (
                  <span
                    key={i}
                    className={
                      'block w-max min-w-full px-3 ' +
                      (l.startsWith('+++') || l.startsWith('---')
                        ? 'text-muted-foreground'
                        : l.startsWith('+')
                          ? 'bg-emerald-500/10 text-[color:var(--status-good)]'
                          : l.startsWith('-')
                            ? 'bg-red-500/10 text-[color:var(--status-critical)]'
                            : l.startsWith('@@')
                              ? 'bg-sky-500/10 text-[color:var(--chart-muted)]'
                              : '')
                    }
                  >
                    {l || ' '}
                  </span>
                ))}
              </pre>
            </>
          ) : (
            <p>No changes in the saved patch.</p>
          )}
        </>
      )}
    </div>
  );
}

function usageTotal(entries: Progress[]) {
  const value = entries.find((e) => e.type === 'usage.updated' && e.data.total)?.data.total;
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : undefined;
}
function Usage({ session, feed }: { session: Session; feed: Feed }) {
  const u = session.used,
    b = session.budget;
  const rows = feed.entries.filter(
    (e) => e.type === 'usage.updated' && typeof e.data.turn === 'number'
  );
  const total = usageTotal(feed.entries);
  const stats: [string, number, number | undefined][] = [
    ['Runs', session.turns.length, b.maxRuns],
    ['Reported tokens', u.tokens, b.maxTokens],
    ['Tool calls', u.toolCalls, b.maxToolCalls],
    ['Sandbox jobs', u.sandboxJobs, b.maxSandboxJobs],
    ['Estimated cost', u.estimatedCostUSD, b.maxCostUSD],
  ];
  return (
    <div className="space-y-5 p-5 text-sm">
      <h4 className="font-medium">Selected run</h4>
      {rows.length ? (
        <table className="w-full text-right text-xs tabular-nums">
          <thead className="text-muted-foreground">
            <tr>
              <th className="text-left">Turn</th>
              <th>Input</th>
              <th>Output</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id} className="border-b border-border">
                <td className="py-2 text-left">{count(e.data.turn)}</td>
                <td>{count(e.data.inputTokens)}</td>
                <td>{count(e.data.outputTokens)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="text-muted-foreground">No token counts reported yet.</p>
      )}
      {total && (
        <p className="text-xs">
          {count(total.tokens)} tokens · {money(total.estimatedCostUSD)} estimated
        </p>
      )}
      <h4 className="font-medium">Session budget</h4>
      {stats.map(([name, used, limit]) => {
        const fmt = name === 'Estimated cost' ? money : count;
        return (
          <div key={name}>
            <div className="flex justify-between gap-2">
              <span>{name}</span>
              <span className="font-mono text-xs">
                {name === 'Estimated cost' && used === 0 && total?.estimatedCostUSD === undefined
                  ? '—'
                  : fmt(used)}
                {limit ? ' / ' + fmt(limit) : ''}
              </span>
            </div>
            {limit && (
              <progress
                aria-label={name}
                className="mt-2 block h-1.5 w-full accent-[var(--brand)]"
                max={limit}
                value={used}
              />
            )}
          </div>
        );
      })}
      <p className="text-xs text-muted-foreground">
        Session totals update after successful runs. Cost uses configured model prices and excludes
        compute and storage.
      </p>
    </div>
  );
}

function Debug({ turn }: { turn: Turn }) {
  const live = active(turn.status);
  const diag = useWorkflowDiagnostics(turn.runId, live);
  const steps = useWorkflowSteps(turn.runId, live);
  const problem = diag.error ?? steps.error;
  return (
    <div className="space-y-4 p-4 text-sm">
      <p>
        Run <CopyableId label="run ID" value={turn.runId} />
      </p>
      {turn.retryOf && (
        <p>
          Retry of <CopyableId label="previous run ID" value={turn.retryOf} />
        </p>
      )}
      <p>
        Status · {turn.status} {turn.stopReason && ' / ' + turn.stopReason}
      </p>
      {diag.data && <p>Workflow · {diag.data.state_reason.replaceAll('_', ' ')}</p>}
      {problem != null && <p role="alert">{errorMessage(problem)}</p>}
      {steps.isPending && <p>Loading diagnostics…</p>}
      <ul>
        {steps.data?.steps.map((step) => {
          const ms =
            step.started_at && step.finished_at
              ? Date.parse(step.finished_at) - Date.parse(step.started_at)
              : null;
          return (
            <li key={step.step_name} className="border-t border-border py-3">
              <p className="font-mono text-xs [overflow-wrap:anywhere]">{step.step_name}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {step.status} · attempt {step.attempt}
                {ms !== null && ms >= 0 && ' · ' + ms + ' ms'}
              </p>
              {step.error && (
                <p className="mt-1 text-xs text-[color:var(--status-critical)] [overflow-wrap:anywhere]">
                  {step.error}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function Inspector({
  session,
  turn,
  path,
  feed,
}: {
  session: Session;
  turn?: Turn;
  path: Run;
  feed: Feed;
}) {
  const [view, setView] = useState<(typeof tabs)[number]['key']>('timeline');
  return (
    <aside
      aria-label="Execution inspector"
      className="flex min-h-0 min-w-0 flex-col overflow-hidden bg-muted/15"
    >
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 px-4">
        <h3 className="text-sm font-semibold">Execution inspector</h3>
        {turn && <CopyableId label="run ID" value={turn.runId} />}
      </div>
      <Tabs
        label="Inspector"
        panelId="run-inspector"
        options={tabs}
        value={view}
        onChange={setView}
        className="px-1 [&_button]:px-2"
      />
      <div
        id="run-inspector"
        role="tabpanel"
        aria-labelledby={tabId('run-inspector', view)}
        className="min-h-64 flex-1 overflow-auto lg:min-h-0"
      >
        {view === 'timeline' ? (
          <Timeline feed={feed} />
        ) : view === 'changes' ? (
          <Changes path={path} feed={feed} />
        ) : view === 'usage' ? (
          <Usage session={session} feed={feed} />
        ) : turn ? (
          <Debug turn={turn} />
        ) : (
          <p className="p-4 text-sm">Select a run to view diagnostics.</p>
        )}
      </div>
    </aside>
  );
}
