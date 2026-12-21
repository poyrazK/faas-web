import { Link } from '@tanstack/react-router';
import type { FaqEntry } from '@/lib/faq';
import {
  CURL_LANGUAGE_PAGES,
  curlLanguageName,
  type CurlConverterLanguage,
} from '@/lib/curl-converter';

/** Shared blocks for the curl converter and its language pages. */

const OPTIONS = [
  ['-X, --request', 'The method.'],
  [
    '-H, --header',
    'A header. As in curl, -H "Name:" removes a header and -H "Name;" sends it empty. A header set with -H replaces the one -A, -b, -e or -u would add.',
  ],
  [
    '-d, --data, --data-raw',
    'The body, sent with POST and Content-Type: application/x-www-form-urlencoded unless a header sets another. Several are joined with &.',
  ],
  ['--data-binary', 'The body exactly as given. @file sends a file.'],
  ['--data-urlencode', 'A form field, URL-encoded the way curl does it.'],
  ['--json', 'A JSON body, with Content-Type and Accept: application/json.'],
  [
    '-F, --form, --form-string',
    'A multipart form: text fields, @file uploads and <file text fields, with ;type= and ;filename=.',
  ],
  ['-G, --get', 'Moves the -d data into the query string and sends GET.'],
  ['-u, --user', 'Basic authentication.'],
  ['--oauth2-bearer', 'An Authorization: Bearer header.'],
  ['-b, --cookie', 'A Cookie header. Cookies read from a file are left out.'],
  ['-A, -e', 'The User-Agent and Referer headers.'],
  ['-I, --head', 'A HEAD request.'],
  ['-T, --upload-file', 'A PUT with the file as the body.'],
  ['-m, --max-time', 'A timeout.'],
  ['-k, --insecure', 'Skips the certificate check in requests and Go; fetch has no such option.'],
  ['-L, --location', 'Nothing: fetch, requests and Go follow redirects already.'],
  [
    '-s, -S, -v, -i, -o, --compressed',
    'Change only what curl prints or saves, so the code doesn’t need them.',
  ],
] as const;

