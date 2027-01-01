import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { CopyIconButton } from '@/components/ui/copy-button';
import { Select } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { errorMessage } from '@/lib/api/errors';
import {
  analyticsDashboardCardLimit,
  dashboardCardKey,
  dashboardCards,
  useAnalyticsDashboards,
  useRefreshAnalyticsDashboard,
  useSaveAnalyticsDashboard,
  useSavedInsights,
  type AnalyticsDashboard,
  type AnalyticsDashboardCard,
  type Scope,
} from '@/lib/api/product-analytics';
import { DashboardReportCard, dashboardReportType } from './dashboard-report-card';
import { DashboardFixRetentionCard } from './dashboard-fix-retention-card';
import { DashboardRetentionFollowUpCard } from './dashboard-retention-follow-up-card';
import { DashboardRetentionRecoveryTrendCard } from './dashboard-retention-recovery-trend-card';
import { reportField, reportPanel } from './product-report-controls';

export function ProductAnalyticsDashboards({
  scope,
  dashboardId,
  shareUrl,
  onDashboard,
}: {
  scope: Scope;
  dashboardId?: string;
  shareUrl?: string;
  onDashboard: (id?: string) => void;
}) {
  const list = useAnalyticsDashboards(scope);
  const board = list.data?.dashboards.find(({ id }) => id === dashboardId);
  if (list.isPending) return <LoadingState message="Loading dashboards…" />;
  if (list.isError) return <ErrorState error={list.error} onRetry={() => void list.refetch()} />;

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <section className={reportPanel} aria-label="Analytics dashboards">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <label className={reportField}>
            Open a dashboard
            <Select
              value={board?.id ?? ''}
              onChange={(event) => onDashboard(event.target.value || undefined)}
            >
              <option value="">New dashboard</option>
              {[...list.data.dashboards]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
            </Select>
          </label>
          {dashboardId && (
            <Button variant="outline" size="sm" onClick={() => onDashboard()}>
              New dashboard
            </Button>
          )}
        </div>
        {dashboardId && !board && (
          <p role="alert" className="text-sm text-muted-foreground">
            This dashboard is unavailable in the selected environment.
          </p>
        )}
        {!dashboardId && <CreateDashboard scope={scope} onCreated={onDashboard} />}
      </section>
      {board && (
        <DashboardBoard
          key={board.id}
          scope={scope}
          board={board}
          shareUrl={shareUrl}
          onRefresh={() => list.refetch()}
        />
      )}
    </div>
  );
}

function CreateDashboard({ scope, onCreated }: { scope: Scope; onCreated: (id: string) => void }) {
  const [name, setName] = useState('');
  const save = useSaveAnalyticsDashboard(scope);
  return (
    <form
      className="flex flex-wrap items-end gap-3 border-t border-border pt-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim() && !save.isPending) {
          save.mutate({ name: name.trim() }, { onSuccess: ({ id }) => onCreated(id) });
        }
      }}
    >
      <label className={reportField}>
        Dashboard name
        <Input
          required
          maxLength={128}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <Button type="submit" size="sm" busy={save.isPending} disabled={!name.trim()}>
        Create dashboard
      </Button>
      {save.isError && (
        <p role="alert" className="w-full text-sm text-status-critical">
          {errorMessage(save.error)}
        </p>
      )}
    </form>
  );
}

