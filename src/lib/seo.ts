import { useEffect } from 'react';
import { SECTION_LABELS } from '@/components/dashboard/nav-config';

/**
 * Document metadata, in one place.
 *
 * Every route previously inherited the single `<title>` in `index.html`, so
 * all 25 of them reported the same string to browser tabs, history entries,
 * and bookmarks. Routes now declare their own through the router's `head`
 * option, rendered by `<HeadContent />` in the root layout.
 */

export const SITE_NAME = 'Gregale';
export const SITE_TAGLINE = 'Backend cloud for APIs, Postgres & coding agents';
export const SITE_DESCRIPTION =
  'Deploy APIs, jobs, Postgres and MCP servers in one command. Each app gets a Firecracker microVM; canary releases roll back on errors. Built for coding agents.';

/**
 * The longest `<meta name="description">` search engines show in full. Bing
 * Webmaster Tools reports anything longer as an error.
 */
export const META_DESCRIPTION_MAX = 160;

/**
 * Fits a description into {@link META_DESCRIPTION_MAX}: the leading whole
 * sentences that fit or, when those come to less than half the limit, a cut
 * at the last word boundary with an ellipsis. Public pages with long
 * summaries carry hand-written descriptions in `meta-descriptions.ts`; this
 * is the net for generated text such as the API reference.
 */
export function fitMetaDescription(text: string): string {
  const clean = text
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length <= META_DESCRIPTION_MAX) return clean;
  let fitted = '';
  for (const sentence of clean.split(/(?<=[.!?])\s+(?=[A-Z0-9"'`(])/)) {
    const next = fitted ? `${fitted} ${sentence}` : sentence;
    if (next.length > META_DESCRIPTION_MAX) break;
    fitted = next;
  }
  if (fitted.length >= META_DESCRIPTION_MAX / 2) return fitted;
  const cut = clean.slice(0, META_DESCRIPTION_MAX - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > 0 ? cut.slice(0, space) : cut).replace(/[\s,;:(–—-]+$/, '')}…`;
}

/**
 * The longest `<title>` search engines show in full. Bing Webmaster Tools'
 * Site Scan reports anything longer as "Title too long".
 */
export const TITLE_MAX = 70;

/**
 * Brand last, so the distinguishing half survives a truncated tab. A title
 * that would pass {@link TITLE_MAX} with the brand keeps only its own words;
 * public pages whose own title is too long carry a shorter one in
 * `page-titles.ts`.
 */
export function withSiteName(title?: string): string {
  if (!title) return `${SITE_NAME} — ${SITE_TAGLINE}`;
  if (/\bgregale\b/i.test(title)) return title;
  const branded = `${title} · ${SITE_NAME}`;
  return branded.length > TITLE_MAX ? title : branded;
}

/**
 * Head fragment for a route. Pass no title for the landing page, which owns
 * the bare brand string.
 *
 * `og:title` and `og:description` are restated per route rather than left to
 * the static ones in `index.html`.
 *
 * Note what that does and does not buy, since the app is client-rendered with
 * no SSR or prerender step: tabs, history, and bookmarks are correct, and
 * crawlers that execute JS (Googlebot does) see the per-route values. Social
 * unfurlers — Slack, Twitter, Facebook — generally do not run JS, so they
 * still read the static tags in `index.html`. Fixing that needs prerendering,
 * not more meta tags.
 */
export function pageHead({ title, description }: { title?: string; description?: string } = {}) {
  const full = withSiteName(title);
  const desc = fitMetaDescription(description ?? SITE_DESCRIPTION);

  return {
    meta: [
      { title: full },
      { name: 'description', content: desc },
      { property: 'og:title', content: full },
      { property: 'og:description', content: desc },
      // Names the source in a preview card, so a shared link reads as coming
      // from Gregale rather than from a bare URL.
      { property: 'og:site_name', content: SITE_NAME },
    ],
  };
}

/**
 * Head for a console page, keyed by its URL segment. The label is read from
 * the nav config — the same source the sidebar and breadcrumb use — so a
 * renamed nav item cannot leave a stale title behind.
 */
export function consoleHead(segment: string, description?: string) {
  return pageHead({ title: SECTION_LABELS[segment] ?? segment, description });
}

/**
 * Refines the title once data the router could not know has resolved.
 *
 * `head` runs outside React and has only the route params, so a workflow page
 * can name the id but not the workflow. This lets the component replace the
 * placeholder with the real name after the store resolves it, and restores
 * whatever the route declared on the way out.
 */
export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    if (!title) return;
    const previous = document.title;
    document.title = withSiteName(title);
    return () => {
      document.title = previous;
    };
  }, [title]);
}
