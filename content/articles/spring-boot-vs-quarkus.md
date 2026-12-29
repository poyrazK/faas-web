**Keep Spring Boot if your team knows it and the app stays running. Choose
Quarkus when memory is tight or the app starts often. In our test, the same small
API started in 2.8 seconds on Spring Boot and 1.4 on Quarkus, and used 224 MB
against 160. Java's AOT cache cut Spring Boot's start to 1.3 seconds without a
code change, so try that before you rewrite anything.**

| Same API on Java 25      | Start to first reply | First database call | Memory after start |
| ------------------------ | -------------------- | ------------------- | ------------------ |
| Spring Boot 4.2.1        | 2.8 s                | 115 ms              | 224 MB             |
| Spring Boot, AOT cache   | 1.3 s                | 65 ms               | 258 MB             |
| Quarkus 4.0.2 on the JVM | 1.4 s                | 158 ms              | 160 MB             |
| Quarkus, AOT cache       | 0.9 s                | 62 ms               | 162 MB             |
| Quarkus native           | 0.1 s                | 21 ms               | 36 MB              |

## What we tested

On 22 December 2026 we wrote the same two routes in both frameworks: a fixed JSON
reply, and one row from Postgres by ID. Both used five database connections and
the same Java flags, `-Xmx128m -XX:+UseSerialGC`. We started each version five
times in turn and took the median.

It ran on an M3 Pro laptop that was busy with other work, so the seconds are
higher than on a quiet server. Compare the rows with each other. Memory is the
whole process as macOS reports it, not only the Java heap. Real apps with more
libraries start more slowly in both frameworks.

## Why the gap exists, and where it closes

### Quarkus does the wiring during the build

Spring Boot scans your classes and connects them when the app starts. Quarkus does
most of that when you build. So Quarkus has less to do at start and keeps fewer
classes in memory.

### The AOT cache gives Spring most of it back

Since Java 24 the JVM can save loaded classes to a file and read them back. You
run the app once to create the file:

```bash
java -Djarmode=tools -jar app.jar extract --destination app
java -XX:AOTCacheOutput=app.aot -jar app/app.jar   # call it, then stop it
java -XX:AOTCache=app.aot -jar app/app.jar
```

In our test this halved Spring Boot's start. The file was 69 MB and has to be in
your image. Create it with the same Java version and the same jar that you deploy.
Memory didn't fall, so this fixes slow starts, not a memory limit.

### Once they run, they are close

At 50 requests a second the database route had a median of 2.6 ms on Spring Boot,
2.0 on Quarkus and 0.9 on Quarkus native. At 500 a second all three were under 1.5
ms. Your queries will matter far more than these differences.

## What it means for the bill

Start time hardly changes the price. Even 40 cold starts a day at 2.8 seconds are
under two minutes of compute. What start time costs you is the wait: someone sits
in front of an empty page.

Memory does change the price, because hosts sell it in steps. At Fly.io, for
example, a 256 MB machine is $2.19 a month and a 512 MB one $3.69. Spring Boot at
224 MB leaves no safe room in 256 MB once traffic arrives. Quarkus on the JVM just
fits. For one service that is $1.50 a month and not worth a rewrite. For 40
services it is $60 a month, and the smaller machines start to make sense.

| Traffic                  | What matters              | What we would do                 |
| ------------------------ | ------------------------- | -------------------------------- |
| Steady all day           | Memory and team knowledge | Spring Boot, left running        |
| Bursts, idle for hours   | Start time                | AOT cache, or restore a snapshot |
| Many small services      | Memory per service        | Quarkus on the JVM               |
| Short tasks and commands | Start time and memory     | Quarkus native                   |

## Which to pick

**Spring Boot wins** when you use its wider set of libraries, when you hire from a
larger group of people who know it, or when the app never stops. Most Java teams
are in this group.

**Quarkus wins** for new, small services with a fixed memory budget, or when you
want a native executable with little extra work. Spring Boot can build native
images too. We didn't test that here.

Don't move an existing app only for its start time. Use the AOT cache first, then
measure again.

## Verify it

Run both on the size you plan to buy, not on your laptop. Limit the container to
256 MB, start it, and send your busiest route 50 requests a second for ten
minutes. Watch total memory, not the heap. If the container is killed, move up one
size and repeat.

## On Gregale

Gregale (we run it) runs both from a Dockerfile. It restores idle apps from a
snapshot of their memory, so visitors rarely wait for Java to start: in an
earlier test a small Spring Boot app took 4.3 seconds to boot and 87 to 99 ms to
restore. Memory still counts. The Free plan has 256 MB, which our minimal Spring
Boot sample just fits, and Hobby at $10 a month has 512 MB. For a service that is
busy all day, an always-on machine usually costs less.

Related: [where to host Spring Boot](/articles/where-to-host-spring-boot), [Spring
Boot memory in Docker](/articles/where-to-host-spring-boot#how-much-memory-does-spring-boot-need) and [Quarkus as a JVM
or native image](/articles/quarkus-dockerfile-jvm-vs-native).

Sources: our test; Spring Boot on [the AOT
cache](https://docs.spring.io/spring-boot/reference/packaging/aot-cache.html) and
[Dockerfiles](https://docs.spring.io/spring-boot/reference/packaging/container-images/dockerfiles.html);
Quarkus on [measuring performance](https://quarkus.io/guides/performance-measure)
and [AOT](https://quarkus.io/guides/aot); [Fly.io
prices](https://fly.io/docs/about/pricing/). Checked 22 December 2026.
