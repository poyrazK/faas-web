import { createFileRoute } from '@tanstack/react-router';
import { IntegrationPage } from '@/components/integration-page';
import { pageHead } from '@/lib/seo';

export const Route = createFileRoute('/integrations/claude-code')({
  loader: async () => (await import('@/lib/integrations')).CLAUDE_CODE,
  head: ({ loaderData }) => pageHead(loaderData),
  component: Guide,
});

function Guide() {
  return <IntegrationPage guide={Route.useLoaderData()} />;
}
