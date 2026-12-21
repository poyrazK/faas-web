/**
 * The curl converter at `/tools/curl-converter` and its per-language pages:
 * titles, descriptions and what the tool does. This is the light module the
 * routes' `head` reads; those options are not code-split, so the parser lives
 * in `curl-parse.ts`, the code generators in `curl-generate.ts` and the page
 * copy in `curl-converter-content.ts`. Loaded by `scripts/prerender.mjs` with
 * plain Node: no JSX, no `?raw`.
 */

export const CURL_CONVERTER_ROUTE = '/tools/curl-converter';
/** The page's H1, and the tool's name in structured data and breadcrumbs. */
export const CURL_CONVERTER_NAME = 'curl converter';
export const CURL_CONVERTER_TITLE = 'curl converter: curl to Python, JavaScript and Go';
export const CURL_CONVERTER_DESCRIPTION =
  'Paste a curl command and get the same request as Python requests, JavaScript fetch or Go net/http code. Runs in your browser; the command isn’t sent anywhere.';
/** Date the pages’ content last changed, for the sitemap. */
export const CURL_CONVERTER_UPDATED = '2026-12-08';

/** What the tool does, for its WebApplication structured data; matches the page intro. */
export const CURL_CONVERTER_FEATURES: readonly string[] = [
  'Converts a curl command to Python requests, JavaScript fetch or Go net/http code',
  'Reads headers, JSON and form bodies, file uploads, basic auth, cookies and timeouts',
  'Accepts commands copied from browser developer tools with Copy as cURL',
  'Says which curl options it could not convert',
  'Runs entirely in the browser: the command is never sent to a server',
];

export type CurlConverterLanguage = 'python' | 'javascript' | 'go';

export interface CurlLanguagePage {
  /** URL segment, and the generator's language. */
  slug: CurlConverterLanguage;
  /** Language name, as in "curl to Python". */
  language: string;
  /** What the generated code uses. */
  library: string;
  title: string;
  description: string;
  /** Date this page's content last changed, for the sitemap. */
  updatedOn: string;
}

export const CURL_LANGUAGE_PAGES: readonly CurlLanguagePage[] = [
  {
    slug: 'python',
    language: 'Python',
    library: 'requests',
    title: 'curl to Python converter: requests code from curl',
    description:
      'Paste a curl command and get Python requests code: headers, json= or data=, files= uploads, auth, timeout and verify. Runs in your browser.',
    updatedOn: '2026-12-08',
  },
  {
    slug: 'javascript',
    language: 'JavaScript',
    library: 'fetch',
    title: 'curl to fetch converter: JavaScript code from curl',
    description:
      'Paste a curl command and get JavaScript fetch code for Node.js and the browser: headers, JSON, URLSearchParams and FormData bodies. Runs in your browser.',
    updatedOn: '2026-12-08',
  },
  {
    slug: 'go',
    language: 'Go',
    library: 'net/http',
    title: 'curl to Go converter: net/http code from curl',
    description:
      'Paste a curl command and get a Go program that sends it with net/http: headers, body, multipart uploads, basic auth and timeouts. Runs in your browser.',
    updatedOn: '2026-12-08',
  },
];

export const CURL_LANGUAGE_PAGE_BY_SLUG: ReadonlyMap<string, CurlLanguagePage> = new Map(
  CURL_LANGUAGE_PAGES.map((page) => [page.slug, page])
);

export function curlLanguageRoute(page: CurlLanguagePage): string {
  return `${CURL_CONVERTER_ROUTE}/${page.slug}`;
}

/** The H1 and breadcrumb name of a language page. */
export function curlLanguageName(page: CurlLanguagePage): string {
  return `curl to ${page.language}`;
}
