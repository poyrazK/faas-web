**On Gregale, one edge rule blocks the crawlers that collect pages for AI
training and still lets AI search engines, assistants fetching a page for a
user, search engines and people through.** It runs at the gateway, in front of
your app, and it works on crawlers that ignore `robots.txt`. In the production
run below, GPTBot, ClaudeBot and CCBot got `403`, while OAI-SearchBot,
ChatGPT-User, PerplexityBot and a browser got the page.

**[Follow the run](#verified-on-gregale-december-5-2026)**, or jump to
[the commands](#block-training-allow-search).

## Three kinds of AI crawler

AI companies fetch pages for three different reasons, and a site often wants
to treat them differently: training gives nothing back, while AI search and
assistants can send readers.

| Purpose     | Fetches pages                        | Examples                                                                  |
| ----------- | ------------------------------------ | ------------------------------------------------------------------------- |
| `training`  | to train models on                   | GPTBot, ClaudeBot, CCBot, Bytespider, meta-externalagent, Amazonbot       |
| `search`    | for an AI search index               | OAI-SearchBot, Claude-SearchBot, PerplexityBot                            |
| `assistant` | that a user asked an assistant about | ChatGPT-User, Claude-User, Perplexity-User, MistralAI-User, DuckAssistBot |

`robots.txt` can ask each of them to stay away, but it is a request: a
crawler that ignores it still gets your pages. An edge rule refuses the
request instead.

## Verified on Gregale, December 5, 2026

The test used a small HTTP app, `storefront`, that answers every path.

**Log mode first.**
`gregale edge rule recipe apply control-ai-crawlers --app storefront` added
the rule in log mode, where it counts what it would block and never acts.
Seven requests to `/blog/post-1` with the User-Agents of GPTBot, ClaudeBot,
CCBot, OAI-SearchBot, ChatGPT-User, PerplexityBot and Chrome all got `200`.

**Counted by name and purpose.** About a minute later,
`gregale edge rule summary --app storefront` listed each crawler with its
operator and purpose, for example `gptbot 1 (OpenAI, training)` and
`oai-searchbot 1 (OpenAI, search)`, and `gregale edge rule stats` showed the
rule had logged 3 requests: the three training crawlers.

**Enforce.** After `gregale edge rule update 083bb5e5-… --mode enforce`, the
same seven requests gave:

| User-Agent    | Purpose    | Answer |
| ------------- | ---------- | ------ |
| GPTBot        | training   | `403`  |
| ClaudeBot     | training   | `403`  |
| CCBot         | training   | `403`  |
| OAI-SearchBot | search     | `200`  |
| PerplexityBot | search     | `200`  |
| ChatGPT-User  | assistant  | `200`  |
| Chrome        | (a person) | `200`  |

A refused request got an `application/problem+json` body with code
`ip_denied` and the ID of the rule that refused it.

**Blocked crawlers cost nothing.** With the app's idle timeout set to 60
seconds, it parked. Five GPTBot, ClaudeBot and CCBot requests to the parked
app got `403` in 0.47 to 0.49 seconds, and `gregale app instances storefront`
still showed no running instance: refused requests never woke the app, so
they used no compute. The next request from a browser restored the app from
its snapshot and got the page in 0.79 seconds.

**Impersonators.** Anyone can send any User-Agent. A second rule refused
requests that claim to be OAI-SearchBot but do not come from the IP ranges
OpenAI publishes. The same OAI-SearchBot request from the test machine then
got `403`, while ChatGPT-User still got `200`. A request from OpenAI's own
ranges was not part of this run.

## Block training, allow search

```bash
# Start in log mode: count what would be blocked, block nothing.
gregale edge rule recipe apply control-ai-crawlers --app my-site
gregale edge rule summary --app my-site          # requests per AI crawler
gregale edge rule stats --app my-site            # what each rule matched
gregale edge rule update RULE_ID --mode enforce  # start refusing

# Or challenge every AI crawler (challenge rules need Hobby or above; not part of the run).
gregale edge rule recipe apply control-ai-crawlers --app my-site --set purposes=all --set action=challenge
```

For your own rules, three fields describe the crawler: `ai_crawler` (the
crawler the User-Agent names, such as `gptbot`), `ai_crawler_purpose`
(`training`, `search` or `assistant`) and `verified_ai_crawler`, set only when
the request comes from the IP ranges its operator publishes. This is the rule
from the run that refuses fake OAI-SearchBots:

```bash
gregale edge rule create --app my-site --kind ip --match-host @app --match-path '/**' \
  --ip-deny 0.0.0.0/0 --ip-deny ::/0 \
  --match '{"all":[{"field":"ai_crawler","op":"eq","value":"oai-searchbot"},{"field":"verified_ai_crawler","op":"missing"}]}'
```

OpenAI, Perplexity, DuckDuckGo and Mistral publish their ranges. ClaudeBot
and CCBot do not, so they are never verified: block them by name, or not at
all. The [AI crawlers section of the security docs](/docs/security#ai-crawlers)
has the full field list.

## How other platforms control AI crawlers

Checked on each vendor's own pages on December 5, 2026:

| Platform   | How                                                                     | Purposes kept apart                                                                       | Checks the crawler is real                                             |
| ---------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Cloudflare | AI Crawl Control on a zone, Free plan included                          | Search, Agent and Training presets, each blockable on all pages or only on pages with ads | By User-Agent on Free; paid plans add Bot Management detection         |
| Vercel     | AI Bots managed ruleset, all plans, off by default                      | AI Crawlers and AI Assistants; search counts as an assistant                              | Not stated for this ruleset                                            |
| Netlify    | User Agent Blocker extension, an Edge Function on one project at a time | No; AI crawlers are one list                                                              | No, User-Agent only; Netlify says the list is not complete             |
| Render     | No crawler control documented                                           | —                                                                                         | —                                                                      |
| Gregale    | An edge rule recipe, every plan                                         | Training, search and assistant                                                            | By the operator's published IP ranges, for operators that publish them |

Cloudflare's settings apply only to traffic that goes through Cloudflare, and
Vercel's and Netlify's only to sites hosted there. Gregale's rule applies to
apps on Gregale.

**Choose something else when:**

- **You want to block crawlers only on pages with ads, or charge them.**
  Cloudflare offers the first and has pay per crawl in private beta; Gregale
  blocks, challenges or lets a crawler through.
- **Your site is not hosted on Gregale.** A rule here protects Gregale apps
  only.
- **You need a crawler blocked across many sites from one place.** Gregale
  rules are set per app.

## Limits

- Crawlers are recognized by User-Agent. A scraper that sends a browser's
  User-Agent is not an AI crawler to these fields; the
  [browser challenge](/docs/security#browser-challenge) and rate limits cover
  that case.
- Published IP ranges are refreshed every 12 hours and stop counting after 7
  days without a refresh.
- The summary counted requests about a minute after they were made in this
  run.
- An app has room for 5 edge rules on Free, 25 on Hobby, 100 on Pro and 500 on
  Scale; the recipe takes one.

## Sources

Gregale facts come from the production run above, the
[security docs](/docs/security#ai-crawlers), the
[edge rule limits](/docs/edge-rules#limits) and `gregale edge rule` in CLI
rc.396. Other platforms, checked December 5, 2026:
[Cloudflare manage AI crawlers](https://developers.cloudflare.com/ai-crawl-control/features/manage-ai-crawlers/),
[Cloudflare AI traffic options](https://developers.cloudflare.com/changelog/post/2026-07-01-ai-traffic-options/),
[Vercel managed rulesets](https://vercel.com/docs/vercel-waf/managed-rulesets),
[Vercel bot management](https://vercel.com/docs/bot-management),
[Netlify block AI crawlers](https://docs.netlify.com/build/build-with-ai/block-ai-crawlers/),
[Render DDoS protection](https://render.com/docs/ddos-protection).
