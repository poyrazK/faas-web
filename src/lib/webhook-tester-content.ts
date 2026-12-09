/**
 * The webhook tester's FAQ. The page renders it and `scripts/prerender.mjs`
 * writes it out as FAQPage data, so the text lives here once. Plain Node: no
 * JSX, no `?raw`.
 */
import type { FaqEntry } from './faq.ts';
import { WEBHOOK_TESTER_LIMITS } from './webhook-tester.ts';

const L = WEBHOOK_TESTER_LIMITS;

export const WEBHOOK_TESTER_FAQ: readonly FaqEntry[] = [
  {
    question: 'What is a webhook tester?',
    answer:
      'A webhook tester gives you a temporary URL that records every HTTP request sent to it. You see the method, headers, query string and body a service really sends before you write the code that receives it.',
  },
  {
    question: 'How do I test a webhook?',
    answer:
      'Get a URL on this page and paste it into the sending service’s webhook settings, such as Stripe, GitHub, Shopify or Slack. Trigger an event, then read the request here. Copy it as a curl command to send the same request to your own server.',
  },
  {
    question: 'Can I test webhooks on localhost?',
    answer:
      'A service on the internet can’t reach localhost. Capture the request here, then use Copy as curl with your local address to send the same method, headers and body to the server on your machine.',
  },
  {
    question: 'How do I test webhook retries?',
    answer:
      'Set the response status to an error such as 500 or 503. The URL then answers every request with that status, so you can watch the sender retry. Set it back to 200 when you are done.',
  },
  {
    question: 'How long are webhook requests kept?',
    answer: `Each URL lasts ${L.ttlHours} hours and keeps its last ${L.requestsKept} requests, in memory only: nothing is written to disk, and a restart clears them. Bodies over ${L.storedBodyKb} KB are cut short, and bodies over ${L.maxBodyMb} MB are refused with 413.`,
  },
  {
    question: 'Is it safe to send real data to a webhook tester?',
    answer:
      'Use test data. Anyone who knows the URL can send requests to it, and the requests can be read by anyone who has its key, which stays in your browser. Cookie headers are never stored. Don’t send production secrets or personal data.',
  },
  {
    question: 'Is the webhook tester free?',
    answer: `Yes, and it needs no account. Each URL accepts ${L.requestsPerMinute} requests a minute, and one address can create ${L.urlsPerHour} URLs an hour. It runs on Gregale as a single always-on instance.`,
  },
];
