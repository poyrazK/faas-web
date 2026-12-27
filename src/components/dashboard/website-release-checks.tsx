import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api, unwrap } from '@/lib/api/client';
import type { Deployment } from '@/lib/api/queries';
import { isDefaultScope, isRolloutInFlight } from '@/lib/deployment-history-view';
import { deploymentPhase } from '@/lib/deployment-status';
import { versionName } from './app-overview-words';

const PATH_LIMIT = 2048;
const UUID_PATTERN =
  /^(?:[a-f0-9]{32}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/;
const CHECK_ENDPOINT = '/v1/apps/{slug}/deployments/{deployment}/response-check' as const;
const RELEASES_ENDPOINT = '/v1/apps/{slug}/deployments' as const;
const CAPABILITIES_ENDPOINT = '/v1/deployments/response-check/capabilities' as const;

interface WebsiteReleaseChecksProps {
  slug: string;
  releases: { data?: readonly Deployment[]; isPending: boolean; error?: unknown };
  onOpenDeployment?: (id: string) => void;
}

/** Use explicit traffic weights. Do not use creation recency as evidence of traffic. */
export function chooseWebsiteReleases(deployments: readonly Deployment[]) {
  const live = deployments.filter(
    (deployment) =>
      isDefaultScope(deployment) &&
      deploymentPhase(deployment.status) === 'live' &&
      deployment.rollout_state !== 'aborted'
  );
  const serving = live.filter((deployment) => deployment.traffic_percent === 100);
  // A positive split or another pending rollout makes this an ambiguous baseline.
  if (
    serving.length !== 1 ||
    live.some(
      (deployment) =>
        isRolloutInFlight(deployment) ||
        (deployment.id !== serving[0].id && deployment.traffic_percent !== 0)
    )
  ) {
    return { baseline: undefined, candidates: [] };
  }
  const baseline = serving[0];
  if (!UUID_PATTERN.test(baseline.app_id) || !UUID_PATTERN.test(baseline.id)) {
    return { baseline: undefined, candidates: [] };
  }
  const candidates = live
    .filter((deployment) => {
      const newer =
        deployment.revision != null && baseline.revision != null
          ? deployment.revision > baseline.revision
          : Date.parse(deployment.created_at) > Date.parse(baseline.created_at);
      return (
        newer &&
        deployment.app_id === baseline.app_id &&
        UUID_PATTERN.test(deployment.id) &&
        deployment.traffic_percent === 0
      );
    })
    .sort(
      (a, b) =>
        (b.revision ?? 0) - (a.revision ?? 0) || Date.parse(b.created_at) - Date.parse(a.created_at)
    );
  return { baseline, candidates };
}

function unsafePathCharacters(path: string) {
  return (
    /[\\?#\s]/u.test(path) || [...path].some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)
  );
}

export function readWebsitePaths(entries: readonly string[]): string[] | null {
  const paths = entries.map((value) => value.trim()).filter(Boolean);
  if (!paths.length || paths.length > 3) return null;
  for (const path of paths) {
    if (
      !path.startsWith('/') ||
      path.startsWith('//') ||
      unsafePathCharacters(path) ||
      /%(?:2f|5c)/i.test(path) ||
      new TextEncoder().encode(path).length > PATH_LIMIT
    ) {
      return null;
    }
    try {
      const decoded = decodeURIComponent(path);
      if (unsafePathCharacters(decoded) || decoded.split('/').some((s) => s === '.' || s === '..'))
        return null;
    } catch {
      return null;
    }
  }
  return [...new Set(paths)];
}

type Probe =
  { kind: 'response'; status: number; body: string; truncated: boolean } | { kind: 'unavailable' };
type RouteResult = { path: string; baseline: Probe; candidate: Probe };

async function checkDeployment(
  slug: string,
  deployment: Deployment,
  path: string,
  signal: AbortSignal
): Promise<Probe> {
  try {
    const response = await unwrap(
      api.POST(CHECK_ENDPOINT, {
        params: { path: { slug, deployment: deployment.id } },
        body: { app_id: deployment.app_id, scope: 'default', path },
        signal,
      })
    );
    // A 200 API response is only the envelope. Reject evidence for any other target.
    if (
      response.app_id !== deployment.app_id ||
      response.deployment_id !== deployment.id ||
      response.scope !== 'default' ||
      !Number.isInteger(response.http_status) ||
      response.http_status < 200 ||
      response.http_status > 599 ||
      typeof response.body !== 'string' ||
      typeof response.body_truncated !== 'boolean'
    ) {
      return { kind: 'unavailable' };
    }
    return {
      kind: 'response',
      status: response.http_status,
      body: response.body,
      truncated: response.body_truncated,
    };
  } catch {
    return { kind: 'unavailable' };
  }
}

function compareRoute({ baseline, candidate }: RouteResult) {
  if (baseline.kind !== 'response' || candidate.kind !== 'response') return 'Not compared';
  if (baseline.status !== candidate.status) return 'Status changed';
  if (candidate.status >= 300 && candidate.status < 400) return 'Redirect destination not checked';
  if (candidate.status >= 400) return 'Both returned an error';
  if (baseline.truncated || candidate.truncated) return 'Same status; response too long to compare';
  return baseline.body === candidate.body
    ? 'Same status and response text'
    : 'Response text changed';
}

function ProbeStatus({ probe }: { probe: Probe }) {
  if (probe.kind === 'unavailable')
    return <span className="text-muted-foreground">Not verified</span>;
  return <span className="font-mono">HTTP {probe.status}</span>;
}

function ReleasePairChecks({
  slug,
  baseline,
  candidate,
}: {
  slug: string;
  baseline: Deployment;
  candidate: Deployment;
}) {
  const formId = useId();
  const ongoing = useRef<AbortController | null>(null);
  const [inputs, setInputs] = useState(['/', '', '']);
  const [results, setResults] = useState<RouteResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState('');

  useEffect(() => () => ongoing.current?.abort(), []);

  async function run(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (ongoing.current) return;
    const paths = readWebsitePaths(inputs);
    setIssue('');
    setResults(null);
    if (!paths) {
      setIssue('Enter one to three paths starting with /, without a host, query, or fragment.');
      return;
    }

    const controller = new AbortController();
    ongoing.current = controller;
    setBusy(true);
    async function pairStillCurrent() {
      const listing = await unwrap(
        api.GET(RELEASES_ENDPOINT, {
          params: { path: { slug }, query: { limit: 50 } },
          cache: 'no-store',
          signal: controller.signal,
        })
      );
      const current = chooseWebsiteReleases(listing.items);
      return (
        current.baseline?.id === baseline.id &&
        current.baseline.app_id === baseline.app_id &&
        current.candidates.some((release) => release.id === candidate.id)
      );
    }

    try {
      const capability = await unwrap(
        api.GET(CAPABILITIES_ENDPOINT, { signal: controller.signal })
      );
      if (capability.protocol_version !== 1 || !capability.available) {
        if (!controller.signal.aborted) setIssue('Deployment response checks are unavailable.');
        return;
      }
      if (!(await pairStillCurrent())) {
        if (!controller.signal.aborted)
          setIssue('Live or staged traffic changed. Refresh the overview and try again.');
        return;
      }
      const output: RouteResult[] = [];
      for (const path of paths) {
        if (controller.signal.aborted) return;
        const [liveResult, stagedResult] = await Promise.all([
          checkDeployment(slug, baseline, path, controller.signal),
          checkDeployment(slug, candidate, path, controller.signal),
        ]);
        output.push({ path, baseline: liveResult, candidate: stagedResult });
      }
      if (controller.signal.aborted) return;
      if (!(await pairStillCurrent())) {
        if (!controller.signal.aborted)
          setIssue('Live or staged traffic changed during the check. No comparison was kept.');
        return;
      }
      if (!controller.signal.aborted) setResults(output);
    } catch {
      if (!controller.signal.aborted) setIssue('Could not verify the comparison. Try again.');
    } finally {
      if (!controller.signal.aborted) {
        ongoing.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <>
      <form
        className="grid gap-3"
        onSubmit={(event) => void run(event)}
        aria-label="Compare key routes"
      >
        <fieldset className="grid gap-2 sm:grid-cols-3" disabled={busy}>
          <legend className="mb-2 text-sm font-medium">Key paths</legend>
          {inputs.map((value, index) => (
            <label key={index} htmlFor={`${formId}-${index}`} className="grid gap-1.5">
              <span className="text-xs text-muted-foreground">
                Path {index + 1}
                {index > 0 ? ' (optional)' : ''}
              </span>
              <Input
                id={`${formId}-${index}`}
                value={value}
                placeholder={['/', '/pricing', '/signup'][index]}
                maxLength={PATH_LIMIT}
                onChange={(event) => {
                  const next = event.currentTarget.value;
                  setInputs(inputs.map((entry, i) => (index === i ? next : entry)));
                  setResults(null);
                  setIssue('');
                }}
              />
            </label>
          ))}
        </fieldset>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" variant="outline" type="submit" disabled={busy}>
            Compare routes
          </Button>
          <span role="status" className="text-xs text-muted-foreground">
            {busy ? 'Checking both deployments…' : !results && !issue ? 'Not checked yet' : ''}
          </span>
        </div>
        {issue && (
          <p role="alert" className="text-sm text-muted-foreground">
            {issue}
          </p>
        )}
      </form>
      {results && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Response checks for the selected deployments</caption>
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b border-border">
                <th scope="col" className="p-2">
                  Path
                </th>
                <th scope="col" className="p-2">
                  Live {versionName(baseline)}
                </th>
                <th scope="col" className="p-2">
                  Staged {versionName(candidate)}
                </th>
                <th scope="col" className="p-2">
                  Comparison
                </th>
              </tr>
            </thead>
            <tbody>
              {results.map((row) => (
                <tr key={row.path} className="border-b border-border last:border-0">
                  <th scope="row" className="max-w-44 break-all p-2 font-mono font-normal">
                    {row.path}
                  </th>
                  <td className="p-2">
                    <ProbeStatus probe={row.baseline} />
                  </td>
                  <td className="p-2">
                    <ProbeStatus probe={row.candidate} />
                  </td>
                  <td className="p-2">{compareRoute(row)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function WebsiteReleaseChecks({
  slug,
  releases,
  onOpenDeployment,
}: WebsiteReleaseChecksProps) {
  const candidateInputId = useId();
  const [selected, setSelected] = useState('');
  const { baseline, candidates } = chooseWebsiteReleases(releases.data ?? []);
  const candidate = candidates.find(({ id }) => id === selected) ?? candidates[0];
  const unavailable = releases.isPending
    ? 'Loading deployment traffic…'
    : releases.error
      ? 'Deployment traffic could not be checked.'
      : !baseline
        ? 'A single confirmed deployment at 100% traffic is needed.'
        : !candidate
          ? 'Stage a newer deployment at 0% traffic to compare routes.'
          : '';

  return (
    <section className="grid gap-3 border-t border-border pt-4" aria-label="Before promoting">
      <div>
        <h3 className="text-sm font-medium">Before promoting</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Compare up to three HTTP responses from the live and staged deployments.
        </p>
      </div>
      {unavailable ? (
        <p role="status" className="text-sm text-muted-foreground">
          {unavailable}
        </p>
      ) : (
        baseline &&
        candidate && (
          <>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span>
                Live <strong>{versionName(baseline)}</strong>
              </span>
              <label htmlFor={candidateInputId}>Staged</label>
              <select
                id={candidateInputId}
                value={candidate.id}
                onChange={(event) => setSelected(event.currentTarget.value)}
                className="rounded-md border border-border bg-background px-2 py-1"
              >
                {candidates.map((deployment) => (
                  <option key={deployment.id} value={deployment.id}>
                    {versionName(deployment)} · 0% traffic
                  </option>
                ))}
              </select>
              {onOpenDeployment && (
                <Button size="sm" variant="ghost" onClick={() => onOpenDeployment(candidate.id)}>
                  Open staged deployment
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              These owner-authorized GETs can wake your app. They do not check public routing,
              browser rendering, assets, or redirect destinations.
            </p>
            <ReleasePairChecks
              key={`${slug}:${baseline.id}:${candidate.id}`}
              slug={slug}
              baseline={baseline}
              candidate={candidate}
            />
          </>
        )
      )}
    </section>
  );
}
