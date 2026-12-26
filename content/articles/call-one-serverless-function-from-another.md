**Call the other function by its name through your platform's own client, wait
for the answer only if you need it, and otherwise send the work and move on.**
Avoid calling the public address of your own function, because that path is
slower and open to everyone. On Gregale (we make it), functions in one project
call each other like normal code. In our test a call took 6 to 19 ms once both
functions were awake.

```js
import { functions } from '@gregale/sdk-node/functions/runtime';

const user = await functions.users.call({ email: 'maya@example.com' });
await functions.mailer.send({ to: user.email });
```

`call` waits for the answer. `send` puts the work in line and returns at once.

## Wait or send?

This is the decision that matters, more than the platform.

| Question                                        | Then   |
| ----------------------------------------------- | ------ |
| Do I need the result to answer the user?        | `call` |
| Is it an email, an export, a picture to resize? | `send` |
| Should it be tried again if it fails?           | `send` |
| Must the user see an error if it fails?         | `call` |

While the first function waits, both are running, and on most platforms you pay
for both. With three functions that wait for each other, you pay for three. The
time adds up as well: if each of them has a slow first start, the user gets all
three.

That is why AWS advises against functions that call each other and wait. The
advice is good for long chains. One short call for something you need right now
is fine.

## Put them in one project

```yaml
functions:
  - name: web
    root: functions/web
    runtime: node24
    entry: true
  - name: users
    root: functions/users
    runtime: node24
    input:
      type: object
      required: [email]
      properties:
        email: { type: string }
  - name: mailer
    root: functions/mailer
    runtime: node24
```

After `gregale deploy`, each function can call the others by name. You need no
address, no key and no list of URLs in environment variables. The calls stay
inside the platform. It works from Node.js, Python and Go, and the functions can
use different languages.

## Check the input at the door

A spelling mistake between two functions is hard to find. The caller sends
`mail`, the other one reads `email`, and three steps later something is
`undefined`.

With an `input` description as above, the platform checks each call first. In
our test a call without `email` was refused with `422` and the text `input.email
is required`. The code of the function didn't run.

The check covers calls between functions only. A request from the internet isn't
checked, so a public function still has to look at its own input.

From the same description you can create types for your editor:

```sh
gregale function types
gregale function types --check    # in CI: fails if they are out of date
```

## When you want the result later

`send` returns an ID. You can wait for it, look at it later, or name a function
that is called when the work is done:

```js
const job = await functions.mailer.send(input, { onComplete: 'web' });
const result = await job.wait();
```

Work that was sent is tried again after an error. So it can run twice. Give it
an ID of your own, such as the order number, and check it before you charge a
card or send an email. There is more on this in [retries between services](/articles/timeouts-retries-between-services-without-charging-twice).

## What we tested

We ran this on production on December 23, 2026, with three Node.js functions in
one project:

- The first `call` took 283 ms, because the second function had to wake. The
  next ones took 6 to 19 ms.
- `send` returned after 17 to 40 ms, and the mail function finished later.
- `wait` for work of 1.5 seconds took 1.76 seconds. The very first time it took
  10.1 seconds, because the function had never started before.
- A call with a missing field got `422`, code `function_input_invalid`.

We didn't test calls between two languages, and we didn't measure many calls at
the same time.

## How the options compare

| Option                      | How you call                         | Good to know                                               |
| --------------------------- | ------------------------------------ | ---------------------------------------------------------- |
| Gregale functions           | `functions.name.call()` or `.send()` | In one project, or apps you list under `calls`             |
| Cloudflare service bindings | `env.NAME.method()`                  | Runs on the same server by default, so there is no network |
| AWS Lambda                  | The SDK, waiting or as an event      | You give the caller the right to invoke the other function |
| The public URL              | `fetch('https://...')`               | Works everywhere; you must protect the address yourself    |

Checked on December 23, 2026.

**Choose Cloudflare when** your functions are small and already Workers. **Put
both into one function when** they are always changed together and one never
runs without the other. A normal import is faster than any call.

## Check it yourself

1. Draw the calls between your functions. Mark each arrow with wait or send.
2. Look for a chain of three that wait. Try to turn one arrow into send.
3. Send a wrong input and read the error you get.
4. Let everything go to sleep, call once, and note the time.
5. Make the second function fail and check what the user sees.

## Sources

Gregale facts come from the run above and
[the guide on calling functions](/docs/functions-call-another). Others, checked
December 23, 2026:
[Cloudflare service bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/),
[AWS on event-driven design](https://docs.aws.amazon.com/lambda/latest/dg/concepts-event-driven-architectures.html).

## Related

- [Functions on Gregale: languages, limits and one address](/features/functions)
- [Put several functions behind one URL](/articles/several-functions-behind-one-url)
- [Answer at once and finish the work later](/articles/return-response-and-finish-work-in-background)
- [Let only one service call your internal API](/articles/let-only-one-service-call-internal-api)
