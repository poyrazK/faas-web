import { createFileRoute } from '@tanstack/react-router';
import { IntegrationPage } from '@/components/integration-page';
import { pageHead } from '@/lib/seo';

export const Route = createFileRoute('/integrations/vscode')({
  loader: async () => (await import('@/lib/integrations')).VSCODE,
  head: ({ loaderData }) => pageHead(loaderData),
  component: Guide,
});

function Guide() {
  return <IntegrationPage guide={Route.useLoaderData()} />;
}
