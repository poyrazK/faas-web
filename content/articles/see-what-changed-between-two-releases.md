**Compare four things: the code, the packages, the settings and the database
changes.** The Git diff shows only the first. When something broke "without a
change", the reason is usually one of the other three. On Gregale (we make it)
one command lists all four for any two releases. It took about a second in our
test, and it found a package update that nobody had asked for.

```sh
gregale release list --app shop
gregale release diff v3 --app shop --against v2
```

## What a Git diff doesn't show

| What changed               | In the Git diff?                              |
| -------------------------- | --------------------------------------------- |
| Your code                  | Yes                                           |
| A package inside a package | Only in the lockfile, which few people read   |
| The base image             | No, if you use a tag such as `node:24`        |
| A setting or a secret      | No                                            |
| Size, port, health check   | Only if they live in a file in the repository |
| The database               | The migration, but not whether it ran         |

Two builds of the same commit can be different. One got `node:24` on Monday and
the other one on Friday, with another patch version in between.

## Read the comparison

This is a part of our result, for a release where we had added one package:

```text
b19-shop: v2 → v3
Summary: new code, 10 packages
Gateway policy: no policy changes
Package pkg:npm/nanoid 5.1.5 → 5.1.6
Package pkg:npm/%40gregale/sdk-node added (0.1.14)
Package pkg:npm/yaml added (2.9.1)
Runtime PostgreSQL bindings
  DATABASE_URL b19-db (read write) (unchanged)
```

We added one package and got five more with it. And `nanoid` moved by one patch
version, because it is used by another package. That is harmless here. On a bad
day it is the answer.

Settings are listed by name: added, removed or changed. The values are never
shown, so you can paste the text into a chat.

Always name both releases with `--against`. Without it, the command picks a
release to compare with, and in our test that was v1 and not v2.

## Find the reason faster

1. Write down when the problem started. Look at the errors, and not at when
   somebody noticed.
2. Find the release that was live at that moment: `gregale release list`.
3. Compare it with the one before.
4. Read the list from the shortest part to the longest: settings, database,
   packages, code.
5. If nothing fits, look outside. A provider may have changed something, or a
   certificate ran out.

If users are affected now, go back first and read later. The comparison is still
there in an hour.

`gregale release timeline v5 --app shop` tells the story of one release. For one
of ours it said that the platform had gone back to the release before, after
31.8% of the requests failed.

## Without a platform that does it

You can build most of it with tools you have:

```sh
git diff v1.4.0 v1.5.0 -- package-lock.json     # packages
docker scout sbom --format list shop:1.4.0 > old.txt   # what is in the image
docker scout sbom --format list shop:1.5.0 > new.txt
diff old.txt new.txt
```

For settings, save the names and a hash of each value at every release. Never
save the values in a log.

The habit that helps most costs nothing: release often. Between two releases of
one day there is little to compare.

## What we tested

We ran this on production on December 23, 2026, with five releases of a Node.js
app:

- The comparison of v2 and v3 took about a second.
- It listed the new code and ten packages.
- The comparison of v4 with v1 also listed 11 settings by name, three database
  connections, and a change in the command that runs before a release.
- Without `--against` it compared v3 with v1, because v2 was still being
  watched at that time.
- We deployed from a folder and not from GitHub, so there was no link to a list
  of commits.

We didn't test a changed base image, and we didn't compare two very old
releases. The history of settings keeps the last 100 changes.

## How the options compare

| Option                 | Code | Packages            | Settings                            | Good to know                          |
| ---------------------- | ---- | ------------------- | ----------------------------------- | ------------------------------------- |
| Gregale `release diff` | Yes  | Yes                 | Names, never values                 | For apps on Gregale                   |
| GitHub compare view    | Yes  | Lockfile only       | No                                  | Free, and the best place to read code |
| Heroku releases        | Link | No                  | Each change is a release of its own | You see who changed a value           |
| Your own script        | Yes  | With a package list | If you save it                      | Works everywhere; you keep it running |

Checked on December 23, 2026.

**GitHub is enough when** your settings rarely change and you read the lockfile
in each pull request.

## Check it yourself

1. Compare your last two releases, even if nothing is wrong.
2. Count the packages that changed. Did you expect them?
3. Change a setting and see if the change appears anywhere.
4. Look at your base image. Does it have an exact version?
5. Write the release number into your logs.

## Sources

Gregale facts come from the run above and
[the release comparison guide](/docs/releases-diff). Others, checked December 23,
2026:
[GitHub on comparing commits](https://docs.github.com/en/pull-requests/committing-changes-to-your-project/viewing-and-comparing-commits/comparing-commits),
[Heroku releases](https://devcenter.heroku.com/articles/releases).

## Related

- [Which routes got slower after my last deploy?](/articles/which-routes-got-slower-after-deploy)
- [Check an image before you go back to it](/articles/verify-container-image-before-rollback)
- [Find the logs for one failed request](/articles/find-logs-for-one-failed-request)
