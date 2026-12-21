**Keep Wagtail pages in PostgreSQL, uploads in a private bucket and editor assets in the application image.** A page can survive a redeploy while its images disappear if you save uploads on the instance filesystem. This walkthrough checks both the database record and the original image bytes.

The [Harbor bulletin starter](https://github.com/gregale-dev/wagtail-starter/tree/1832c0b9da76ff79859edd5fd223823c101331c7) uses Wagtail 8.1.1, Django 5.2.20 and Python 3.13. It deploys a **private test site** in the US. You need a Gregale plan with space for one app, a new [managed PostgreSQL database](/docs/postgres-usage-limits) and [object storage](/docs/object-storage). Review your remaining allowance before creating resources.

## Run a local editorial check

Clone the project and activate an isolated Python environment. The local helper selects SQLite and a local uploads folder. The tests publish a bulletin and fetch it from a fresh request.

```sh
git clone https://github.com/gregale-dev/wagtail-starter.git
cd wagtail-starter
git checkout --detach 1832c0b9da76ff79859edd5fd223823c101331c7
python3.13 -m venv .venv
. .venv/bin/activate
python -m pip install --only-binary=:all: -r requirements.txt
./local.sh migrate --noinput
./local.sh collectstatic --noinput
./local.sh test harbor
./local.sh verify_media write
./local.sh verify_media read
```

For local editing, run `./local.sh createsuperuser` and then `./local.sh runserver 127.0.0.1:8000`. Sign in at `http://127.0.0.1:8000/admin/`. The hosted site starts with its own database. Local users and uploads stay on your machine.

## Reserve a private app and bind its storage

[Install the CLI](/docs/cli) and sign in. Choose an unused name. These commands reserve a new app, provision a development database and create a private bucket. Keep the app authentication requirement in place.

```sh
APP=bulletin-$(date +%s)
BUCKET=$APP-media
gregale deploy --name "$APP" --require-authn --create-only
gregale add postgres --app "$APP" --class development --scale-to-zero --with-migrations
gregale add bucket "$BUCKET" --app "$APP" --prefix MEDIA
```

The [migration binding](/docs/postgres-migrations) supplies `MIGRATION_DATABASE_URL` to the release task. The serving process uses the pooled `DATABASE_URL`. The Django settings disable server-side cursors and persistent connections for the pooler.

The [bucket binding](/docs/object-storage-app-access) supplies the endpoint, region, bucket name and credentials under the `MEDIA` prefix. The starter configures Django's S3 backend with path-style requests and SigV4. Its media URLs expire after five minutes.

## Prepare the first deployment

Generate the Django secret once and send it to the app through standard input. Leave `LOCAL_DEMO` unset on Gregale. The optional `CHECK_MEDIA` probe is designed for an empty test database and bucket.

```sh
{
  python -c 'import secrets; print("DJANGO_SECRET_KEY=" + secrets.token_urlsafe(50))'
  echo "DJANGO_ALLOWED_HOSTS=$APP.gregale.app"
  echo "CHECK_MEDIA=write"
} | gregale env set --app "$APP" --from-stdin

gregale deploy --name "$APP" --require-authn --source=worktree --rollout immediate --wait --timeout 10m
gregale bucket list "$APP"
```

The Docker build runs `collectstatic` and WhiteNoise serves those files. The release runs `python manage.py migrate --noinput` before the new version receives traffic. A small middleware handles the internal health check at `/healthz` before Django validates the host. Other paths still use the allowed hosts list.

## Verify that an upload survives a new release

Copy the ID of the bucket you just created. Inspect the saved object first, then select read mode. Make a small text change in `harbor/templates/wagtailcore/page.html` so the new release contains a different image. Keep the heading intact because the startup check looks for it.

```sh
gregale bucket objects list "$APP" BUCKET_ID
gregale env set --app "$APP" CHECK_MEDIA=read
gregale deploy --name "$APP" --require-authn --source=worktree --rollout immediate --wait --timeout 10m
gregale bucket objects list "$APP" BUCKET_ID
curl -sS -o /dev/null -w '%{http_code}\n' "https://$APP.gregale.app/admin/"
```

On our test app, the second release read the original 34-byte GIF through the Wagtail image record. In read mode the probe fails if the record is missing or the bytes have changed. It also checks the rendered homepage, the redirect to the Wagtail login and the admin stylesheet. The private app returned 401 to an unauthenticated request for the editor.

This check covers a disposable installation. We did not sign in as a staff member on the hosted site. Before using it with a team, provision individual accounts and decide how editors will authenticate to the app. Keep the editor private. Review the [Wagtail deployment guidance](https://docs.wagtail.org/en/stable/deployment/) for ongoing operation.

Remove the optional probe with `gregale env unset --app "$APP" CHECK_MEDIA` for future starts. If the exercise is finished, identify the temporary resources and remove the sample image, empty bucket, app bindings, app and test database. Deleting the app alone leaves separate storage resources.
