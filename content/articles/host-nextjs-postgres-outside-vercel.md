**Gregale runs your Next.js app as a normal Node.js server and creates the Postgres database
with the first deploy.** There is no Dockerfile, no adapter and no second provider. Server
Components, Route Handlers and Server Actions work because it is the same server you run with
`next start`.

We deployed our [Next.js 16 and Postgres
starter](https://github.com/gregale-dev/nextjs-postgres-starter) on December 26, 2026, without
its Dockerfile, and then tried to break it:

| Step                                                         | Result                                                     |
| ------------------------------------------------------------ | ---------------------------------------------------------- |
| First deploy, with a new Postgres 17 database and its tables | Online after 1 min 47 s                                    |
| Saved a note through a Route Handler                         | A Server Component showed it on the next load              |
| Shipped a new version                                        | 1 min 15 s. 1% of visitors got it first                    |
| Shipped a version that needs a setting we "forgot"           | It didn't start. All visitors stayed on the version before |
| Opened the page after the app was asleep, four times         | 0.9 s. With the app awake it took 0.6 s                    |

We measured the last row from another continent, so most of the 0.6 seconds is distance. Sleep
adds about 0.3 seconds.

## 1. Two files

Keep the scripts from `create-next-app`: `next build` and `next start`. Add a page that says
the server is up, without asking the database:

```js
// app/healthz/route.js
export function GET() {
  return Response.json({ ok: true });
}
```

And tell Gregale what the app needs:

```yaml
# gregale.yaml
access: public
hosting:
  health: /healthz
release:
  command: node scripts/migrate.mjs
databases:
  - database: shop-db
    env: DATABASE_URL
    access: read_write
    create:
      postgres_major: 17
  - database: shop-db
    env: MIGRATION_DATABASE_URL
    access: migration
```

The database is there twice on purpose. The website gets a login that can read and write
rows, but can't change tables. Only the migration step gets the one that can. If somebody
finds a hole in your page, they can't drop your tables through it.

## 2. Deploy

```bash
gregale deploy --dry-run            # shows the plan, changes nothing
gregale deploy --name my-shop
```

The migration runs before the new version gets its first visitor. If it fails, the old version
stays online.

Managed Postgres starts with the Hobby plan. On Free you can run the app and use a database
from somewhere else.

## 3. Read from the database in a page

This is ordinary Next.js. A page that shows fresh data needs one line, or Next.js builds it
once and keeps it:

```jsx
import { getNotesStore } from '../lib/store.mjs';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const notes = await getNotesStore().list();
  return (
    <main>
      <h1>Team notes</h1>
      <NotesClient initialNotes={notes} />
    </main>
  );
}
```

Create the connection pool once, outside the page function. The server keeps running between
visits, so all of them share it.

## 4. Fail early when a setting is missing

This was our broken version. It checks at the start that everything is there:

```js
// instrumentation.js
export function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && !process.env.MAIL_API_KEY) {
    throw new Error('MAIL_API_KEY is not set');
  }
}
```

Without this file the version would have gone online, and the first customer who asked for a
receipt would have found the mistake. With it, the deploy stopped, the log said
`MAIL_API_KEY is not set`, and visitors noticed nothing. Set the value and deploy again:

```bash
gregale env set --app my-shop MAIL_API_KEY=...
```

## Things to know

- **Size.** Our image was 383 MB with all packages. Gregale can ship the small standalone
  build instead, and does so by itself when the app is over the limit of your plan (256 MB on
  Free, 512 MB on Hobby).
- **Sleep.** The app stops when nobody visits and wakes for the next visitor. If 0.3 seconds
  matter on your home page, keep one copy awake.
- **Update steps.** The step from 1% to everybody is in beta. With few visitors, use
  `gregale deploy --rollout immediate`.
- **Pull requests.** Each one can get its own running copy, and on paid plans its own copy of
  the database. [How previews work](/articles/preview-environments).

## Gregale or another host

| Host        | How your Next.js app runs                   | Postgres                                      | How a new version reaches visitors                        |
| ----------- | ------------------------------------------- | --------------------------------------------- | --------------------------------------------------------- |
| **Gregale** | A Node.js server in its own virtual machine | Built in, created by the deploy               | 1% first, then more, on every plan (beta)                 |
| **Vercel**  | Functions and a worldwide network for pages | From a partner in its marketplace             | All at once. In steps on Pro (one project) and Enterprise |
| **Railway** | A Node.js server in a container             | A second service in the same project          | The new version takes over when it is healthy             |
| **Render**  | A Node.js web service                       | A managed database you create next to the app | The new version takes over when it is up, without a break |

Stay on Vercel if most of your site is static pages that should load fast on every continent,
or if you depend on its image and edge features. That is what it is best at. Look at Gregale
when the app is mostly a backend with pages: a database, scheduled tasks, files, webhooks and
more than one service, and you want them in one place with one bill.

Checked against each vendor's public documentation on December 26, 2026:
[Vercel storage](https://vercel.com/docs/storage),
[Vercel rolling releases](https://vercel.com/docs/rolling-releases),
[Railway](https://docs.railway.com/guides/nextjs),
[Render](https://render.com/docs/deploy-nextjs-app).

## Next steps

- [Deploy the starter in your browser](/deploy?repo=https://github.com/gregale-dev/nextjs-postgres-starter)
- [Deploy a Next.js app](/docs/deploy-nextjs), with all settings
- [Move an app from Vercel](/vs/vercel), compared feature by feature
- [Go back after a bad migration](/articles/rollback-code-and-database)
- [What each plan includes](/pricing)
