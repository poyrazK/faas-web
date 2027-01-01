import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Schema = components['schemas'];
type Job = Schema['AIAgentTrialJob'];
type Request = Schema['AIAgentTrialRequest'];
const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 5,
});
const usd = (value: number) => money.format(value / 100000);
const human = (value: string) => value.replaceAll('_', ' ');
const label = 'flex flex-col gap-1 text-sm font-medium';
const note = 'text-sm text-muted-foreground';
const path = '/v1/apps/{slug}/ai-rollouts/trials';

export function AgentTrials({
  slug,
  revision,
  configFrom,
}: {
  slug: string;
  revision: number;
  configFrom: (data: FormData) => Request['config'];
}) {
  const [edits, setEdits] = useState(0);
  const [id, setId] = useState('');
  const [resume, setResume] = useState('');
  const [approved, setApproved] = useState(false);
  const [input, setInput] = useState({
    order: '1',
    refund_cents: '1200',
    repeats: '3',
    seconds: '300',
    usd: '1',
  });
  const version = revision + '-' + edits;
  const suite = {
    version: 1 as const,
    order: Number(input.order),
    refund_cents: Number(input.refund_cents),
  };
  const fields = [
    ['order', 'Synthetic order number', 1, 999999],
    ['refund_cents', 'Refund amount (cents)', 1, 1000000],
    ['repeats', 'Runs per case and model', 2, 5],
    ['seconds', 'Time limit (seconds)', 15, 600],
    ['usd', 'Spending limit (USD)', 0.00001, 10],
  ] as const;
  const valid = fields.every(([key, , min, max]) => {
    const n = Number(input[key]);
    return (
      n >= min &&
      n <= max &&
      (key === 'usd' ? /^\d+(\.\d{1,5})?$/.test(input[key]) : Number.isInteger(n))
    );
  });
  const post = (body: Request) => unwrap(api.POST(path, { params: { path: { slug } }, body }));
  const quote = useMutation({
    mutationFn: async ({ body }: { body: Request; version: string }) => post(body),
    retry: false,
  });
  const run = useMutation({
    mutationFn: post,
    retry: false,
    onError: (_, body) => setId(body.id ?? ''),
    onSuccess: (job) => {
      setId(job.plan.request.id ?? '');
      setApproved(false);
      quote.reset();
    },
  });
  const job = useQuery({
    queryKey: ['agent-trial', slug, id],
    enabled: !!id,
    retry: false,
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/ai-rollouts/trials/{trial}', {
          params: { path: { slug, trial: id } },
          signal,
        })
      ),
    refetchInterval: (q) =>
      q.state.error || !['pending', 'running'].includes(q.state.data?.state ?? '') ? false : 2000,
  });
  const pending =
    !!id && !job.isError && (!job.data || ['running', 'pending'].includes(job.data.state));
  const plan = quote.variables?.version === version ? quote.data?.plan : undefined;
  function preview(form: HTMLFormElement) {
    const config = configFrom(new FormData(form));
    delete config.max_pass_loss_pp;
    setApproved(false);
    run.reset();
    setId('');
    quote.mutate({
      version,
      body: {
        config,
        suite,
        repeats: Number(input.repeats),
        budget_millicents: Math.round(Number(input.usd) * 100000),
        max_seconds: Number(input.seconds),
      },
    });
  }
  return (
    <details data-trials className="rounded-md border p-4 sm:col-span-2">
      <summary className="cursor-pointer text-sm font-medium">
        Test model choices with simulated tools
      </summary>
      <div className="mt-3 space-y-3 text-sm">
        <p className={note}>
          Compare the two primary models on a refund timeout, a missing order and a status lookup.
          Each run starts with a fresh simulated ledger. No real tool runs or traffic changes.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {fields.map(([key, title]) => (
            <label className={label} key={key}>
              {title}
              <Input
                inputMode={key === 'usd' ? 'decimal' : 'numeric'}
                value={input[key]}
                disabled={pending || run.isPending}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.preventDefault();
                }}
                onChange={(e) => {
                  setInput({ ...input, [key]: e.target.value });
                  setEdits(edits + 1);
                  setApproved(false);
                }}
              />
            </label>
          ))}
        </div>
        {!valid && (
          <p role="alert">
            Use order 1–999999, 1–1000000 cents, 2–5 runs, 15–600 seconds and up to $10 with at most
            five decimal places.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!valid || pending || quote.isPending || run.isPending}
            onClick={(e) => preview(e.currentTarget.form as HTMLFormElement)}
          >
            Review trial cost
          </Button>
          {valid && (
            <a
              className="underline"
              download="support-suite.json"
              href={
                'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(suite))
              }
            >
              Save synthetic suite
            </a>
          )}
        </div>
        {quote.isError && (
          <p role="alert">
            Check the live build, prompt variables, app bindings and model pricing. Use managed
            OpenAI primary targets.
          </p>
        )}
        {plan && (
          <div className="space-y-2">
            <p>
              <strong>
                {plan.control.model} → {plan.candidate.model}
              </strong>{' '}
              · Up to {plan.max_calls} provider calls and {usd(plan.max_millicents)} within{' '}
              {plan.request.max_seconds} seconds.
            </p>
            <p className={note}>
              The trial sends the live prompt text and synthetic tickets to both providers. It uses
              fixed tool definitions and generation limits. No fallback or automatic retries. The
              estimate reserves the largest supported input for each call.
            </p>
            <Evidence plan={plan} />
            {plan.max_millicents > plan.request.budget_millicents ? (
              <p role="alert">
                This exceeds the spending limit. Reduce repeats or adjust the limit and review
                again.
              </p>
            ) : (
              <>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={approved}
                    onChange={(e) => setApproved(e.target.checked)}
                  />{' '}
                  I approve sending this prompt and spending up to{' '}
                  {usd(plan.request.budget_millicents)} on one simulation.
                </label>
                <Button
                  type="button"
                  size="sm"
                  disabled={!approved || run.isPending || run.isError}
                  onClick={() => run.mutate(plan.request)}
                >
                  Run paid simulation
                </Button>
              </>
            )}
          </div>
        )}
        {run.isError && (
          <p role="alert">
            Approval could not be confirmed. Check the trial ID before requesting another quote.
          </p>
        )}
        {id && <p className="break-all">Trial {id}</p>}
        {!pending && (
          <details>
            <summary className="cursor-pointer">Review a previous trial</summary>
            <label className={label}>
              Trial ID
              <Input
                value={resume}
                onChange={(e) => setResume(e.target.value.trim())}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.preventDefault();
                }}
              />
            </label>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={run.isPending || quote.isPending || !/^[a-f0-9-]{36}$/.test(resume)}
              onClick={() => {
                quote.reset();
                run.reset();
                setApproved(false);
                setId(resume);
                if (resume === id) void job.refetch();
              }}
            >
              Load report
            </Button>
          </details>
        )}
        {pending && <p role="status">Running the comparison…</p>}
        {job.isError && (
          <p role="alert">
            Trial unavailable.{' '}
            <button type="button" onClick={() => void job.refetch()} className="underline">
              Check again
            </button>
          </p>
        )}
        {job.data?.state === 'interrupted' && (
          <p role="alert">Interrupted trial. Costs may have been incurred. No automatic retry.</p>
        )}
        {job.data?.report && <TrialReport job={job.data} />}
      </div>
    </details>
  );
}

