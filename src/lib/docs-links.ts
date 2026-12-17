import { DOC_ENTRIES, type DocEntry } from './docs-manifest.ts';

/**
 * The published page a repository path names, if any.
 *
 * Every published page is the file `content/docs/<slug>.md`. A vendored page
 * keeps its upstream path as `source` (`docs/domains.md`), while a local page's
 * `source` is that file itself. The two kinds link to each other as siblings,
 * so a link from a vendored page to a local one names `docs/<slug>.md`, and a
 * link from a local page names `content/docs/<slug>.md` or, copied from
 * upstream, `content/docs/<upstream name>.md`.
 */
function publishedAt(path: string): DocEntry | undefined {
  const exact = DOC_ENTRIES.find((entry) => entry.source === path);
  if (exact) return exact;
  const published = /^content\/docs\/([^/]+)\.md$/.exec(path);
  if (published) {
    return (
      DOC_ENTRIES.find((entry) => entry.slug === published[1]) ??
      DOC_ENTRIES.find((entry) => entry.source === `docs/${published[1]}.md`)
    );
  }
  return DOC_ENTRIES.find((entry) => entry.local && entry.source === `content/${path}`);
}

/**
 * A link to this site written as an absolute URL, as a root-relative path.
 *
 * Upstream pages link to site routes outside the docs (articles, tools,
 * site-only guides) by absolute URL, because the docs link check upstream
 * only knows its own pages. On the site those are internal links.
 */
export function siteRelativeHref(href: string): string {
  const match = /^https:\/\/gregale\.dev(\/[^\s]*)$/i.exec(href);
  return match ? match[1] : href;
}

/**
 * Where a link in vendored markdown points once published.
 *
 * Upstream pages link to each other by repository path (`../domains.md`).
 * A path that is published here becomes that page — `page` decides the
 * form: the HTML route for the site, the Markdown copy for agents. Anything
 * else falls back to the file on GitHub, so a link to an unpublished page
 * still lands somewhere real. Absolute URLs, root-relative paths, anchors and
 * queries are already final and pass through untouched.
 */
export function resolveDocHref(
  href: string,
  sourcePath?: string,
  page: (slug: string) => string = (slug) => `/docs/${slug}`
): string {
  if (!sourcePath || /^(?:[a-z][a-z0-9+.-]*:|[/#?])/i.test(href)) return href;
  const resolved = new URL(href, `https://source.invalid/${sourcePath}`);
  const path = resolved.pathname.slice(1);
  const published = publishedAt(path);
  return published
    ? `${page(published.slug)}${resolved.search}${resolved.hash}`
    : `https://github.com/poyrazK/faas/blob/main/${path}${resolved.search}${resolved.hash}`;
}
