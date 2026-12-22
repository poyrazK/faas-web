**We run every command in our guides on our own production platform before we publish
them. In one week in December 2026, that found six bugs in Gregale (we run it) that our
tests had missed.** Two are fixed and wait for the next release, one fix is in review, and
three are still open. This page lists all six, and what a guide does that a test
doesn't.

| What we saw while writing                        | What was wrong                            | On December 22 |
| ------------------------------------------------ | ----------------------------------------- | -------------- |
| 7 of 14 test runs ended with "platform problem"  | Two schedulers raced, the wrong one won   | Fixed          |
| Deploys that hung for 10 to 26 minutes           | A dead upload that nobody noticed         | Fixed          |
| Four big reports counted as one                  | A peak measured from the wrong moment     | In review      |
| A payment call that arrived twice                | A step ran again after a long wait        | Open           |
| A cached page that wasn't cached for some people | Our own cookie switched off our own cache | Open           |
| An agent that couldn't undo its own work         | A missing field in one answer             | Open           |

"Fixed" means that the change is merged. Until the next release, customers can still meet
these bugs.

## A race that looked like bad luck

We were writing a guide about testing an app with its own copy of a database. Half of the
runs failed: 7 of 14. If we ran the same thing again, it often worked.

That is the most dangerous kind of bug. "Try again" works, so nobody writes to support.

Two of our schedulers can pick up the same task. One runs on the machine that holds the
app's files, and the other one doesn't have them yet. Each was free to take the task, and
when the second was quicker, the task failed. The
[fix](https://github.com/poyrazK/faas/pull/9188) lets a scheduler take only the tasks of
its own apps.

## The upload that didn't end

Our storage provider sometimes stops answering in the middle of a file. There is no error.
The connection is open, and nothing comes back. Our code waited politely, up to 15 minutes
for each try.

We knew that uploads were sometimes slow. The guides showed us how it felt. While we built
the test apps for this series, five deploys hung for 10 to 26 minutes, and all we saw was
a step that didn't finish.

In a worse case, the app went online without the saved copy that makes it wake quickly. On
one machine, 59 of about 95 first copies failed in two hours. Now an upload that gets no
answer [starts again](https://github.com/poyrazK/faas/pull/9189) on a new connection
instead of waiting.

## Four reports, one peak

Gregale can tell you which route needs the most memory. We made a route that takes 600 MB,
called it four times, and the tool saw one peak. So it had nothing to suggest.

It compared each minute with the first measurement of the same minute. But the request had
already started by then, so the big number looked normal. The
[change](https://github.com/poyrazK/faas/pull/9190) compares with the minute before.

## The call that came twice

For our [refund guide](/articles/build-refund-approval-that-waits-days) we wrote a small
payment service that only keeps a list of calls. After a manager approved a refund, the
list had two calls, five seconds apart. It was the same in the second test. The workflow's
own list showed one attempt.

No money would have been lost, because both calls had the same key. A payment provider that
knows such keys ignores the second call. But a step that is done shouldn't run again. This
bug is open, and the guide says so.

## Our cookie against our cache

In the [waitlist guide](/articles/build-launch-day-waitlist) we turned on two of our own
features: a cache for the page, and a check for real browsers. Each worked. Together, the
check gave every visitor a cookie, and the cache doesn't store pages for people with
cookies.

We had never used the two together on one page. A customer would, on the most important
day of the year.

## The missing field

In the [coding agent guide](/articles/coding-agent-builds-and-ships-feature), the agent
tried to undo its own deploy with the tool we made for that. The answer had no plan
number, so the tool refused it. The same undo from the command line took a second.

## We also found bugs in our own examples

The platform wasn't always wrong. Four times, it was the example:

- **Saving before sending.** Our invoice reader and our price tracker both saved a row and
  then sent the message. When the message failed, the row said "done", and nobody heard
  about it. The order must be the other way around.
- **Two time zones.** A nightly report used one zone in the code and another in the
  schedule.
- **A limit that was always too small.** We gave each user 300 AI tokens a day and allowed
  400 for one answer. So every question was refused.

If we make these mistakes in 60 lines, you may have them too. All four guides now show
the corrected code and the mistake.

## What a guide does that a test doesn't

- **It starts from zero.** A test has everything prepared. A guide begins with an empty
  folder, like its reader.
- **It uses features together.** Most of these bugs were between two parts, not inside one.
- **It reads the message.** A test checks that there is an error. A person sees that the
  error is no help.
- **It waits.** A guide runs at normal speed, on the real machine, on a bad day too.

This doesn't replace tests. For the merged bugs we wrote tests, so that they can't come
back.

## Do the same with your product

1. Take your most-read help page and follow it in a new account. Copy, don't type.
2. Write down each time you do something that the page doesn't say.
3. Break one thing: a wrong key, a full disk, a service that is down. Read the message as a
   new customer.
4. Repair the product first. Then the page is often shorter.

## Sources

The bugs and the numbers come from our own runs in December 2026, and from the pull
requests linked above, in our public code. We last checked their state on December 22.

## Related

- [Test a real copy of your app with its own database](/articles/test-real-deployed-copy-with-own-database)
- [Test what happens when a dependency fails](/articles/test-app-when-dependency-fails)
- [Why every build gets its own machine](/articles/why-every-build-gets-its-own-vm)
