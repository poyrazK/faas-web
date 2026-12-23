import catalog from '../../content/customer-pages.json';
import held from '../../content/held-docs.json';
import { docAliases, resolveIn, type CatalogRoute } from './docs-routes.ts';

/**
 * The upstream contract for documentation URLs.
 *
 * `poyrazK/faas` keeps `docs/customer-pages.json`: every path a CLI help
 * line or an RFC 7807 `docs_url` may point at, with the markdown source each
 * one means. Its CI rejects a new docs URL that is not in the catalog, so
 * this file is the complete list of what the API can send a customer to.
 *
 * Vendored by `npm run docs:pull` next to the markdown. Two things are
 * derived from it here, and `docs.test.ts` holds the third:
 *
 * - `DOC_ALIASES` — catalog paths whose source is published under another
 *   slug (`orgs` and `account.md` → `/docs/account`). The docs route
 *   redirects them, and `vercel.json` / `_redirects` do the same at the edge
 *   so the link never reaches the SPA as a soft 404.
 * - `UNPUBLISHED_DOCS` — catalog paths with no page yet, each with the reason:
 *   upstream's `unpublished` mark, any `LOCAL_HOLDS`, and the pages the Docs
 *   sync held back because `docs-manifest.ts` does not list them. The test
 *   fails on a path that is in none of them, such as a page dropped from the
 *   manifest.
 */

export const CATALOG_ROUTES: CatalogRoute[] = (catalog as { routes: CatalogRoute[] }).routes;

/** Alias path → published slug. */
export const DOC_ALIASES: Record<string, string> = docAliases(CATALOG_ROUTES);

/**
 * Pages faas-web holds back although upstream would publish them, each with
 * the reason. Upstream's own reasons come from the catalog below.
 */
const LOCAL_HOLDS: Record<string, string> = {};

/**
 * Pages upstream added that `docs-manifest.ts` does not list yet, recorded by
 * `npm run docs:pull` so one new page cannot stop the others from syncing.
 * Listing a page releases it at once, before the next pull rewrites the file.
 */
const UNLISTED_HOLDS: Record<string, string> = Object.fromEntries(
  Object.entries(held as Record<string, string>)
    .filter(([path]) => !resolveDocPath(path))
    .map(([path, source]) => [path, `${source} is not listed in docs-manifest.ts yet`])
);

/**
 * Catalog paths that resolve to no page, and why. Upstream marks a page
 * `unpublished` only when it documents preview or internal capabilities; its
 * `docs-links-check` refuses that mark on a GA or beta capability's page
 * (poyrazK/faas#5709). The test keeps the list honest in both directions (a
 * path that is now published must leave it).
 */
export const UNPUBLISHED_DOCS: Record<string, string> = {
  ...Object.fromEntries(
    CATALOG_ROUTES.filter((route) => !route.external && route.unpublished).map((route) => [
      route.path,
      route.unpublished as string,
    ])
  ),
  ...UNLISTED_HOLDS,
  ...LOCAL_HOLDS,
};

/** Where a docs path leads: a page, a redirect to one, or nowhere. */
export function resolveDocPath(path: string): { slug: string } | { alias: string } | undefined {
  return resolveIn(DOC_ALIASES, path);
}
