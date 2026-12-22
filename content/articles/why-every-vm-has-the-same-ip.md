**Every app on Gregale (we run it) sees the same IP address for itself:
`10.0.0.2`.** It is on purpose. An app that sleeps is a saved copy of a running
machine, and that copy has its IP address in memory. If every machine has the same
address inside, one saved copy can start on any server, as many times as we need.

We asked three of our own test apps for their address on December 22, 2026:

```text
b17-refund:    ["10.0.0.2/30"]
b17-watcher:   ["10.0.0.2/30"]
b17-client-01: ["10.0.0.2/30"]
```

They ran at the same time and nothing collided. This is how that works, and what it
cost us to get it right.

## The problem: a snapshot remembers everything

Each app runs in its own small virtual machine, made with Firecracker. When nobody
uses the app, we save the whole machine to disk and stop it. That is a snapshot. When
a request comes, we load the snapshot and the app goes on where it stopped. It skips
the start of Linux, Node.js and your code.

A snapshot is not a list of settings. It is the memory of the machine: the open
files, the network card, and the IP address that Linux gave that card.

So think about what happens when an app is busy and needs a second copy. We load the
same snapshot again. Now there are two machines, and both are sure that they are
`10.0.0.2`.

## Three ways out

| Idea                                | What goes wrong                                                                                                     |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Give each machine its own address   | The snapshot has the old one. You must change it after each start, inside the app's Linux, before the first request |
| No network, only a direct channel   | Programs expect a normal network. Database and HTTP libraries would not just work                                   |
| Same address everywhere, kept apart | You need a private network for each machine, and a translation step outside it                                      |

We took the third. The first one looks natural, but it puts work into the worst
moment: while a visitor waits. It also fails in ways that are hard to see, because
programs may have read the old address already and kept it.

## How two machines can have one address

Linux has network namespaces. A namespace is a separate copy of the network: its own
cards, its own routes, its own firewall. Two namespaces can use the same address, the
same way two houses can both have a room called "kitchen".

```text
 visitor
    |
 gateway
    |                      server
    +--> 10.100.0.7 --> [ namespace A:  10.0.0.1 -- 10.0.0.2  app, copy 1 ]
    |
    +--> 10.100.0.8 --> [ namespace B:  10.0.0.1 -- 10.0.0.2  app, copy 2 ]
```

Each machine gets one namespace. Inside it, the machine is `10.0.0.2` and its way out
is `10.0.0.1`, always. Outside, the namespace has its own address, which is different
for each one. A rule in the namespace translates between the two.

The gateway only knows the outside address. The app only knows the inside address.
Neither needs to know about the other.

This gives us something else for free. An app can't guess the address of another
app, because every address it can see is its own. Traffic to private ranges is
blocked at the namespace, so an app can't try the neighbors either.

## The slow part we didn't expect

Making a namespace is not free. You create it, add two cards, set the routes and load
the firewall rules. That is tens of milliseconds, while a visitor waits.

So we make them before we need them. Each server keeps four empty namespaces ready.
When an app wakes up, it takes one. After the app stops, its namespace is destroyed.
We never give a used one to another app.

Then we looked at the numbers and found that many apps never got a ready one:

- We prepared the namespaces for port 8080.
- Node.js apps often listen on 3000, and Python apps on 8000.
- A namespace for the wrong port didn't match, so we threw the prepared one away and
  built a new one during the wake.

In production, 24 of 24 wakes on such ports paid 40 to 114 milliseconds for this. The
apps on 8080 paid nothing. We changed one thing: the port no longer has to match. When
it is different, we replace that one rule in the prepared namespace, and keep the rest.

## The spare ones were too noisy

The second surprise came a few days after we turned this on for everyone. An idle server, with no app awake, was
filling its system log. About 4,800 lines an hour, and 96% of the log was the same
thing: network cards coming and going.

It was our own spare namespaces. They expired after 60 seconds, so an idle server
rebuilt all four of them every 45 seconds, all day. The short life was only there to
be careful. It wasn't needed, because we check each namespace again when an app takes
it. They now stay for up to an hour, and we replace them after 30 minutes.

The lesson was not about networks. A cache on an idle machine is also work, and
nobody looks at idle machines.

## What this means for your app

- **Listen on `0.0.0.0`, not on `127.0.0.1`.** Requests arrive at `10.0.0.2`. An app
  that only listens on localhost never gets them. The deploy tells you when it sees
  this.
- **Don't use your own IP address as an ID.** Every copy has the same one, and so does
  the host name. If you need a name for a copy, make a random one per use. See
  [random numbers after a restore](/articles/restore-one-snapshot-many-times-random-numbers).
- **Don't put the inside address into a list of servers.** Two copies can't reach each
  other at `10.0.0.2`. Each one would talk to itself. Use the app's name instead.
- **For a firewall at another company,** the inside address says nothing. You need a
  [fixed outgoing address](/docs/static-egress-ip).

## Does everyone do it like this?

The idea is not ours. Firecracker's own guide for running many copies of one snapshot
describes the same setup: one namespace for each machine, the same card and address
inside, and translation outside. It names the reason too: the copies would conflict
without it.

If you run your own machines and never copy a snapshot, you don't need any of this.
Give each one a normal address and keep your life simple.

## Check it yourself

1. Deploy two small apps.
2. Ask each one for its address with `gregale app exec APP -- hostname -I`, or print
   it from your code.
3. Send a request to both at the same time. Each answers for itself.

## Sources

Our design notes are public:
[the identical inner network](https://github.com/poyrazK/faas/blob/main/docs/faas_implementation_spec.md)
(decision ADR-009) and
[namespaces prepared before a wake](https://github.com/poyrazK/faas/blob/main/docs/adr/149-prepared-unused-network-cache.md),
with the measurements above. Firecracker:
[network for clones](https://github.com/firecracker-microvm/firecracker/blob/main/docs/snapshotting/network-for-clones.md),
checked December 22, 2026.

## Related

- [What a small VM for each app protects you from](/articles/microvm-isolation)
- [Scale to zero without slow cold starts](/articles/scale-to-zero-without-cold-starts)
- [Why every build gets its own machine](/articles/why-every-build-gets-its-own-vm)