function DashboardBoard({
  scope,
  board,
  shareUrl,
  onRefresh,
}: {
  scope: Scope;
  board: AnalyticsDashboard;
  shareUrl?: string;
  onRefresh: () => Promise<unknown>;
}) {
  const reports = useSavedInsights(scope, true, true);
  const save = useSaveAnalyticsDashboard(scope);
  const refreshCards = useRefreshAnalyticsDashboard(scope);
  const [selected, setSelected] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const cards = dashboardCards(board);
  const eligible = (reports.data?.insights ?? []).filter(dashboardReportType);
  const reportByKey = new Map(eligible.map((report) => [report.key, report]));
  const pinOptions = eligible.filter(({ key }) => !board.report_keys.includes(key));
  const selectedOption = pinOptions.some(({ key }) => key === selected) ? selected : '';
  const atLimit = cards.length >= analyticsDashboardCardLimit;

  function saveOrder(next: AnalyticsDashboardCard[], onSuccess?: () => void) {
    const order = board.cards
      ? { cards: next }
      : { report_keys: next.flatMap((card) => ('report_key' in card ? [card.report_key] : [])) };
    save.mutate({ dashboard: board.id, revision: board.revision, ...order }, { onSuccess });
  }

  function move(index: number, direction: -1 | 1) {
    const reordered = cards.slice();
    [reordered[index], reordered[index + direction]] = [
      reordered[index + direction],
      reordered[index],
    ];
    saveOrder(reordered);
  }

  async function refresh() {
    setRefreshing(true);
    try {
      await Promise.all([onRefresh(), reports.refetch(), refreshCards(cards)]);
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <section className="flex min-w-0 flex-col gap-4" aria-label={board.name}>
      <div className={reportPanel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="min-w-0 break-words text-lg font-semibold">{board.name}</h2>
          <div className="flex items-center gap-2">
            {shareUrl && <CopyIconButton text={shareUrl} label="dashboard link" />}
            {cards.length > 0 && (
              <Button variant="outline" size="sm" busy={refreshing} onClick={() => void refresh()}>
                Refresh dashboard
              </Button>
            )}
          </div>
        </div>
        {reports.isPending && <LoadingState message="Loading saved reports…" />}
        {reports.isError && (
          <ErrorState error={reports.error} onRetry={() => void reports.refetch()} />
        )}
        {reports.isSuccess &&
          (atLimit ? (
            <p className="text-sm text-muted-foreground">
              This dashboard holds up to {analyticsDashboardCardLimit} cards.
            </p>
          ) : pinOptions.length > 0 ? (
            <form
              className="flex flex-wrap items-end gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (selectedOption && !save.isPending) {
                  saveOrder([...cards, { report_key: selectedOption }], () => setSelected(''));
                }
              }}
            >
              <label className={reportField}>
                Saved report
                <Select
                  value={selectedOption}
                  onChange={(event) => setSelected(event.target.value)}
                >
                  <option value="">Choose a saved report</option>
                  {pinOptions.map((report) => (
                    <option key={report.key} value={report.key}>
                      {report.name || report.key} · {dashboardReportType(report)}
                    </option>
                  ))}
                </Select>
              </label>
              <Button
                type="submit"
                variant="outline"
                size="sm"
                disabled={!selectedOption || save.isPending}
              >
                Pin report
              </Button>
            </form>
          ) : eligible.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Save a Trend, Funnel, or Retention report to add it here.
            </p>
          ) : null)}
        {save.isError && (
          <p role="alert" className="text-sm text-status-critical">
            {errorMessage(save.error)}
          </p>
        )}
      </div>
      {cards.length > 0 && (
        <ul aria-label="Pinned reports" className="grid min-w-0 items-start gap-4 xl:grid-cols-2">
          {cards.map((card, index) => {
            const key = dashboardCardKey(card);
            const actions = (name: string) => (
              <div className="flex flex-wrap gap-1 border-t border-border pt-2">
                <Button
                  variant="ghost"
                  size="xs"
                  disabled={index === 0 || save.isPending}
                  aria-label={'Move ' + name + ' up'}
                  onClick={() => move(index, -1)}
                >
                  Move up
                </Button>
                <Button
                  variant="ghost"
                  size="xs"
                  disabled={index === cards.length - 1 || save.isPending}
                  aria-label={'Move ' + name + ' down'}
                  onClick={() => move(index, 1)}
                >
                  Move down
                </Button>
                <Button
                  variant="ghost"
                  size="xs"
                  disabled={save.isPending}
                  aria-label={'Unpin ' + name}
                  onClick={() => saveOrder(cards.filter((_, position) => position !== index))}
                >
                  Unpin
                </Button>
              </div>
            );
            if ('fix_retention' in card) {
              return (
                <li key={key} className={reportPanel}>
                  <DashboardFixRetentionCard
                    scope={scope}
                    fix={card.fix_retention}
                    actions={actions}
                  />
                </li>
              );
            }
            if ('retention_follow_up' in card) {
              return (
                <li key={key} className={reportPanel}>
                  <DashboardRetentionFollowUpCard
                    scope={scope}
                    comparison={card.retention_follow_up}
                    actions={actions}
                  />
                </li>
              );
            }
            if ('retention_recovery_trend' in card) {
              return (
                <li key={key} className={reportPanel}>
                  <DashboardRetentionRecoveryTrendCard
                    scope={scope}
                    trend={card.retention_recovery_trend}
                    actions={actions}
                  />
                </li>
              );
            }
            const report = reportByKey.get(card.report_key);
            const name = report?.name || card.report_key;
            return (
              <li key={key} className={reportPanel}>
                {report ? (
                  <DashboardReportCard scope={scope} report={report} />
                ) : reports.isPending ? (
                  <LoadingState message="Loading saved report…" />
                ) : (
                  <>
                    <h3 className="break-all font-semibold">{name}</h3>
                    <p className="text-sm text-muted-foreground">
                      This saved report is unavailable.
                    </p>
                  </>
                )}
                {actions(name)}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
