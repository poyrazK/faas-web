import { createFileRoute } from '@tanstack/react-router';
import { SandboxJobPage } from '@/components/dashboard/sandbox-job-page';
import { consoleHead } from '@/lib/seo';

/**
 * Where a sandbox job's GitHub Check links to. Unlike the list it has no
 * capability gate, because a Check can bring anyone here.
 */
export const Route = createFileRoute('/dashboard/sandbox-jobs/$jobId')({
  component: Page,
  head: () => consoleHead('sandbox-jobs'),
});

function Page() {
  const { jobId } = Route.useParams();
  return <SandboxJobPage key={jobId} jobId={jobId} />;
}
