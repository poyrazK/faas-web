**Build the Symfony cache into the image, make the code read-only, and give the
app one writable folder that you name while building. In our test a warmed image
answered its first request in 0.11 seconds and a cold one in 0.64. A cold image
that couldn't write returned a 500. The least obvious case is a warmed,
read-only image: every page works, but your cached values are never saved.**

| Image                               | First request | Values saved with `cache.app` |
| ----------------------------------- | ------------- | ----------------------------- |
| Warmed, writable                    | 200, 0.11 s   | Yes                           |
| Not warmed, writable                | 200, 0.64 s   | Yes                           |
| Warmed, read-only                   | 200, 0.11 s   | **No, and no error**          |
| Not warmed, read-only               | **500**       | No                            |
| Warmed, read-only, share folder set | 200, 0.11 s   | Yes                           |

## What we tested

On 22 December 2026 we built a small Symfony 8.2 app on PHP 8.6 with Twig, two
assets and one route that uses the cache. We ran the production steps, removed
write permission from the files and started five fresh copies.

It ran on macOS with PHP's built-in server and OPcache on, not in Docker. The
commands and the errors are the app's own. The Dockerfile below puts the same
steps in order, but we didn't build it.

## The Dockerfile

```dockerfile
FROM composer:2 AS build
WORKDIR /app
COPY composer.json composer.lock symfony.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist
COPY . .
ENV APP_ENV=prod APP_DEBUG=0 APP_SHARE_DIR=/tmp/share
RUN composer dump-autoload --no-dev --classmap-authoritative \
 && composer dump-env prod \
 && php bin/console asset-map:compile \
 && php bin/console cache:clear

FROM dunglas/frankenphp:1-php8.6-alpine
WORKDIR /app
ENV APP_ENV=prod APP_DEBUG=0 APP_SHARE_DIR=/tmp/share SERVER_NAME=:8080
COPY --from=build /app /app
RUN mkdir -p /tmp/share && chown www-data /tmp/share /data/caddy /config/caddy
USER www-data
```

If a package needs a PHP extension, install it in both stages. Add `.env.local`,
`var/` and `vendor/` to `.dockerignore`, so that a laptop's cache and secrets
don't end up in the image.

## Why each step is there

### Warm the cache while you build

`cache:clear` in the `prod` environment deletes the old cache and builds the new
one: the service container, the routes and the Twig templates. That was more than 180
files in our small app.

Without it, the first visitor of every new replica waits while Symfony writes
those files. With a larger app that takes longer than our 0.64 seconds. If the
folder can't be written, there is no page at all:

```text
Unable to create the "cache" directory (/app/var/cache/prod).
```

### Read-only code is fine

`COPY` leaves the files owned by root and the app runs as `www-data`, so the app
can't change its own code. A warmed Symfony doesn't need to. Pages, routes and
templates worked without a single write.

### The write that fails quietly

`cache.app` is where your own cached values go. By default it is a folder. When
the folder is read-only, Symfony calculates the value, fails to save it, and
carries on. Our test route returned a new timestamp on every call instead of the
saved one. Visitors see a normal page. You see a slow app and more load on the
database.

Symfony has a setting for this folder, `APP_SHARE_DIR`. There is a catch: the path
is written into the compiled container. When we set it only at run time, nothing
changed. It has to be set **before** `cache:clear` runs, as in the Dockerfile
above.

A folder in a container is private to that replica and is empty after a restart.
If several replicas must share the values, use Redis instead:

```yaml
# config/packages/cache.yaml
framework:
  cache:
    app: cache.adapter.redis
    default_redis_provider: '%env(REDIS_URL)%'
```

### Compile the assets too

`asset-map:compile` writes hashed files to `public/assets`, which the web server
can send directly. Run it in the build. At run time the folder is read-only.

### Send logs to stderr

Symfony's default production logging already writes JSON to `php://stderr`. Keep
it that way. A log file inside the container disappears with it.

## What it uses

Our app used about 37 MB of memory with one PHP process, and `vendor/` was 17 MB
without development packages. Plan for more memory with several workers and a real
set of packages.

The base image matters more for size than your code does. The Alpine version of
`frankenphp:1-php8.6` is a 73 MB download and unpacks to 229 MB. The Debian version
is 211 MB and unpacks to 643 MB. Use Debian only if a PHP extension needs it.

## Verify it

Start the image with a read-only file system and one writable folder:

```bash
docker run --rm --read-only --tmpfs /tmp --tmpfs /data --tmpfs /config \
  -p 8080:8080 my-symfony-app
```

`--tmpfs /tmp` hides the folder the image created there. Symfony makes
`/tmp/share` again when it first writes. Request a page, then call a route that
caches a value twice. The page must return 200 at once, and the value must be the
same both times.

## On Gregale

Gregale (we run it) builds a Dockerfile in a small virtual machine and runs the
result as a normal user, so the ownership rules above apply. Its file system
isn't permanent and `/tmp` is held in memory, so keep sessions in a database or
Redis and uploads in object storage. The unpacked image counts toward your plan's
limit, 512 MB on Hobby at $10 a month, so the Alpine base fits there and the Debian
one doesn't. An idle app wakes from a snapshot of its memory, so the warm
cache matters mostly for deploys. Messenger workers that run all day fit an
always-on host better.

Related: [Laravel Octane vs PHP-FPM](/articles/laravel-octane-vs-php-fpm), [retry
failed Messenger messages](/articles/symfony-messenger-retry-failed-messages) and
[test that an image boots before you
deploy](/articles/test-docker-image-boots-before-deploy).

Sources: our test; Symfony on
[deployment](https://symfony.com/doc/current/deployment.html), [folder
settings](https://symfony.com/doc/current/configuration/override_dir_structure.html)
and [performance](https://symfony.com/doc/current/performance.html);
[FrankenPHP](https://frankenphp.dev/docs/docker/). Checked 22 December 2026.
