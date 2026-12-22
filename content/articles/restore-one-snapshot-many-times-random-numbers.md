**If you start the same saved virtual machine twice, both copies can produce the
same "random" numbers.** The state of the random generator is in the saved memory, so
both continue from the same point. Values from the operating system can be refreshed
from outside. Values from a generator inside your program often can't.

We tried it on Gregale (we run it) on December 22, 2026. A small Go app printed one
number from `math/rand` and one from `crypto/rand`. We put it to sleep and woke it
five times, each time from the same saved copy:

| Wake | `math/rand` | `crypto/rand`      |
| ---- | ----------- | ------------------ |
| 1    | 677697      | `f4d32b22a0aa50c6` |
| 2    | 677697      | `4bc5c3d4a4daab74` |
| 3    | 677697      | `41ae3577666c8467` |
| 4    | 677697      | `1ad7ebbcc9226ca1` |
| 5    | 677697      | `e423be2233b4f5ca` |

Go picks a random start for `math/rand` when the program starts. But the program
started only once, before the copy was saved. All five are the same program, at the
same moment of its life.

## Why this happens

A computer can't throw dice. A generator holds a small secret state, and each number
is calculated from it. Know the state, and you know all the numbers that follow.

Normally that is safe, because each process begins with its own state. Snapshots break
this. A snapshot is a copy of the memory, and the state is part of the memory.

```text
          save                 +--> copy A: next number is 677697
app ----> [ state = X ] -------+
                               +--> copy B: next number is 677697
```

For a dice game this is funny. For these it is a security problem:

- session tokens and password-reset links,
- IDs that must be unique, such as order numbers made from random values,
- one-time numbers in encryption, where a repeat can reveal the content.

Any platform that starts apps from snapshots has this question. AWS describes it for
Lambda SnapStart, and Firecracker's documentation has a page about it.

## Layer one: the operating system

Linux has its own generator. Programs read it through `/dev/urandom` or `getrandom`,
and `crypto/rand` in Go does that for every value. So this one must be fixed first,
and it can be fixed for all programs at once.

When a machine wakes up on Gregale, this happens before it gets a request:

1. The server sends fresh random bytes into the machine, over a direct channel.
2. A small program in the machine gives them to Linux and tells it to start again
   from them.
3. It sets the clock, because the clock also stopped when the copy was saved.
4. It answers "ready". Only now can requests come in.

If any of this fails, we don't use the copy. The app starts from zero instead, which is
slower but safe.

### Two mistakes that are easy to make

**Adding is not the same as starting again.** You can write random bytes to
`/dev/urandom`, and Linux accepts them. But it mixes them in and may go on with the old
key for a while. There is a separate call that makes it use a new key at once. You
need both.

**Don't wait for more.** We also attach a hardware source of random bytes to each
machine. Our first version read 256 bytes from it and waited until they came. If they
never come, the app never wakes up. Fresh bytes from
the server are already enough, so now we take what is there and go on.

## Layer two: generators inside your program

This is the harder part. Many languages don't ask Linux for each number. They ask once,
at the start, and calculate the rest themselves, because that is faster. Linux can't
reach that memory.

So the program must be told. For Node.js, Python and newer Java we load a small helper
into the process. After a restore, the machine tells each helper to give its generators
a new state, and waits for the answer. No answer means no restore, and a normal start.

We ran the same test with a Node.js app:

| Wake | `Math.random()` | `randomUUID()` | An ID made once at start |
| ---- | --------------- | -------------- | ------------------------ |
| 1    | 0.7906          | `0bd78575-...` | `bd573806-...`           |
| 2    | 0.9343          | `4dd63d7c-...` | `bd573806-...`           |
| 3    | 0.5919          | `7c1c0b73-...` | `bd573806-...`           |
| 4    | 0.1800          | `de7add70-...` | `bd573806-...`           |
| 5    | 0.0341          | `8caf3fb2-...` | `bd573806-...`           |

The first two columns change now, because the helper did its work. The last one can't.
Our code called `randomUUID()` once when it started and kept the result in a variable.
No platform can know that this text was meant to be random.

And Go? A Go program is one finished file, and there is no place for a helper. That is
why the first table looks as it does. We document it, and we have a small package that
calls your function after each restore.

## What to do in your code

- **Take secrets from the operating system, each time.** `crypto/rand` in Go,
  `secrets` in Python, `crypto.randomUUID()` in Node.js. Not `math/rand`, not
  `random.Random()`.
- **Don't make an ID at startup and keep it.** Things like `const instanceId =
randomUUID()` at the top of a file are the most common mistake. Make it when you
  need it.
- **Let the database be the judge.** Put a unique rule on tokens and order numbers.
  Then a repeat is an error and not two customers with one order.
- **For Go,** if you need a fast generator, give it a new start after each restore.
  Our helper package hands you fresh bytes for it:

```go
import "github.com/gregale-dev/gregale-go/reseed"

func init() {
	reseed.OnRestore(func(fresh [32]byte) error {
		mu.Lock()
		defer mu.Unlock()
		rng = rand.New(rand.NewChaCha8(fresh))
		return nil
	})
}
```

`rng` is your own `*rand.Rand` from `math/rand/v2`, and `mu` is a lock, because
requests run at the same time.

We put this in the Go app and woke it five more times. `rng` gave five different numbers.
The global `math/rand` still gave the same one each time, because the helper only repairs
what you tell it to.

Bun, Deno, Ruby and PHP programs also need care. The
[full list](/docs/container-randomness) says what is covered and what is not.

## When you can ignore all this

If your server starts normally and is never copied while it runs, each process has its
own state and you are fine. The same is true for containers that start from an image:
an image has files, not memory. You need this page only if something saves and
restores running programs: snapshots, some serverless hosts, or a virtual machine that
you clone while it is on.

## Check it yourself

1. Write a route that returns one number from each generator that your app uses, and
   one value that you made at startup.
2. Let the app go to sleep, or run `gregale app park APP`.
3. Call the route and write down the values. Do it five times.
4. Any column that repeats is a problem if you use it for something secret or unique.

## Sources

Both tables are from our own test apps on December 22, 2026. The design notes are
public: [the hook that runs after a restore](https://github.com/poyrazK/faas/blob/main/docs/adr/022-vsock-resume-hook.md)
and [not waiting for hardware](https://github.com/poyrazK/faas/blob/main/docs/adr/148-nonblocking-resume-hardware-entropy.md).
Others, checked December 22, 2026:
[Firecracker on entropy for clones](https://github.com/firecracker-microvm/firecracker/blob/main/docs/snapshotting/random-for-clones.md),
[uniqueness with Lambda SnapStart](https://docs.aws.amazon.com/lambda/latest/dg/snapstart-uniqueness.html),
[Go's math/rand/v2](https://pkg.go.dev/math/rand/v2).

## Related

- [Why every one of our machines has the same IP address](/articles/why-every-vm-has-the-same-ip)
- [What a small VM for each app protects you from](/articles/microvm-isolation)
- [Test that your app survives sleep and wake](/articles/test-app-survives-sleep-and-wake)
