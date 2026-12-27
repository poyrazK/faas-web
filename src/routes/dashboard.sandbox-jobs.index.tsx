import { createFileRoute } from '@tanstack/react-router';
import { withCapability } from '@/components/dashboard/capability-gate';
import { SandboxJobsPage } from '@/components/dashboard/sandbox-jobs-page';
import type { SandboxJobFilter } from '@/lib/api/sandbox-jobs';
import { consoleHead } from '@/lib/seo';

const STATES = ['failed', 'succeeded', 'cancelled'];

export const Route = createFileRoute('/dashboard/sandbox-jobs/')({
  // Gated like its nav item: a bookmarked URL explains itself when off.
  component: withCapability('agents', 'Sandbox jobs', Page),
  head: () => consoleHead('sandbox-jobs'),
  validateSearch: (search: Record<string, unknown>): SandboxJobFilter => ({
    ...(typeof search.definition === 'string' &&
      search.definition && { definition: search.definition }),
    ...(STATES.includes(search.state as string) && { state: search.state as string }),
  }),
});

function Page() {
  const filter = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <SandboxJobsPage
      filter={filter}
      onFilter={(next) => void navigate({ search: next, replace: true })}
    />
  );
}