function Evidence({ plan }: { plan: Job['plan'] }) {
  return (
    <details>
      <summary className="cursor-pointer">Review versions and limits</summary>
      <pre className="max-h-60 overflow-auto whitespace-pre-wrap break-all rounded border p-2 text-xs">
        {JSON.stringify(plan, null, 2)}
      </pre>
    </details>
  );
}

export function TrialReport({ job }: { job: Job }) {
  const r = job.report;
  if (!r) return null;
  const arms = ['control', 'candidate'] as const;
  return (
    <div className="space-y-3">
      <h4 className="font-medium" role="status">
        {r.action === 'hold'
          ? 'Hold this change'
          : job.stale || r.action === 'inconclusive'
            ? 'Inconclusive'
            : 'Consider a manual canary'}
      </h4>
      {job.stale && (
        <p role="alert">
          The original configuration is no longer verified. Run a fresh comparison.
        </p>
      )}
      {r.stop && <p>Stopped · {human(r.stop)}</p>}
      <p className={note}>
        Real model choices · simulated tools · {r.calls} provider calls. This report cannot approve
        a canary or verify live side effects.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr>
              <th>Primary</th>
              <th>Passed</th>
              <th>Failed</th>
              <th>Inconclusive</th>
              <th>Passed every run</th>
              <th>Spent or reserved</th>
            </tr>
          </thead>
          <tbody>
            {arms.map((k) => (
              <tr key={k}>
                <th>
                  {k} · {job.plan[k].model}
                </th>
                <td>{r[k].passed}</td>
                <td>{r[k].failed}</td>
                <td>{r[k].inconclusive}</td>
                <td>{r[k].consistent_cases}/3 cases</td>
                <td>{usd(r[k].charged_or_reserved_millicents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {arms.map((k) => (
        <details key={k} open={r[k].failed > 0}>
          <summary className="cursor-pointer">
            {k === 'candidate' ? 'Candidate' : 'Control'} run details
          </summary>
          {r[k].trials?.map((t) => (
            <details key={t.case + t.repeat} className="my-2 pl-3" open={t.status === 'failed'}>
              <summary className="cursor-pointer">
                {human(t.case)} · Run {t.repeat} · {t.status}
              </summary>
              <ol className="list-decimal pl-5">
                {t.steps.map((s) => (
                  <li key={s.step} className="break-words">
                    {human(s.action)} · {human(s.reason)}
                    {s.arguments && ' · ' + s.arguments} · {s.simulated_writes} simulated writes
                    {s.served_model && ' · ' + s.served_model}
                  </li>
                ))}
              </ol>
            </details>
          ))}
        </details>
      ))}
      <Evidence plan={job.plan} />
    </div>
  );
}
