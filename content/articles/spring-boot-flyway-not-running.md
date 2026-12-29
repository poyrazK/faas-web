**On Spring Boot 4, Flyway migrations don't run unless you add
`spring-boot-starter-flyway`.** Boot 4 moved each auto-configuration into
its own module, and `flyway-core` alone no longer brings Flyway's. The app
starts, logs nothing about Flyway and leaves the database empty. Boot 3 ran
the same dependencies without complaint, which is why upgrades hit this.

```xml
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-flyway</artifactId>
</dependency>
<dependency>
  <groupId>org.flywaydb</groupId>
  <artifactId>flyway-database-postgresql</artifactId>
</dependency>
```

```kotlin
// Gradle
implementation("org.springframework.boot:spring-boot-starter-flyway")
runtimeOnly("org.flywaydb:flyway-database-postgresql")
```

When Flyway runs, its log says so. No Flyway lines at startup means it
didn't run:

```text
Database: jdbc:postgresql://127.0.0.1:55441/flyway (PostgreSQL 16.15)
Creating Schema History table "public"."flyway_schema_history" ...
Migrating schema "public" to version "1 - create customers"
Migrating schema "public" to version "2 - add customer name"
Successfully applied 2 migrations to schema "public", now at version v2 (execution time 00:00.015s)
```

## What we saw

Spring Boot 4.2.1 (Flyway 12.11.0) and 3.5.16 (Flyway 11.7.2) on Java 25
and PostgreSQL 16.15, run with `java -jar`, 20 December 2026. Two
migrations in `src/main/resources/db/migration`.

| Setup                                                                                  | Startup                                                                             | Tables |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------ |
| Boot 4, `flyway-core` + `flyway-database-postgresql`                                   | Starts, no Flyway output                                                            | 0      |
| Boot 3, the same dependencies                                                          | `Successfully applied 2 migrations`                                                 | 2      |
| Boot 4, `spring-boot-starter-flyway` + database module                                 | Migrates; next start: `Schema "public" is up to date. No migration necessary.`      | 2      |
| Boot 4, starter, profile with `spring.flyway.enabled=false`                            | Starts, no Flyway output                                                            | 0      |
| Boot 4, starter without `flyway-database-postgresql`                                   | Fails: `FlywayException: Unsupported Database: PostgreSQL 16.15`                    | 0      |
| `locations=filesystem:src/main/resources/db/migration`, started from another directory | Starts after `Skipping filesystem location … (not found)` and `No migrations found` | 0      |
| The same with `spring.flyway.fail-on-missing-locations=true`                           | Fails: `Failed to find filesystem location`                                         | 0      |
| Login without `CREATE` on schema `public`                                              | Fails: `permission denied for schema public`                                        | 0      |
| Two instances started at once on an empty database                                     | One migrates, the other reports up to date                                          | 2      |

Three of these are silent: the app starts and serves requests against a
database without its tables, and the first error comes later, from a query
against a table that isn't there.

## Why Flyway didn't run

### 1. Spring Boot 4 without the starter

Boot 4's migration guide says that where you depended on `flyway-core`,
you now need to replace that with `spring-boot-starter-flyway`. Keep the
database module (`flyway-database-postgresql`, `flyway-mysql`, …) as well;
since Flyway 10, each database's support is a separate artifact.

To confirm, start with `--debug`: if the conditions evaluation report
doesn't mention Flyway at all, its auto-configuration isn't on the
classpath.

### 2. A profile turned it off

`spring.flyway.enabled=false` in `application-prod.properties`, an
environment variable `SPRING_FLYWAY_ENABLED=false`, or a test setting that
leaked into the image. Check the effective value with the actuator's
`/actuator/env/spring.flyway.enabled` or by logging it at startup.

### 3. A filesystem location that only exists on your laptop

`filesystem:src/main/resources/db/migration` works from the project
directory and finds nothing in a container, where the working directory is
`/app`. Flyway logs an error and the app starts anyway. Use the default
`classpath:db/migration`, which is inside the jar, and set
`spring.flyway.fail-on-missing-locations=true` so a wrong path stops the
start.

### 4. The login can't create tables

Flyway needs `CREATE` on the schema for its history table and your tables.
An app login with only row privileges fails with
`permission denied for schema public`, which is the right outcome: run
migrations with a separate login.

### 5. It ran against a different database

The `Database:` line shows the JDBC URL Flyway used. If it differs from
the app's, check `spring.flyway.url`, which overrides the datasource for
Flyway only.

## Versions

Checked 20 December 2026, against the Spring Boot 4 migration guide and
dependency versions:

| Spring Boot | Managed Flyway | Flyway auto-configuration comes from         |
| ----------- | -------------- | -------------------------------------------- |
| 3.5.16      | 11.7.2         | `spring-boot-autoconfigure` (always present) |
| 4.2.1       | 12.11.0        | `spring-boot-starter-flyway`                 |

The latest Flyway release was 13.15.0; overriding Boot's managed version
is possible with the `flyway.version` property but untested by Boot.

## On Gregale

Gregale's Spring Boot guide turns Flyway off at startup
(`spring.flyway.enabled=false`) and runs it as a release command, because
the serving app's database login can read and write rows but can't change
the schema. Attach a migration login and have the jar migrate and exit:

```sh
gregale postgres attach my-api-postgres my-api --access migration --env MIGRATION_DATABASE_URL
```

```yaml
# gregale.yaml
release:
  command: java -jar /app/notes-api.jar migrate
```

The release command runs before the new version takes traffic; if it
fails, the previous version keeps serving. Flyway's lock works over the
migration login's direct connection. The `migrate` entry point calls
`Flyway.configure()…migrate()` directly, so it needs `flyway-core` and the
database module, not the starter.

Related: [where to host Spring Boot](/articles/where-to-host-spring-boot),
[Spring Boot memory in Docker](/articles/where-to-host-spring-boot#how-much-memory-does-spring-boot-need),
[Prisma migrate deploy vs db push](/articles/prisma-migrate-deploy-vs-db-push)
and [NestJS TypeORM migrations in production](/articles/nestjs-typeorm-migrations-production).

Sources: the [Spring Boot 4.0 migration guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide),
[Spring Boot database initialization docs](https://docs.spring.io/spring-boot/how-to/data-initialization.html)
and [Flyway docs](https://documentation.red-gate.com/flyway), checked 20
December 2026. Behaviour reproduced locally with Spring Boot 4.2.1 and
3.5.16.