export function CurlOptions() {
  return (
    <section aria-labelledby="curl-options-title" className="mt-16">
      <h2 id="curl-options-title" className="text-3xl font-medium tracking-tight">
        What gets converted
      </h2>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        The converter reads the options API docs and browsers use. Anything else, such as a proxy or
        a client certificate, is listed under the code so you can set it up by hand.
      </p>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <thead className="text-muted-foreground">
            <tr className="border-b border-border">
              <th scope="col" className="py-2 pr-4 font-medium">
                curl option
              </th>
              <th scope="col" className="py-2 font-medium">
                In the code
              </th>
            </tr>
          </thead>
          <tbody>
            {OPTIONS.map(([option, meaning]) => (
              <tr key={option} className="border-b border-border align-top">
                <th scope="row" className="whitespace-nowrap py-2 pr-4 font-mono font-medium">
                  {option}
                </th>
                <td className="py-2 text-muted-foreground">{meaning}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const BROWSERS = [
  [
    'Chrome and Edge',
    'Open DevTools, select the Network tab and reload. Right-click the request, then Copy, then Copy as cURL. On Windows choose Copy as cURL (bash).',
  ],
  [
    'Firefox',
    'Open the Network tab of the developer tools, right-click the request, then Copy Value, then Copy as cURL. On Windows choose the POSIX version.',
  ],
  [
    'Safari',
    'Turn on the Develop menu in Settings, under Advanced. Open Web Inspector, select the Network tab, right-click the request and choose Copy as cURL.',
  ],
] as const;

export function CurlFromBrowser() {
  return (
    <section aria-labelledby="curl-browser-title" className="mt-16">
      <h2 id="curl-browser-title" className="text-3xl font-medium tracking-tight">
        Copy a request as curl from your browser
      </h2>
      <dl className="mt-6 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3">
        {BROWSERS.map(([browser, steps]) => (
          <div key={browser} className="bg-background p-4">
            <dt className="text-sm font-medium">{browser}</dt>
            <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{steps}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        A copied request carries every header the browser sent, including your session cookies.
        Delete the ones the API doesn’t need, and treat the cookies as a password.
      </p>
    </section>
  );
}

const DIFFERENCES = [
  [
    'Redirects',
    'curl stops at a redirect unless you pass -L. fetch, requests and Go’s client follow redirects by default.',
  ],
  [
    'User-Agent',
    'curl sends curl/ and its version. The code sends its own client’s, unless the command sets one.',
  ],
  [
    'JSON spacing',
    'The code builds a JSON body from an object, so its spaces can differ from the command’s. If a server signs the exact bytes, send the original string instead.',
  ],
  [
    'Repeated headers',
    'fetch and requests take one value per header, so repeated headers become one comma-separated value, which HTTP treats the same. Go sends them separately.',
  ],
  [
    'fetch limits',
    'fetch can’t set the Host header, sends line breaks in text form fields as \\r\\n, and can’t give a text field a Content-Type. The code says so in a comment when it matters.',
  ],
  [
    'Timeouts',
    'curl -m limits the whole transfer, as Go’s Timeout and fetch’s AbortSignal do. requests’ timeout limits connecting and each wait for data.',
  ],
] as const;

export function CurlDifferences() {
  return (
    <section aria-labelledby="curl-differences-title" className="mt-16">
      <h2 id="curl-differences-title" className="text-3xl font-medium tracking-tight">
        Where the code can differ from curl
      </h2>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        We compared requests sent by curl with those sent by the generated code. Method, URL,
        headers and body match, with these exceptions.
      </p>
      <dl className="mt-6 grid max-w-4xl gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2">
        {DIFFERENCES.map(([topic, text]) => (
          <div key={topic} className="bg-background p-4">
            <dt className="text-sm font-medium">{topic}</dt>
            <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const DEPLOY_GUIDES: Record<CurlConverterLanguage, { slug: string; title: string }> = {
  python: { slug: 'deploy-fastapi', title: 'Deploy a FastAPI app' },
  javascript: { slug: 'deploy-express', title: 'Deploy an Express app' },
  go: { slug: 'deploy-go', title: 'Deploy a Go app' },
};

export function CurlOnGregale({ language }: { language?: CurlConverterLanguage }) {
  const guides = language ? [DEPLOY_GUIDES[language]] : Object.values(DEPLOY_GUIDES);
  return (
    <section
      aria-labelledby="curl-gregale-title"
      className="mt-16 rounded-2xl border border-border p-6 sm:p-8"
    >
      <h2 id="curl-gregale-title" className="text-2xl font-medium tracking-tight">
        Run the request on a schedule
      </h2>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        Put the code behind a route in a small app and deploy it to Gregale, which then calls that
        route on a cron schedule. Between runs the app is parked and holds no memory.
      </p>
      <pre className="mt-4 overflow-x-auto rounded-lg bg-muted px-4 py-3 font-mono text-[13px] leading-relaxed">
        <code>{`gregale cron create --app my-job --schedule "0 * * * *" --path /run`}</code>
      </pre>
      <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {guides.map((guide) => (
          <li key={guide.slug}>
            <Link
              to="/docs/$slug"
              params={{ slug: guide.slug }}
              className="text-brand underline-offset-4 hover:underline"
            >
              {guide.title}
            </Link>
          </li>
        ))}
        <li>
          <Link
            to="/docs/$slug"
            params={{ slug: 'crons' }}
            className="text-brand underline-offset-4 hover:underline"
          >
            How crons work on Gregale
          </Link>
        </li>
        <li>
          <Link
            to="/tools/webhook-tester"
            className="text-brand underline-offset-4 hover:underline"
          >
            See what the code sends with the webhook tester
          </Link>
        </li>
      </ul>
    </section>
  );
}

const READING = [
  { slug: 'http-status-codes', title: 'HTTP status codes: list, meanings and common fixes' },
  { slug: '400-bad-request', title: '400 Bad Request: what it means and how to fix it' },
  { slug: '401-vs-403', title: '401 vs 403: Unauthorized vs Forbidden, and which to send' },
  { slug: '413-request-entity-too-large', title: '413 Request Entity Too Large: causes and fixes' },
  { slug: 'what-is-a-webhook', title: 'What is a webhook? How webhooks work, with examples' },
] as const;

export function CurlReading() {
  return (
    <section aria-labelledby="curl-reading-title" className="mt-16">
      <h2 id="curl-reading-title" className="text-3xl font-medium tracking-tight">
        When the request fails
      </h2>
      <ul className="mt-6 space-y-3">
        {READING.map((article) => (
          <li key={article.slug}>
            <Link
              to="/articles/$slug"
              params={{ slug: article.slug }}
              className="text-brand underline-offset-4 hover:underline"
            >
              {article.title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CurlLanguageLinks({ current }: { current?: CurlConverterLanguage }) {
  return (
    <section aria-labelledby="curl-languages-title" className="mt-16">
      <h2 id="curl-languages-title" className="text-3xl font-medium tracking-tight">
        {current ? 'Other languages' : 'Convert curl to'}
      </h2>
      <ul className="mt-6 grid gap-3 sm:grid-cols-3">
        {CURL_LANGUAGE_PAGES.filter((page) => page.slug !== current).map((page) => (
          <li key={page.slug}>
            <Link
              to="/tools/curl-converter/$language"
              params={{ language: page.slug }}
              className="block rounded-xl border border-border p-4 transition-colors hover:border-brand/60"
            >
              <span className="block text-base font-medium">{curlLanguageName(page)}</span>
              <span className="mt-1 block font-mono text-sm text-muted-foreground">
                {page.library}
              </span>
            </Link>
          </li>
        ))}
        {current && (
          <li>
            <Link
              to="/tools/curl-converter"
              className="block rounded-xl border border-border p-4 transition-colors hover:border-brand/60"
            >
              <span className="block text-base font-medium">All languages</span>
              <span className="mt-1 block text-sm text-muted-foreground">curl converter</span>
            </Link>
          </li>
        )}
      </ul>
    </section>
  );
}

export function CurlFaq({ entries }: { entries: readonly FaqEntry[] }) {
  return (
    <section aria-labelledby="curl-faq-title" className="mt-16 border-t border-border pt-12">
      <h2 id="curl-faq-title" className="text-3xl font-medium tracking-tight">
        Questions
      </h2>
      <dl className="mt-8 space-y-8">
        {entries.map((entry) => (
          <div key={entry.question}>
            <dt className="text-base font-medium text-foreground">{entry.question}</dt>
            <dd className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
              {entry.answer}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
