import { DOC_ENTRIES, findDoc } from './docs-manifest.ts';

/**
 * How a path in the upstream catalog finds its page. Kept apart from
 * `docs-catalog.ts`, which loads the vendored catalog, so that
 * `scripts/pull-docs.mjs` can ask the same question of a catalog it has only
 * just fetched.
 */

export interface CatalogRoute {
  path: string;
  source?: string;
  external?: boolean;
  /** Why upstream does not publish this page (a preview or internal capability). */
  unpublished?: string;
}

/**
 * Aliases the catalog cannot express by source: `sidecars.md` is a one-line
 * stub upstream that says the feature is now called companions.
 */
const MANUAL_ALIASES: Record<string, string> = { sidecars: 'companions' };

/** Alias path → published slug. */
export function docAliases(routes: CatalogRoute[]): Record<string, string> {
  return {
    ...Object.fromEntries(
      routes
        .filter((route) => !route.external && route.path && !findDoc(route.path))
        .map((route) => [
          route.path,
          DOC_ENTRIES.find((entry) => entry.source === route.source)?.slug,
        ])
        .filter((pair): pair is [string, string] => typeof pair[1] === 'string')
    ),
    ...MANUAL_ALIASES,
  };
}

/**
 * Where a docs path leads. The catalog's child paths (`domains/verify`,
 * `auth/reset`) mean "the parent guide", so an unknown path collapses to its
 * first segment before giving up.
 */
export function resolveIn(
  aliases: Record<string, string>,
  path: string
): { slug: string } | { alias: string } | undefined {
  const clean = path.replace(/^\/+|\/+$/g, '');
  if (!clean) return undefined;
  if (findDoc(clean)) return { slug: clean };
  if (aliases[clean]) return { alias: aliases[clean] };
  const [head] = clean.split('/');
  if (head !== clean) return resolveIn(aliases, head);
  return undefined;
}

/**
 * Pages upstream publishes that `docs-manifest.ts` does not list yet, as path →
 * upstream source.
 */
export function unlistedDocs(routes: CatalogRoute[]): Record<string, string> {
  const aliases = docAliases(routes);
  return Object.fromEntries(
    routes
      .filter((route) => !route.external && route.path && !route.unpublished)
      .filter((route) => !resolveIn(aliases, route.path))
      .map((route) => [route.path, route.source ?? ''])
  );
}
