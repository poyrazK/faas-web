import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Timestamp } from '@/components/ui/timestamp';
import { useAppDeployments } from '@/lib/api/queries';
import { versionStatus } from '@/lib/deployment-history-view';
import { deploymentLabel } from '../deployment-promote';
import { InlinePhase, queryPhase } from '../primitives';
import { isDeploymentId, sameDeploymentId } from './panels';

export function ReleaseBaselinePicker({
  slug,
  deploymentId,
  against,
  onSelect,
}: {
  slug: string;
  deploymentId: string;
  against?: string;
  onSelect: (id: string) => void;
}) {
  const [search, setSearch] = useState('');
  const history = useAppDeployments(slug);
  const filter = search.trim().toLowerCase();
  const rows = (history.data?.pages.flatMap((page) => page.items) ?? []).filter((row) => {
    if (sameDeploymentId(row.id, deploymentId)) return false;
    return [deploymentLabel(row), row.id, row.commit_sha, row.scope || 'default'].some((value) =>
      value?.toLowerCase().includes(filter)
    );
  });
  const directId =
    isDeploymentId(filter) &&
    !sameDeploymentId(deploymentId, filter) &&
    !rows.some((row) => sameDeploymentId(row.id, filter));
  const phase = queryPhase({ error: history.error, loading: history.isPending });
  const loadOlder = () => void history.fetchNextPage().catch(() => undefined);

  return (
    <div className="mt-3 flex flex-col gap-2 rounded-lg border border-border/60 p-3">
      <label className="flex flex-col gap-1 text-xs font-medium">
        Find a release
        <Input
          type="search"
          placeholder="Version, commit, environment, or ID"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>
      {rows.length > 0 && (
        <ul
          aria-label="Releases to compare"
          className="max-h-48 overflow-y-auto overscroll-contain"
        >
          {rows.map((row) => (
            <li key={row.id} className="border-b border-border/50 last:border-0">
              <button
                type="button"
                aria-pressed={sameDeploymentId(row.id, against)}
                onClick={() => onSelect(row.id)}
                className="flex w-full flex-wrap items-baseline justify-between gap-x-2 rounded-md px-2 py-2 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand aria-pressed:bg-muted"
              >
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-mono text-xs">{deploymentLabel(row)}</span>
                  <span className="text-xs text-muted-foreground">
                    {row.scope || 'default'} · {versionStatus(row).word}
                    {row.commit_sha ? ` · ${row.commit_sha.slice(0, 7)}` : ''}
                  </span>
                </span>
                <Timestamp value={row.created_at} className="text-xs text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {phase !== 'ready' ? (
        <InlinePhase
          phase={phase}
          error={history.error}
          loadingMessage="Loading releases…"
          onRetry={history.isFetchNextPageError ? loadOlder : () => void history.refetch()}
        />
      ) : rows.length === 0 && !directId ? (
        <p className="text-xs text-muted-foreground">
          {filter ? 'No loaded releases match this search.' : 'No other releases are loaded.'}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {history.hasNextPage && (
          <Button
            type="button"
            size="xs"
            variant="outline"
            busy={history.isFetchingNextPage}
            onClick={loadOlder}
          >
            Load older releases
          </Button>
        )}
        {directId && (
          <Button type="button" size="xs" variant="outline" onClick={() => onSelect(filter)}>
            Compare with this ID
          </Button>
        )}
      </div>
    </div>
  );
}
