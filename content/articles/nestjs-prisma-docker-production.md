**Generate Prisma's client into your source folder, so that the compiler puts it
in `dist`. The older generator writes to `node_modules`, and a fresh production
install throws that away: our app then failed on start, although the build and the
migration had both worked. In the same test, one install flag cut production
packages from 371 MB to 97.**

| How the production image gets its packages        | Result in our test        |
| ------------------------------------------------- | ------------------------- |
| New generator, output in `src/generated`          | Works, 371 MB of packages |
| Same, with `--omit=dev --omit=optional`           | Works, 97 MB of packages  |
| Old generator, fresh `npm ci --omit=dev`          | **Fails on start**        |
| Old generator, `node_modules/.prisma` copied over | Works                     |
| No `prisma generate` before the build             | **Build fails, TS2307**   |

## What we tested

On 22 December 2026 we built a NestJS 12.7 service with Prisma 7.10.1 and its
Postgres adapter. It has one route that reads a row. For each case we made an
empty folder, installed only production packages, copied `dist` in, started it
and called the route.

We did this on a laptop, not in Docker, so the Dockerfile below follows the same
steps but wasn't built.

## The setup that works

```prisma
// prisma/schema.prisma
generator client {
  provider     = "prisma-client"
  output       = "../src/generated/prisma"
  moduleFormat = "esm"
}

datasource db {
  provider = "postgresql"
}
```

Set `moduleFormat` to match your project: `esm`, as in our test, or `cjs`. Prisma 7 reads the
database address for commands from `prisma.config.ts`, and your app passes its own
through the adapter:

```ts
import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    super({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, max: 5 }),
    });
  }
  async onModuleDestroy() {
    await this.$disconnect();
  }
}
```

Add `src/generated` to `.gitignore` and generate it in every build.

```dockerfile
FROM node:26-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate && npm run build

FROM node:26-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev --omit=optional
COPY --from=build /app/dist ./dist
USER node
CMD ["node", "dist/main.js"]
```

## Why it breaks

### The old client lives in the wrong place

`prisma-client-js` writes your client to `node_modules/.prisma`. The second stage
installs its own `node_modules`, where that folder doesn't exist. The error
doesn't mention generation at all:

```text
SyntaxError: Named export 'PrismaClient' not found. The requested module
'@prisma/client' is a CommonJS module
```

The text can differ in a CommonJS project, but the cause is the same. If you can't
change the generator yet, copy the folder after the install:

```dockerfile
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
```

### A working migration proves nothing

Migrations use the Prisma command line and the SQL files. Your app uses the
generated client. The first can succeed while the second is missing. That is why
a release can look fine until the first request.

### Production packages aren't small by default

`npm ci --omit=dev` still installed 371 MB. The Prisma command line and TypeScript
are optional peers of the client, so npm kept them. Adding `--omit=optional`
removed them and left 97 MB, of which 72 MB is the client's query compilers for
five databases.

Check your other packages before you use that flag. Some, `sharp` for example,
ship their compiled part as an optional package and stop working without it.

### Pin the version

On the day of our test, npm's `latest` tag for `prisma` was 8.0.0-rc.45, a release
candidate, while `@prisma/client` was at 7.10.1. A plain `npm install prisma` gave
two versions that don't belong together. Install both with the same exact number:

```bash
npm install --save-exact @prisma/client@7.10.1 @prisma/adapter-pg@7.10.1
npm install --save-dev --save-exact prisma@7.10.1
```

## Where migrations run

The small image has no Prisma command line, so it can't run `prisma migrate
deploy`. That is fine. Run migrations once per release, from the build stage or
from CI, before new code gets traffic. Don't run them when each container starts:
several copies would all try at the same time.

## Verify it

Start the finished image against a test database and call a route that reads a
row:

```bash
docker build -t api .
docker run --rm -p 3000:3000 -e DATABASE_URL="$TEST_DATABASE_URL" api
curl -i http://localhost:3000/items/1
```

A health check that doesn't touch the database isn't enough. The process can
answer it and still fail on the first query. Do this in CI for every build.

## On Gregale

Gregale (we run it) builds the Dockerfile and runs migrations as a separate
release step, before the new version gets traffic. The whole unpacked image counts
toward a limit, 512 MB on Hobby and 1 GB on Pro. `node:26-slim` alone is 259 MB, so
the image fits Hobby with 97 MB of packages and needs Pro with 371. If you build on
Gregale's own Node base, the base isn't counted. Each instance opens its own database
pool. Keep that pool small, about five connections. If you run queue consumers in
the same NestJS app, use an always-on host: they stop when the app pauses.

Related: [deploy NestJS with Postgres](/articles/deploy-nestjs-postgres), [run
Prisma migrations before traffic](/articles/prisma-migrate-deploy-before-traffic)
and [Prisma Accelerate pricing](/articles/prisma-accelerate-pricing-retirement).

Sources: our test; Prisma on
[generators](https://www.prisma.io/docs/orm/v7/prisma-schema/overview/generators),
[Docker](https://www.prisma.io/docs/guides/deployment/docker) and
[NestJS](https://www.prisma.io/docs/guides/frameworks/nestjs); [npm
ci](https://docs.npmjs.com/cli/commands/npm-ci). Checked 22 December 2026.
