import { createFileRoute } from '@tanstack/react-router';
import { IntegrationPage } from '@/components/integration-page';
import { pageHead } from '@/lib/seo';

export const Route = createFileRoute('/integrations/cursor')({
  loader: async () => (await import('@/lib/integrations')).CURSOR,
  head: ({ loaderData }) => pageHead(loaderData),
  component: Guide,
});

function Guide() {
  return <IntegrationPage guide={Route.useLoaderData()} />;
}
