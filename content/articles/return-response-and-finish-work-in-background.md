**Hand the work to something that outlives the request, answer the user with an
ID, and let that thing try again if the work fails.** A promise that you don't
wait for is the wrong tool: on many platforms the process is stopped once the
answer is out, and the work stops with it. On Gregale (we make it) one API call
does the handing over. In our test it was accepted in 0.45 seconds while the
work took two seconds, and a task that failed twice was finished on the third
try, five seconds after the start. This is in beta on Hobby, Pro and Scale.

```http
POST https://api.gregale.dev/v1/apps/my-api/invoke/async
Authorization: Bearer <api-key>
Idempotency-Key: resize-42

{"path": "/work", "method": "POST", "payload": {"id": 42}}
```

The answer is `202 Accepted` with an ID. Your own app then gets the request on
`/work`, a moment later.

## Three ways, from simple to safe

**Work after the response.** Vercel, Cloudflare and Supabase have a function
called `waitUntil`. It keeps the function alive until your promise is done. That
is good for a log entry or a cache update. If the work fails, it is lost, and it
has to fit into the time limit of the function.

**A background request.** The platform stores the task, calls your app with it,
and tries again after an error. It fits emails, image sizes, a slow API or a
report of a minute.

**A job.** For work of ten minutes or more, start a separate process with its
own time limit and its own memory.

Ask one question to choose: what happens if this work is lost? If the answer is
"nothing", take the first way.

## What your app has to do

The task arrives as a normal request with some extra headers:

```js
app.post('/work', async (req, res) => {
  const id = req.get('X-Faas-Invocation-Id');
  if (await alreadyDone(id)) return res.sendStatus(200);

  await resizeImage(req.body.id);
  await markDone(id);
  res.sendStatus(200);
});
```

Your answer decides what happens next:

| Your app answers          | Then                                           |
| ------------------------- | ---------------------------------------------- |
| `2xx`                     | Done                                           |
| `5xx`, `408` or `429`     | Another try, after a short wait                |
| Any other `4xx`           | The task ends. The same input would fail again |
| Nothing, the time is over | Another try, after a longer wait               |

So don't answer `500` for bad input. It would be tried again and again. And
don't answer `400` when a service is down for a minute.

A task can run twice. That is why the code above looks up the ID first.

## Tell the user when it is done

The user has a page open and wants to know. Three ways work:

- Show the ID's state. The page asks your app every two seconds.
- Send an email with a link. This is best for anything over a minute.
- Push a message over a WebSocket, if you already have one.

Save the state in your own database, for example `waiting`, `done` or `failed`.
Then the page works after a reload, and you can show a list. The article on
[downloads after a background job](/articles/batch-jobs-fan-out-retry-failed-inputs#download-the-files-after-the-job-is-done) has a complete
example.

## The limits

One try may take one minute on Hobby, five on Pro and 15 on Scale. There are up
to 3, 10 and 25 tries. The input is JSON of up to 64 KiB on Hobby, so send the
address of a file and not the file.

Every task runs in your normal app. A flood of tasks can slow down your users.
If that happens, give the work its own app.

## What we tested

We ran this on production on December 23, 2026, with a Node.js app:

- A task of two seconds was accepted after 0.45 seconds, measured from Turkey.
- A task that answered `503` twice was finished on the third try, after five
  seconds in total.
- A task that answered `400` ended after one try. Its state was `dead_letter`.
- Two requests with the same `Idempotency-Key` got the same ID, and the work ran
  once.
- The app got the ID, the number of the try and the time left, about 30 seconds,
  as headers.

We didn't test thousands of tasks at once, and we didn't stop the app in the
middle of a task.

## How the options compare

| Option                      | If the work fails          | Good to know                                          |
| --------------------------- | -------------------------- | ----------------------------------------------------- |
| Gregale async invocation    | 3 to 25 tries, by plan     | Beta; a normal route in your app                      |
| AWS Lambda, asynchronous    | Two more tries by default  | For functions; up to 30 minutes for event functions   |
| Vercel `waitUntil`          | Lost, unless you handle it | Same time limit as the function; `after()` in Next.js |
| Cloudflare `waitUntil`      | Lost, unless you handle it | For short work after the response                     |
| A queue you run, with Redis | As you set it up           | Full control; one more server and a worker process    |

Checked on December 23, 2026.

**Choose `waitUntil` when** losing the work is fine. **Choose your own queue
when** you need priorities, or an order that must be kept.

## Check it yourself

1. Find a slow route and measure which part the user doesn't need.
2. Move that part to its own route and call it in the background.
3. Let it answer `503` once, and look for the second try in the log.
4. Send the same task twice and count the emails.
5. Restart the app while a task runs, and see if it is finished later.

## Sources

Gregale facts come from the run above and
[the async invocations guide](/docs/async-invocations). Others, checked December
23, 2026:
[AWS Lambda asynchronous retries](https://docs.aws.amazon.com/lambda/latest/dg/invocation-async-error-handling.html),
[Vercel `waitUntil`](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package),
[Cloudflare context API](https://developers.cloudflare.com/workers/runtime-apis/context/),
[Supabase background tasks](https://supabase.com/docs/guides/functions/background-tasks).

## Related

- [Call one serverless function from another](/articles/call-one-serverless-function-from-another)
- [Offer a download when a background job is done](/articles/batch-jobs-fan-out-retry-failed-inputs#download-the-files-after-the-job-is-done)
- [Long-running background jobs in Next.js](/articles/nextjs-background-jobs-long-running)
- [Background work on Gregale, with a real run](/features/background-work)
