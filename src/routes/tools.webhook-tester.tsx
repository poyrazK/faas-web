import { createFileRoute, Link } from '@tanstack/react-router';
import { Nav } from '@/components/landing/nav';
import { Footer } from '@/components/landing/footer';
import { WebhookTester } from '@/components/tools/webhook-tester';
import { pageHead } from '@/lib/seo';
import {
  WEBHOOK_TESTER_DESCRIPTION,
  WEBHOOK_TESTER_LIMITS as L,
  WEBHOOK_TESTER_NAME,
  WEBHOOK_TESTER_TITLE,
} from '@/lib/webhook-tester';
import { WEBHOOK_TESTER_FAQ } from '@/lib/webhook-tester-content';

export const Route = createFileRoute('/tools/webhook-tester')({
  head: () => pageHead({ title: WEBHOOK_TESTER_TITLE, description: WEBHOOK_TESTER_DESCRIPTION }),
  component: WebhookTesterPage,
});

const READING = [
  {
    slug: 'what-is-a-webhook',
    title: 'What is a webhook? How webhooks work, with examples',
  },
  {
    slug: 'github-webhook-redelivery-idempotency',
    title: 'How to handle GitHub webhook redeliveries without running the same job twice',
  },
  {
    slug: 'send-signed-deployment-webhooks-with-retries',
    title: 'Send signed deployment webhooks with automatic retries',
  },
  {
    slug: 'fix-n8n-cloud-webhook-timeout-524',
    title: 'How to fix n8n Cloud webhook timeout (524) for long-running jobs',
  },
] as const;

function WebhookTesterPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Nav />
      <main id="main" className="mx-auto max-w-5xl px-4 pb-24 pt-32 sm:px-6 lg:pt-40">
        <header className="max-w-3xl">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-brand">Free tool</p>
          <h1 className="mt-4 text-balance text-5xl font-medium leading-tight tracking-tight sm:text-6xl">
            {WEBHOOK_TESTER_NAME}
          </h1>
          <p className="mt-5 text-pretty text-lg leading-relaxed text-muted-foreground">
            Get a URL, point a webhook at it, and see each request as it arrives: the method, path,
            query string, headers and body. Choose the status the URL answers with to test how a
            sender retries, and copy any request as a curl command to replay it against your own
            server. No account needed.
          </p>
        </header>

        <div className="mt-10">
          <WebhookTester />
        </div>

        <section aria-labelledby="webhook-how-title" className="mt-16">
          <h2 id="webhook-how-title" className="text-3xl font-medium tracking-tight">
            How to test a webhook
          </h2>
          <ol className="mt-6 max-w-3xl list-decimal space-y-3 pl-5 text-sm leading-relaxed text-muted-foreground">
            <li>
              <strong className="font-medium text-foreground">Get a URL.</strong> It lasts{' '}
              {L.ttlHours} hours, and this browser remembers it if you reload.
            </li>
            <li>
              <strong className="font-medium text-foreground">Add it to the sender.</strong> Paste
              it where the service asks for a webhook or callback URL. GitHub, for example, sends a{' '}
              <code className="font-mono">ping</code> event as soon as you add a repository webhook,
              and the Stripe CLI’s <code className="font-mono">stripe trigger</code> sends test
              events to the endpoints in your test mode.
            </li>
            <li>
              <strong className="font-medium text-foreground">Read the request.</strong> Check the
              headers your code will verify, such as a signature header, and the exact shape of the
              body.
            </li>
            <li>
              <strong className="font-medium text-foreground">Test failure.</strong> Switch the
              response to 500 or 503 and watch the sender retry. Many senders retry a failed
              delivery, some for days, so your receiver should handle the same event arriving more
              than once.
            </li>
            <li>
              <strong className="font-medium text-foreground">Replay it locally.</strong> Copy the
              request as curl, pointed at <code className="font-mono">localhost</code>, to send the
              same headers and body to the handler you are writing. The{' '}
              <Link
                to="/tools/curl-converter"
                className="text-brand underline-offset-4 hover:underline"
              >
                curl converter
              </Link>{' '}
              turns that command into Python, JavaScript or Go.
            </li>
          </ol>
        </section>

        <section aria-labelledby="webhook-kept-title" className="mt-16">
          <h2 id="webhook-kept-title" className="text-3xl font-medium tracking-tight">
            What the tester keeps
          </h2>
          <ul className="mt-6 max-w-3xl list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
            <li>
              The last {L.requestsKept} requests per URL, for {L.ttlHours} hours, in memory only.
              Nothing is written to disk, and a restart clears everything.
            </li>
            <li>
              Bodies up to {L.storedBodyKb} KB in full; longer ones are cut short. Bodies over{' '}
              {L.maxBodyMb} MB are refused with 413.
            </li>
            <li>
              The sender’s headers, except <code className="font-mono">Cookie</code>, which is never
              stored. Forwarding and trace headers our proxies add, such as{' '}
              <code className="font-mono">X-Forwarded-For</code>, are left out, and the sender’s
              address is shown on its own.
            </li>
            <li>
              Up to {L.requestsPerMinute} requests a minute per URL; more get 429. One address can
              create {L.urlsPerHour} URLs an hour.
            </li>
          </ul>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            Anyone who knows a URL can send requests to it, and only a browser holding its key can
            read them. Use test data, not production secrets or personal data.
          </p>
        </section>

        <section
          aria-labelledby="webhook-gregale-title"
          className="mt-16 rounded-2xl border border-border p-6 sm:p-8"
        >
          <h2 id="webhook-gregale-title" className="text-2xl font-medium tracking-tight">
            Receive webhooks in production
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            This tester runs on Gregale as one small always-on app. For your own receiver, Gregale
            can accept a signed Stripe or generic webhook while your app is scaled to zero: it
            verifies the signature, queues the event, answers 202, then wakes the app and delivers
            it, with retries and a dead-letter queue.
          </p>
          <p className="mt-4 text-sm">
            <Link
              to="/docs/$slug"
              params={{ slug: 'inbound-webhooks' }}
              className="text-brand underline-offset-4 hover:underline"
            >
              How durable inbound webhooks work
            </Link>
          </p>
        </section>

        <section aria-labelledby="webhook-reading-title" className="mt-16">
          <h2 id="webhook-reading-title" className="text-3xl font-medium tracking-tight">
            Building the receiver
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

        <section aria-labelledby="webhook-faq-title" className="mt-16 border-t border-border pt-12">
          <h2 id="webhook-faq-title" className="text-3xl font-medium tracking-tight">
            Questions
          </h2>
          <dl className="mt-8 space-y-8">
            {WEBHOOK_TESTER_FAQ.map((entry) => (
              <div key={entry.question}>
                <dt className="text-base font-medium text-foreground">{entry.question}</dt>
                <dd className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
                  {entry.answer}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <Footer />
    </div>
  );
}
