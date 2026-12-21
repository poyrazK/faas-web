**"No space left on device" (`ENOSPC`) means a write failed because the
filesystem had no free space left, or no free inodes, the entries the
filesystem uses to track each file.** Find which filesystem is full with `df`,
find what filled it with `du`, then delete, rotate or move it. If `df` shows
free space, check inodes, deleted files still held open, and file watchers:
`ENOSPC` has a second meaning there.

## Find what's full

```sh
df -h                                   # space per filesystem
df -i                                   # inodes per filesystem
sudo du -xh / --max-depth=1 2>/dev/null | sort -h | tail -15
```

Run `du` again inside the largest directory until you find the culprit. `-x`
keeps it on one filesystem.

## Common causes

### 1. Logs

Application logs, the systemd journal and Docker's container logs grow without
limit unless something rotates them:

```sh
sudo journalctl --vacuum-size=500M      # shrink the journal
```

For Docker, set `max-size` and `max-file` on the `json-file` log driver. For
your own log files, use `logrotate`, or log to stdout and let the platform
collect it.

### 2. Docker images, build cache and volumes

```sh
docker system df                        # what Docker uses
docker builder prune                    # build cache
docker system prune                     # stopped containers, unused networks, dangling images, build cache
```

`docker system prune --volumes` also deletes unused volumes, which may hold
data you need: check `docker volume ls` first.

### 3. Out of inodes, not space

`df -i` at 100% while `df -h` shows space left: millions of small files, such
as cache directories, session files or many copies of `node_modules`. Delete
the files; the inode count of most filesystems is fixed when they're created.

### 4. Deleted files still open

Deleting a file a process still has open doesn't free its space until the
process closes it. A log file deleted under a running server is the classic
case:

```sh
sudo lsof +L1                           # open files with no remaining links
```

Restart the process holding it, or truncate the file instead of deleting it
(`: > app.log`).

### 5. File watchers (`ENOSPC: System limit for number of file watchers reached`)

Same code, different limit: Linux ran out of inotify watches, which
development servers, bundlers in watch mode and editors use to watch files.
Raise the limit:

```sh
echo fs.inotify.max_user_watches=524288 | sudo tee /etc/sysctl.d/90-inotify.conf
sudo sysctl --system
```

## Running the app on Gregale

An instance's disk on Gregale is ephemeral and sized by plan: the app's files
and anything it writes share an allowance equal to the plan's app layer size,
256 MB on Free, 512 MB on Hobby, 1 GB on Pro and 2 GB on Scale. The allowance
includes the app itself and filesystem overhead, so it isn't all free scratch
space. Anything written is lost when the instance stops, so keep durable data
in [object storage](/docs/object-storage) or a database, not on the instance.

`/tmp` and `/dev/shm` are different: they're RAM-backed, up to half the
instance's RAM, so filling them hits the memory limit (see
[exit code 137](/articles/exit-code-137-oomkilled)), not a disk-full error.
Write large scratch files to the working directory instead.

An image too large for the allowance fails before it deploys, with
`app_layer_too_large`. Log to stdout and stderr, which
[`gregale logs`](/docs/logs) reads, rather than to files on the instance's
disk. See [running containers on Gregale](/docs/container-compatibility) for
the full filesystem layout, and [plans](/docs/plans) for each plan's limits.

Related: [JavaScript heap out of memory](/articles/javascript-heap-out-of-memory)
for the memory side of the same kind of failure.

Sources: the [errno](https://man7.org/linux/man-pages/man3/errno.3.html),
[df](https://man7.org/linux/man-pages/man1/df.1.html),
[du](https://man7.org/linux/man-pages/man1/du.1.html),
[lsof](https://man7.org/linux/man-pages/man8/lsof.8.html),
[journalctl](https://man7.org/linux/man-pages/man1/journalctl.1.html) and
[inotify](https://man7.org/linux/man-pages/man7/inotify.7.html) manual pages,
and Docker's [pruning guide](https://docs.docker.com/engine/manage-resources/pruning/)
and [json-file log driver](https://docs.docker.com/engine/logging/drivers/json-file/),
checked on 8 December 2026.
