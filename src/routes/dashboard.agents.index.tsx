import { createFileRoute, redirect } from '@tanstack/react-router';
import { AgentsPage, type AgentSearch } from '@/components/dashboard/agents/agents-page';
import { featureFlags } from '@/lib/feature-flags';
import { consoleHead } from '@/lib/seo';

export const Route = createFileRoute('/dashboard/agents/')({
  beforeLoad: () => {
    if (!featureFlags.agents) throw redirect({ to: '/dashboard', replace: true });
  },
  component: featureFlags.agents ? AgentRoute : () => null,
  validateSearch: (search: Record<string, unknown>): AgentSearch => {
    if (!featureFlags.hostedAgentRuns) return {};
    if (search.view === 'runs' || search.view === 'inbox') return { view: search.view };
    if (search.view !== 'playground') return {};
    const safe = (x: unknown) =>
      typeof x === 'string' && /^[a-zA-Z0-9][\w.-]{0,127}$/.test(x) ? x : undefined;
    const session =
      typeof search.session === 'string' &&
      /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(search.session)
        ? search.session
        : undefined;
    return { view: 'playground', app: safe(search.app), agent: safe(search.agent), session };
  },
  head: () => consoleHead('agents'),
});

function AgentRoute() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <AgentsPage
      search={search}
      select={(next) => void navigate({ search: next, replace: true, resetScroll: false })}
    />
  );
}
