import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import {
  analyticsDashboardCardLimit,
  dashboardCardKey,
  dashboardCards,
  useAnalyticsDashboards,
  useSaveAnalyticsDashboard,
  type AnalyticsDashboardCard,
  type Scope,
} from '@/lib/api/product-analytics';
import { reportField } from './product-report-controls';

export function PinAnalyticsDashboardCard({
  scope,
  card,
}: {
  scope: Scope;
  card: AnalyticsDashboardCard;
}) {
  const [selected, setSelected] = useState('');
  const list = useAnalyticsDashboards(scope);
  const save = useSaveAnalyticsDashboard(scope);
  const dashboards = list.data?.dashboards ?? [];
  const board = dashboards.find(({ id }) => id === selected);
  const cards = board ? dashboardCards(board) : [];
  const alreadyPinned = cards.some((item) => dashboardCardKey(item) === dashboardCardKey(card));
  const full = cards.length >= analyticsDashboardCardLimit;
  const dashboardSearch = {
    tab: 'analytics',
    analyticsView: 'dashboards',
    env: scope.environment === 'production' ? undefined : scope.environment,
    analyticsOrg: scope.organization,
    analyticsAccount: scope.organization ? undefined : scope.accountId,
  } as const;

  if (list.isPending) return <LoadingState message="Loading dashboards…" />;
  if (list.isError) return <ErrorState error={list.error} onRetry={() => void list.refetch()} />;
  if (dashboards.length === 0) {
    return (
      <Link
        className="w-fit text-sm text-brand hover:underline"
        to="/dashboard/projects/$projectSlug"
        params={{ projectSlug: scope.slug }}
        search={dashboardSearch}
      >
        {'retention_recovery_trend' in card
          ? 'Create a dashboard to pin this trend'
          : 'Create a dashboard to pin this comparison'}
      </Link>
    );
  }

  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (board && !alreadyPinned && !full && !save.isPending) {
          save.mutate({ dashboard: board.id, revision: board.revision, cards: [...cards, card] });
        }
      }}
    >
      <label className={reportField}>
        Dashboard
        <Select
          value={board?.id ?? ''}
          disabled={save.isPending}
          onChange={(event) => {
            save.reset();
            setSelected(event.target.value);
          }}
        >
          <option value="">Choose a dashboard</option>
          {[...dashboards]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
        </Select>
      </label>
      <Button
        size="sm"
        variant="outline"
        type="submit"
        busy={save.isPending}
        disabled={!board || alreadyPinned || full}
      >
        Pin to dashboard
      </Button>
      {board && alreadyPinned && (
        <p role="status" className="w-full text-sm text-muted-foreground">
          {save.isSuccess ? 'Pinned to ' : 'Already pinned to '}
          {board.name}.{' '}
          <Link
            className="text-brand hover:underline"
            to="/dashboard/projects/$projectSlug"
            params={{ projectSlug: scope.slug }}
            search={{ ...dashboardSearch, report: board.id }}
          >
            Open dashboard
          </Link>
        </p>
      )}
      {full && !alreadyPinned && (
        <p className="w-full text-sm text-muted-foreground">
          This dashboard holds up to {analyticsDashboardCardLimit} cards.
        </p>
      )}
      {save.isError && <ErrorState error={save.error} />}
    </form>
  );
}
