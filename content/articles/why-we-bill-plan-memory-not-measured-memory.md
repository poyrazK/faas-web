**There are three common ways to charge for a server's memory: a fixed price per
month, the size you set for each second it runs, or the memory your app really
used.** The third sounds the fairest. On Gregale (we run it) we chose the second for
apps, and we measure memory only to help you pick a smaller size. This page explains
why, and when the choice is wrong for you.

| You pay for                     | Good when                       | The bad surprise                           |
| ------------------------------- | ------------------------------- | ------------------------------------------ |
| A fixed server per month        | The app is busy all day         | You pay the same when nobody comes         |
| The size you set, while it runs | Traffic comes and goes          | A size that is too large costs money       |
| The memory used, while it runs  | The app is always on, but small | A slow leak or a cache makes the bill grow |

## What we measured in our own apps

On December 22, 2026 we ran six small test apps for other guides: a refund workflow, a
price tracker, a chat, an AI assistant and so on. All had 512 MB. This is what they
used:

| App             | Usual memory | Highest |
| --------------- | ------------ | ------- |
| Booking API     | 69 MB        | 70 MB   |
| Refund workflow | 67 MB        | 86 MB   |
| Price tracker   | 68 MB        | 86 MB   |
| Support chat    | 86 MB        | 86 MB   |
| AI assistant    | 79 MB        | 96 MB   |
| Invoice reader  | 113 MB       | 122 MB  |

So a bill by measured memory would look about six times smaller here. Why not do that? Two
answers. The first is that these apps should not have 512 MB, and 128 or 256 MB is a
click away. The second is what happens to that number over time.

## Memory use is not something you decide

With a size, you decide the price. With measured memory, these decide it:

- **The garbage collector.** Node.js, Java and Go keep memory that they don't need at
  the moment, because giving it back is work. The same code can use 90 MB or 300 MB,
  depending on how much room it sees.
- **The file cache.** Linux keeps files that you read in memory. That is good for you,
  and it is not clear if you should pay for it.
- **A library update.** A new version loads 40 MB more at the start. Nobody notices,
  until the end of the month.
- **A leak.** This is the worst one. The app works, the graph goes up slowly, and so
  does the bill.

None of these is in your code review. We wanted a price that you can calculate before
the month starts:

```text
GB-hours = (memory you set + 8 MB) / 1,024 x hours awake
```

The 8 MB is for the virtual machine around your app. It is the same for all apps. For
an app with 256 MB that is awake 60 hours in a month, this is 15.5 GB-hours. You
don't need to measure anything to know it.

## The other half: what counts as running

A size per second is only fair if the seconds are fair. This part matters more than
the memory.

A small API that gets a request every few minutes works for a few seconds per hour.
If you pay for the whole hour, the size makes no difference. So we don't count:

- **Sleeping.** After the idle time, the app is saved to disk and uses no memory.
- **Pauses between requests.** About a second after the last request, the machine stops
  getting processor time. That time is free too, until the next request.
- **Builds.** They run on our side and are not billed.

What does count: every second with a request open, about one second after it, and work
in the background that keeps the app busy. A chat server with open connections is
awake all the time, unless the platform
[holds the connections for it](/articles/websockets-sse-scale-to-zero).

## Where we do bill what is used

There is one product where we do it the other way: sandboxes, the machines that AI
agents start to run code. Nobody can say before what an agent will do in there, and
a size would be a guess. So a sandbox pays for the memory it holds, with a minimum of
256 MB.

That is the rule we use now. If a person knows the program, let the person pick the
size. If nobody knows it, measure.

## What we still measure, and for what

We read the memory of each running app every second. It never goes on a bill. It is
there for two questions.

**Is my app too large?**

```bash
gregale metric resources my-app --since 24h
```

It prints the usual and the highest memory, and which route caused the peak. Set the
size a bit above the highest value. For the booking API above, 128 MB is enough.

**Is one route the reason?** If a single report needs ten times the memory of all
others, [move it to its own app](/articles/move-memory-heavy-route-to-own-app).

If an app needs more than its size, Linux stops it. That is the price of a fixed size:
too small fails, while measured memory would only cost more. We think a clear error is
better than a quiet bill, but you may see it differently.

## When measured memory is the better deal

- **An app that is always awake and small.** A bot that holds one connection all month
  and uses 60 MB is a good case for a host that bills by use, or for a small fixed
  server.
- **An app with short, very high peaks.** You must set the size for the peak. With
  measured memory you pay for the peak only while it lasts.
- **A database.** It uses all the memory it gets, so any size-based price is simply its
  price.

And if your app is busy day and night, a fixed server is usually the lowest price of
all three. No clever billing changes that.

## How others do it

| Host             | Memory on the bill                             |
| ---------------- | ---------------------------------------------- |
| AWS Lambda       | The size you set, for the time it runs         |
| Google Cloud Run | The size you set, for the time it runs         |
| Railway          | The memory used, per minute                    |
| Render services  | A fixed instance, counted by the second        |
| Gregale          | The size you set plus 8 MB, for the time awake |

Checked on December 22, 2026.

## Check it yourself

1. Read the highest memory of your app over a normal week.
2. Multiply it by the hours it is awake. That is the price by use.
3. Do the same with the size you set. That is the price by size.
4. If the two are far apart, the size is wrong, not the way of billing.

## Sources

Our numbers come from the test apps above. The rules are in
[billing](/docs/billing) and [plans](/docs/plans), and the original decision is in our
public [design document](https://github.com/poyrazK/faas/blob/main/docs/faas_implementation_spec.md),
section 4.7. Others, checked December 22, 2026:
[AWS Lambda pricing](https://aws.amazon.com/lambda/pricing/),
[Cloud Run pricing](https://cloud.google.com/run/pricing),
[Railway pricing](https://docs.railway.com/pricing/plans),
[Render pricing](https://render.com/pricing).

## Related

- [What a container costs when it is mostly idle](/articles/docker-container-hosting-cost-duty-cycle)
- [Scale-to-zero pricing compared](/articles/which-hosting-platforms-scale-to-zero#three-monthly-bills-worked-out)
- [Move one memory-heavy route to its own app](/articles/move-memory-heavy-route-to-own-app)
