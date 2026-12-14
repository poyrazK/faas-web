import { Suspense } from 'react';
import { RoutePending } from './components/route-status';
import { renderToString } from 'react-dom/server';
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen';

/**
 * Build-time renderer, compiled separately by `vite build --ssr` and driven by
 * `scripts/prerender.mjs`. Never part of the browser bundle.
 */

export interface Rendered {
  /** Markup for `#root`. */
  html: string;
  /** The route's resolved head tags, for the document `<head>`. */
  meta: Record<string, unknown>[];
}

export async function render(url: string): Promise<Rendered> {
  const router = createRouter({
    routeTree,
    defaultPendingComponent: RoutePending,
    history: createMemoryHistory({ initialEntries: [url] }),
  });

  await router.load();
  // TanStack adds an outer Suspense boundary only in the browser. Mirror
  // it here so React can attach to the existing matches on public pages.
  const html = renderToString(
    <Suspense fallback={null}>
      <RouterProvider router={router} />
    </Suspense>
  );

  // Meta is collected from every match, shallowest first, so a leaf route's
  // title overrides the root's fallback rather than the other way round.
  const meta = router.state.matches.flatMap(
    (match) => (match.meta ?? []) as Record<string, unknown>[]
  );

  return { html, meta };
}
