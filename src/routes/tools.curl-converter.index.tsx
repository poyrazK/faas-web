import { createFileRoute } from '@tanstack/react-router';
import { pageHead } from '@/lib/seo';
import {
  CURL_CONVERTER_DESCRIPTION,
  CURL_CONVERTER_NAME,
  CURL_CONVERTER_TITLE,
} from '@/lib/curl-converter';
import { CURL_CONVERTER_FAQ } from '@/lib/curl-converter-content';
import { CurlConverter } from '@/components/tools/curl-converter';
import {
  CurlDifferences,
  CurlFaq,
  CurlFromBrowser,
  CurlLanguageLinks,
  CurlOnGregale,
  CurlOptions,
  CurlReading,
} from '@/components/tools/curl-converter-sections';

export const Route = createFileRoute('/tools/curl-converter/')({
  head: () => pageHead({ title: CURL_CONVERTER_TITLE, description: CURL_CONVERTER_DESCRIPTION }),
  component: CurlConverterPage,
});

function CurlConverterPage() {
  return (
    <>
      <header className="max-w-3xl">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-brand">Free tool</p>
        <h1 className="mt-4 text-balance text-5xl font-medium leading-tight tracking-tight sm:text-6xl">
          {CURL_CONVERTER_NAME}
        </h1>
        <p className="mt-5 text-pretty text-lg leading-relaxed text-muted-foreground">
          Paste a curl command, from API docs or your browser’s Copy as cURL, and get the same
          request as Python requests, JavaScript fetch or Go net/http code. Headers, JSON and form
          bodies, file uploads, basic auth, cookies and timeouts carry over, and anything that
          doesn’t is listed under the code. It runs in your browser: the command isn’t sent
          anywhere.
        </p>
      </header>

      <div className="mt-10">
        <CurlConverter initialLanguage="python" />
      </div>

      <CurlLanguageLinks />
      <CurlOptions />
      <CurlFromBrowser />
      <CurlDifferences />
      <CurlOnGregale />
      <CurlReading />
      <CurlFaq entries={CURL_CONVERTER_FAQ} />
    </>
  );
}
