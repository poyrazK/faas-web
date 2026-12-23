**Keep the prompt outside your code, give every change a version number, and let
the app ask for the prompt by name.** Then a new wording goes live when you
promote it, and going back is one command. With managed prompts on Gregale (we
make it) we pushed a new version, promoted it and rolled it back in five seconds
in total, without a deployment. Managed prompts are part of the AI gateway,
which is in beta on Hobby, Pro and Scale.

```sh
gregale ai prompts push support-reply.yaml     # version 2, not live yet
gregale ai prompts diff support-reply 1 2
gregale ai prompts promote support-reply 2
gregale ai prompts rollback support-reply      # back to version 1
```

## Why a prompt in the code hurts

A prompt changes more often than the code around it. Someone from support reads
the answers, sees that they are too long, and wants one sentence changed. If the
prompt is a string in the repository, that sentence needs a pull request, a
build and a release. So people collect changes and ship five at once, and nobody
knows which one made the answers worse.

Moving the text to an environment variable or a database row helps with speed.
It also removes the review and the history. You want both: a fast change and a
list of who changed what.

## Write the prompt as a file

```yaml
# support-reply.yaml
name: support-reply
messages:
  - role: system
    content: You answer support questions for {{product}} in at most two sentences.
  - role: user
    content: '{{question}}'
defaults:
  product: Acme
target:
  integration_id: <integration-id>
  model: gpt-5-mini
params:
  temperature: 0.2
  max_tokens: 200
note: first version
```

Keep this file in Git, next to the code. The pull request stays the place where
people discuss the wording. What changes is that merging it doesn't need a
release of the app.

Each `push` stores a new version that can't be edited afterwards. The first one
goes live at once. Later ones wait until you promote them.

## Call it by name

```js
import { aiPrompt } from '@gregale/sdk-node/preview';

const { text, version } = await aiPrompt('support-reply').run({ question });
```

The app sends the variables and gets the answer back, with the version that
wrote it. Log that number. When a customer complains about an answer, you want
to know which wording they saw.

Without the SDK it is a normal `POST` to `$GREGALE_OUTBOUND_URL/p/support-reply`
with the variables as JSON.

## Try the new version on some calls first

A prompt that looks better on three examples can be worse on real questions.
Send it a part of the calls:

```sh
gregale ai prompts canary support-reply 2 --percent 10 --min-calls 50 --window 30
gregale ai prompts stats support-reply
```

`stats` shows calls, errors, time to the first byte and cost for each version.
If the new version fails more often than the old one, it is taken out by itself.
That catches errors and slowness. It doesn't catch a polite but wrong answer, so
read some answers yourself, or compare the two versions with a judge model
through `gregale ai prompts evaluate`.

## What still needs a release

A new variable. If the prompt asks for `{{customer}}` and your app doesn't send
it, the call fails. Release the app that sends the extra variable first, then
promote the prompt that uses it. A variable that the live prompt doesn't use is
ignored, so that order is safe.

The same goes for a change in the answer's format. If your code expects JSON
with a field called `reply`, a prompt that renames it breaks the code.

## What we tested

We ran this on production on December 23, 2026, with a small Node.js app and a
stand-in for the model, so no real provider was called:

- Version 1 was live right after the first push. Version 2 stayed out until we
  promoted it.
- `render` showed the finished messages for version 2 without calling a model.
- The next call after `promote`, about two seconds later, used version 2.
- Push, promote and rollback together took five seconds. The app wasn't
  restarted.
- With a canary at 20%, 100 calls were split into 81 for version 1 and 19 for
  version 2.
- A version with a variable that the app didn't send got `400`, code
  `outbound_ai_prompt_variable_missing`, after one millisecond. The model was
  never called.

We didn't test `evaluate` with a judge model, and a stand-in can't tell you
whether a wording is good.

## How the options compare

| Option                  | A change goes live               | Good to know                                               |
| ----------------------- | -------------------------------- | ---------------------------------------------------------- |
| Gregale managed prompts | On the next call after `promote` | Beta; the calls run through the Gregale AI gateway         |
| Langfuse                | When you move the label          | Open source; SDKs cache a prompt for 60 seconds by default |
| A string in the code    | After a build and a release      | Reviewed and tested with the code; slow for small edits    |
| An environment variable | After a restart                  | No versions, no diff, awkward for long text                |

Checked on December 23, 2026.

**Choose Langfuse when** you also want its traces and scores, or your apps call
the provider directly. **Keep the prompt in the code when** one developer
changes it once a month, or when the prompt and the code that reads the answer
always change together.

## Check it yourself

1. Move one prompt out of the code and push it as version 1.
2. Call it from the app and log the version.
3. Change one sentence, push, and look at the diff.
4. Promote it, make a call, and check the version in your log.
5. Roll back and check again. Do this before you need it.

## Sources

Gregale facts come from the run above and
[the managed prompts guide](/docs/ai-gateway-managed-prompts). Others, checked
December 23, 2026:
[Langfuse prompt version control](https://langfuse.com/docs/prompt-management/features/prompt-version-control),
[Langfuse prompt caching](https://langfuse.com/docs/prompt-management/features/caching).

## Related

- [Try a new AI model on 10% of traffic](/articles/try-new-ai-model-on-10-percent-of-traffic)
- [Roll back code, prompt and model together](/articles/roll-back-ai-agent-code-prompt-model)
- [Limit which AI models an app can call](/articles/limit-which-ai-models-an-app-can-call)
