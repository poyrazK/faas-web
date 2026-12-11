import { useEffect } from 'react';
import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { ArrowLeft, ArrowRight } from 'iconoir-react';
import { ApiOperationSection } from '@/components/docs/api-operation';
import { OnThisPage } from '@/components/docs/toc';
import { pageHead } from '@/lib/seo';

export const Route = createFileRoute('/docs/api/$group')({
  // Loaded here, not in the component, so an unknown group is the router's
  // real 404 and a prerendered page carries the operations in its markup.
  // The reference is imported here, not at the top: loaders stay in the main
  // bundle, and the spec-derived index must not ride along on every page.
  loader: async ({ params }) => {
    const { groups, loadGroup } = await import('virtual:api-reference');
    const group = await loadGroup(params.group);
    if (!group) throw notFound();
    // Neighbours in index order, so every group page is linked from two others
    // and not only from the index.
    const index = groups.findIndex((g) => g.id === group.id);
    const neighbour = (i: number) =>
      groups[i] ? { id: groups[i].id, title: groups[i].title } : null;
    return { group, prev: neighbour(index - 1), next: neighbour(index + 1) };
  },
  head: ({ loaderData }) =>
    pageHead({
      title: loaderData ? `${loaderData.group.title} API` : 'API reference',
      description: apiGroupDescription(loaderData?.group.description),
    }),
  component: ApiGroupPage,
});

/**
 * Bing reports a description under 25 characters as an error, and a few
 * group descriptions in the spec are one short phrase.
 */
function apiGroupDescription(description: string | undefined): string {
  if (!description) return 'Operations in the Gregale HTTP API.';
  if (description.length >= 50) return description;
  return `${description.replace(/\.$/, '')}: endpoints in the Gregale HTTP API reference.`;
}

const PAGINATION_CARD =
  'group flex flex-col gap-1 rounded-xl border border-border bg-card px-4 py-3 transition-colors hover:border-brand/40';

function ApiGroupPage() {
  const { group, prev, next } = Route.useLoaderData();

  useEffect(() => {
    if (window.location.hash) return;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [group.id]);

  const headings = group.operations.map((operation) => ({
    id: operation.id,
    text: operation.summary,
    level: 2,
  }));

  return (
    <div className="docs-article-layout">
      <article className="docs-article min-w-0 flex-1">
        <header className="border-b border-border pb-6">
          <Link to="/docs/api" className="docs-breadcrumb">
            Documentation <span aria-hidden="true">/</span> API reference
          </Link>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">{group.title} API</h1>
          {group.description && (
            <p className="mt-3 text-balance text-muted-foreground">{group.description}</p>
          )}
          <p className="label-mono mt-5 text-muted-foreground">
            {group.operations.length} {group.operations.length === 1 ? 'operation' : 'operations'}
          </p>
        </header>

        <div className="mt-8 flex flex-col gap-10">
          {group.operations.map((operation) => (
            <ApiOperationSection key={operation.id} operation={operation} />
          ))}
        </div>

        <nav aria-label="Pagination" className="mt-10 grid gap-3 sm:grid-cols-2">
          {prev && (
            <Link to="/docs/api/$group" params={{ group: prev.id }} className={PAGINATION_CARD}>
              <span className="label-mono flex items-center gap-1.5 text-muted-foreground">
                <ArrowLeft className="h-3 w-3 transition-transform group-hover:-translate-x-0.5 motion-reduce:transition-none" />
                Previous
              </span>
              <span className="text-sm">{prev.title}</span>
            </Link>
          )}
          {next && (
            <Link
              to="/docs/api/$group"
              params={{ group: next.id }}
              className={`${PAGINATION_CARD} items-end text-right ${prev ? '' : 'sm:col-start-2'}`}
            >
              <span className="label-mono flex items-center gap-1.5 text-muted-foreground">
                Next
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
              </span>
              <span className="text-sm">{next.title}</span>
            </Link>
          )}
        </nav>
      </article>
      {headings.length > 2 && <OnThisPage key={group.id} headings={headings} />}
    </div>
  );
}
