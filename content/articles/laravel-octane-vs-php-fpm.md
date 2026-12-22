**Octane roughly halved the CPU time per request in our Laravel test, but that
only pays for a bigger server if your app is limited by CPU. At 10 requests a
second it saves about 3% of one core. At 300 it saves most of a core. In return
you get workers that remember things between requests, so check your code for
shared state first.**

| Same Laravel app, one request at a time | PHP-FPM and nginx | Octane with FrankenPHP |
| --------------------------------------- | ----------------- | ---------------------- |
| CPU per request, small JSON reply       | 3.2 ms            | 2.0 ms                 |
| CPU per request, one Postgres query     | 5.3 ms            | 2.5 ms                 |
| Median time, small JSON reply           | 3.8 ms            | 2.1 ms                 |
| Median time, one Postgres query         | 18.9 ms           | 3.7 ms                 |
| Memory with four workers                | About 200 MB      | About 200 MB           |
| State kept between requests             | No                | Yes                    |

## What we tested

On 22 December 2026 we ran one Laravel 13.48 app on a laptop with PHP 8.6, first
behind nginx and PHP-FPM, then with Octane 2.28 on FrankenPHP 1.14.2. Both had
four workers and cached config and routes.

The machine was busy, so we alternated the servers in ten short rounds and
compared the CPU time each one used. That number suffers less from other programs
than the response time does. The memory figures come from an earlier pass, on
macOS. Measure your own in a Linux container before you choose a size.

We also ran FrankenPHP without Octane. It used 3.5 ms and 5.2 ms of CPU, the same
as PHP-FPM. So the gain comes from keeping Laravel loaded, not from the new
server.

## Why it helps, and when it doesn't

### What Octane skips

PHP-FPM starts Laravel for every request: it registers the services, reads the
config and opens a new database connection. Octane does that once per worker and
then hands it request after request. That is why the route with a query gained
most. It no longer had to connect to Postgres each time.

If you already use a connection pooler close to your app, expect a smaller gain.

### Put it in cores, not in requests per second

Multiply the saving by your traffic. For the route with a query we saved 2.8 ms:

| Traffic               | CPU saved       | Worth changing servers for?        |
| --------------------- | --------------- | ---------------------------------- |
| 10 requests a second  | 3% of one core  | No                                 |
| 100 requests a second | 28% of one core | Only if you are close to the limit |
| 300 requests a second | 84% of one core | Often                              |

If a page takes 400 ms because of slow queries, Octane saves about 3 ms of it. Fix
the queries first.

### Workers remember

A static property, a singleton or a growing array survives the request. We sent
three visitors to a route that adds a name to a static list:

```text
/leak?user=ana   {"seen":["ana"]}
/leak?user=ben   {"seen":["ana","ben"]}
/leak?user=cem   {"seen":["ana","ben","cem"]}
```

The third visitor saw the first two names. With PHP-FPM each of them saw only
their own. If the list held a customer's data, this would be a data leak.

Memory grows the same way. A route that kept 50 KB per request took one worker
from 6 MB to 29 MB. Then Octane replaced the worker, which it does after 500
requests by default, and memory fell back. That setting hides small leaks. It
doesn't fix them.

### Deploys need one more step

New code isn't used until the workers restart. `php artisan octane:reload` does
it without stopping the server. In our test the shared list was empty again after
a reload, as it should be. If you deploy containers, the new container already
starts with the new code.

## Which to pick

- **Most small apps:** stay on PHP-FPM, or run FrankenPHP without Octane if you
  want one process in the container.
- **CPU above 60% at peak, with short requests:** try Octane before you pay for a
  larger server.
- **Old packages or a lot of static state:** stay on PHP-FPM until you have
  tested them.
- **Slow queries or slow outside APIs:** Octane won't help much.

Octane doesn't need an always-on server by itself, but it earns its gain on
workers that stay up. On a host that stops your container when it's quiet, each
start pays for loading Laravel again.

## Verify it

Put this in a route, call it with two different names, and make sure the second
reply doesn't contain the first name:

```php
class Seen { public static array $names = []; }

Route::get('/leak', function () {
    Seen::$names[] = request('user');
    return Seen::$names;
});
```

Under Octane it will fail, which shows that the test works. Then test your own
singletons in the same way, and watch the memory of one worker over a few
thousand requests.

## On Gregale

Gregale (we run it) runs Laravel from a Dockerfile, and our guide uses FrankenPHP
without Octane. An app pauses about a second after the last request and later
wakes from a snapshot of its running memory, so Laravel is already loaded when
the next visitor arrives. You pay for memory and time, not CPU, so Octane saves
money there only when it lets you use fewer instances. For steady high traffic,
an always-on server usually costs less.

Related: [host Laravel with a queue and a
database](/articles/host-laravel-app-queue-worker-database), [Symfony in
Docker](/articles/symfony-docker-production) and [what breaks when an app scales
to zero](/articles/what-breaks-when-app-scales-to-zero).

Sources: our test; [Laravel Octane](https://laravel.com/docs/13.x/octane);
[FrankenPHP worker mode](https://frankenphp.dev/docs/worker/). Checked 22 December 2026.
