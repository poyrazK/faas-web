**Check every prompt at one point between your app and the model, replace what
can be replaced, and refuse what must never leave.** An email address can become
`[REDACTED:email]` and the answer is usually just as good. An API key in a
prompt should stop the call. The Gregale AI gateway (we make it) does both. In
our test the model received a prompt without the email address, card number and
bank account that we had typed, and a prompt with a secret key never reached it.
The gateway is in beta on Hobby, Pro and Scale.

```sh
gregale ai content-policy <integration-id> \
  --email redact --payment-card redact --iban redact --secrets block \
  --block-term "project falcon"
```

| What the user typed                               | What the model received                               |
| ------------------------------------------------- | ----------------------------------------------------- |
| Refund maya@example.com, card 4242 4242 4242 4242 | Refund [REDACTED:email], card [REDACTED:payment_card] |
| Why does this key fail: sk-proj-…                 | Nothing. The app got `400`                            |
| Summarize Project Falcon for the board            | Nothing. The app got `400`                            |
| Call +1 202 555 0143, 12 Elm Street               | **Everything, unchanged**                             |

Read the last row twice. No filter finds everything, and the next section says
what this one misses.

## What it finds, and what it doesn't

| Found                             | Not found                       |
| --------------------------------- | ------------------------------- |
| Email addresses                   | Names of people                 |
| Payment card numbers              | Phone numbers                   |
| Bank account numbers (IBAN)       | Street addresses                |
| API keys, tokens and private keys | Dates of birth, ID card numbers |
| Words and phrases that you list   | "maya at example dot com"       |

The things on the left have a shape that a program can check. A card number has
a check digit, so most order numbers with 16 digits aren't replaced by mistake.
We tried one, and it went through.

The things on the right need a system that understands text. If your users write
about patients or employees, this filter isn't enough. Look at Presidio in the
comparison below, and ask whether the text has to go to the model at all.

## Replace or refuse?

- **Replace** when the model doesn't need the value. "Write a polite answer to
  this complaint" works the same without the email address.
- **Refuse** when the value should never have been there. An API key in a prompt
  means that somebody copied the wrong thing. They need to know.
- **Leave it alone** when the value is the task. A tool that checks bank account
  numbers can't work on `[REDACTED:iban]`.

When something is replaced, your app gets a header with the counts:
`X-Gregale-AI-Content-Redactions: email=1,iban=1,payment_card=1`. When a call is
refused, the error names the kind of data and never repeats it.

Show the person what happened. "We removed a card number from your message" is
better than an answer that seems to ignore half the question.

## Check the answers too

Personal data also comes back. A model that can search your customer list may put
an address into an answer for somebody else:

```sh
gregale ai content-policy <integration-id> --response-email redact
```

We let the stand-in model answer with an email address. Without this setting the
app received it. With `redact` it received `[REDACTED:email]`, and with `block`
it got a `422` and no answer.

This is a safety net. The real fix is that the model can only read what this
user may see. A [row-level rule in Postgres](/articles/postgres-rest-api-row-level-security)
does that.

## Don't undo it in your logs

Many teams filter the prompt and then write the original into a log file. Check
these places:

- Your app's own log lines, before the call.
- Error reports that include the request body.
- The table where you save conversations.
- Traces that record the prompt.

Decide for each one whether you need the text or only the ID of the call.

## Is this enough for the GDPR?

No tool makes you compliant. Sending less personal data to another company is
one of the things the law asks for, and this helps with that. You still need an
agreement with the model provider, a legal reason to use the data, and a way to
delete it. Ask a lawyer about your case.

## What we tested

We ran this on production on December 23, 2026. A small Node.js app sent prompts
through the gateway to a stand-in model that shows what it received:

- Email address, test card number and IBAN in one prompt: all three replaced.
- A made-up key that looks like an OpenAI key: refused with `400` after 11 ms.
- A phrase from the list, in different capital letters: refused after 8 ms.
- A phone number, a street address and "maya (at) example dot com": not found.
- An email address in the answer: found, with both settings.

We used one example of each kind, in English. We didn't test streamed answers,
images or files.

## How the options compare

| Option                       | What it finds                                  | Good to know                                            |
| ---------------------------- | ---------------------------------------------- | ------------------------------------------------------- |
| Gregale content policy       | Five kinds, plus your own words                | Beta; one command; no names or phone numbers            |
| Microsoft Presidio           | Many kinds, also names, phones and places      | Open source; you run it and tune it; it can guess wrong |
| LiteLLM with Presidio        | What Presidio finds, for every call through it | You can choose to mask or block each kind               |
| Cloudflare AI Gateway DLP    | The kinds in its data loss rules               | Checks prompts and answers; for Cloudflare accounts     |
| Your own regular expressions | What you think of                              | Fine for one format, such as your customer numbers      |

Checked on December 23, 2026.

**Choose Presidio when** names, addresses or health data are in the text. It
finds more, makes more mistakes, and needs somebody to look after it. You can
use both: Presidio in your app, and the gateway as the last check.

## Check it yourself

1. Take 20 real prompts and mark the personal data by hand.
2. Send them to a test model with the policy on.
3. Count what got through. This number tells you more than any table.
4. Add the words that only your company uses with `--block-term`.
5. Search your own logs for the originals.

## Sources

Gregale facts come from the run above and
[the content policy guide](/docs/ai-gateway-guardrails). Others, checked
December 23, 2026: [Microsoft Presidio](https://microsoft.github.io/presidio/),
[LiteLLM with Presidio](https://docs.litellm.ai/docs/proxy/guardrails/pii_masking_v2),
[Cloudflare AI Gateway DLP](https://developers.cloudflare.com/ai-gateway/features/dlp/).

## Related

- [Limit which AI models an app can call](/articles/limit-which-ai-models-an-app-can-call)
- [Token limits for each user](/articles/ai-gateway-token-caps-per-user)
- [Build an AI assistant with history and limits](/articles/build-ai-assistant-with-history-and-limits)
