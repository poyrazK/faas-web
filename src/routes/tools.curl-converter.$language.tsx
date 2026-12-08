import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { pageHead } from '@/lib/seo';
import {
  CURL_LANGUAGE_PAGE_BY_SLUG,
  curlLanguageName,
  type CurlConverterLanguage,
} from '@/lib/curl-converter';
import { CURL_LANGUAGE_FAQ } from '@/lib/curl-converter-content';
import { CurlConverter } from '@/components/tools/curl-converter';
import {
  CurlDifferences,
  CurlFaq,
  CurlFromBrowser,
  CurlLanguageLinks,
  CurlOnGregale,
  CurlReading,
} from '@/components/tools/curl-converter-sections';

/** One page per language, from `CURL_LANGUAGE_PAGES` in `src/lib/curl-converter.ts`. */
export const Route = createFileRoute('/tools/curl-converter/$language')({
  loader: ({ params }) => {
    const page = CURL_LANGUAGE_PAGE_BY_SLUG.get(params.language);
    if (!page) throw notFound();
    return page;
  },
  head: ({ params }) => {
    const page = CURL_LANGUAGE_PAGE_BY_SLUG.get(params.language);
    return pageHead(
      page
        ? { title: page.title, description: page.description }
        : { title: 'curl converter language not found' }
    );
  },
  component: CurlLanguageRoute,
});

const INTRO: Record<CurlConverterLanguage, string> = {
  python:
    'Paste a curl command to get the same request in Python with the requests library: a headers dict, json= for a JSON body, data= for a form, files= for uploads, and auth, timeout or verify when the command needs them.',
  javascript:
    'Paste a curl command to get the same request as JavaScript fetch, ready to run in Node.js 18 or later: headers, a JSON.stringify, URLSearchParams or FormData body, basic auth and a timeout signal.',
  go: 'Paste a curl command to get a Go program that sends the same request with net/http: http.NewRequest, the headers and body, multipart uploads, basic auth and a client timeout.',
};

const MAPPING: Record<CurlConverterLanguage, readonly (readonly [string, string])[]> = {
  python: [
    ['-X PUT', "requests.put(...), or requests.request('PURGE', ...) for other methods"],
    ['-H', 'headers={...}'],
    ['-d with JSON, --json', 'json={...}'],
    ['-d with a form', 'data={...}'],
    ['-d with other text, @file', "data='...', or the file’s bytes"],
    ['-F', 'files={...}'],
    ['-u user:password', "auth=('user', 'password')"],
    ['-m 10', 'timeout=10'],
    ['-k', 'verify=False'],
  ],
  javascript: [
    ['-X PUT', "method: 'PUT'"],
    ['-H', 'headers: {...}'],
    ['-d with JSON, --json', 'body: JSON.stringify({...})'],
    ['-d with a form', 'body: new URLSearchParams({...})'],
    ['--data-binary @file', "body: await readFile('file')"],
    ['-F', 'body: form, a FormData; files come from openAsBlob'],
    ['-u user:password', "Authorization: 'Basic ' + btoa('user:password')"],
    ['-m 10', 'signal: AbortSignal.timeout(10000)'],
  ],
  go: [
    ['-X PUT', 'http.NewRequest("PUT", url, body)'],
    ['-H', 'req.Header.Set(...), then Add for a repeated header'],
    ['-H "Host: ..."', 'req.Host = "..."'],
    ['-d', 'strings.NewReader(`...`)'],
    ['--data-binary @file', 'os.Open("file")'],
    ['-F', 'a mime/multipart Writer, sent with form.FormDataContentType()'],
    ['-u user:password', 'req.SetBasicAuth("user", "password")'],
    ['-m 10', 'http.Client{Timeout: 10 * time.Second}'],
    ['-k', 'tls.Config{InsecureSkipVerify: true}'],
  ],
};

function CurlLanguageRoute() {
  const page = Route.useLoaderData();
  // Keyed by language so moving between language pages starts each one fresh.
  return <CurlLanguagePage key={page.slug} />;
}

function CurlLanguagePage() {
  const page = Route.useLoaderData();
  return (
    <>
      <header className="max-w-3xl">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-brand">
          <Link to="/tools/curl-converter" className="hover:underline">
            curl converter
          </Link>
        </p>
        <h1 className="mt-4 text-balance text-5xl font-medium leading-tight tracking-tight sm:text-6xl">
          {curlLanguageName(page)}
        </h1>
        <p className="mt-5 text-pretty text-lg leading-relaxed text-muted-foreground">
          {INTRO[page.slug]} It runs in your browser, so the command and any token in it stay on
          your machine.
        </p>
      </header>

      <div className="mt-10">
        <CurlConverter initialLanguage={page.slug} />
      </div>

      <section aria-labelledby="curl-mapping-title" className="mt-16">
        <h2 id="curl-mapping-title" className="text-3xl font-medium tracking-tight">
          curl options in {page.language}
        </h2>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead className="text-muted-foreground">
              <tr className="border-b border-border">
                <th scope="col" className="py-2 pr-4 font-medium">
                  curl
                </th>
                <th scope="col" className="py-2 font-medium">
                  {page.library}
                </th>
              </tr>
            </thead>
            <tbody>
              {MAPPING[page.slug].map(([curl, code]) => (
                <tr key={curl} className="border-b border-border align-top">
                  <th scope="row" className="whitespace-nowrap py-2 pr-4 font-mono font-medium">
                    {curl}
                  </th>
                  <td className="py-2 font-mono text-[13px] text-muted-foreground">{code}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <CurlLanguageLinks current={page.slug} />
      <CurlFromBrowser />
      <CurlDifferences />
      <CurlOnGregale language={page.slug} />
      <CurlReading />
      <CurlFaq entries={CURL_LANGUAGE_FAQ[page.slug]} />
    </>
  );
}
