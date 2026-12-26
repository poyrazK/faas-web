**Leaving Docker Swarm without adopting Kubernetes starts with an inventory,
because a stack file that validates tells you nothing about what will run.
Our three-service stack leaned on Swarm for placement, rolling updates,
overlay networks, an external secret and a node-pinned volume, and Docker
Compose 5.3.1 accepted all of it: `docker compose config` exited 0 and kept
every key. Each of those needs its own answer on the new host.**

```bash
docker compose -f stack.yml config > rendered.yml   # validates, keeps Swarm keys
grep -n -E 'placement|update_config|rollback_config|restart_policy|overlay|external: true|volumes:' rendered.yml
```

## What we saw

We wrote the stack a small team typically runs on three Swarm nodes: `web`
(2 replicas behind the ingress mesh), `api` (3 replicas, secrets and a
config file) and `worker` (1 replica writing exports to a named volume), on
two overlay networks. On 20 December 2026, Compose rendered the 65-line
file to 101 lines without a warning.

| Swarm setting in the file                      | Services    | What it did on Swarm                                                         |
| ---------------------------------------------- | ----------- | ---------------------------------------------------------------------------- |
| `deploy.replicas`                              | all 3       | Kept 2, 3 and 1 tasks running across nodes                                   |
| `deploy.placement` constraints and preferences | all 3       | Kept `web` on worker nodes and `api` in zone a, pinned `worker` to `swarm-2` |
| `deploy.update_config`, `rollback_config`      | web, api    | Started new tasks before stopping old ones, rolled back on failure           |
| `deploy.restart_policy`                        | web         | Restarted failed tasks                                                       |
| `deploy.resources` limits and reservations     | api         | Capped memory at 512 MB and reserved 256 MB                                  |
| Overlay networks `front` and `back`            | all 3       | Let `web` reach `api` by name on any node                                    |
| `ports` in `mode: ingress`                     | web         | Answered on port 80 of every node                                            |
| External secret `db_url`                       | api, worker | Mounted at `/run/secrets/db_url`                                             |
| Config `api_config`                            | api         | Mounted a file at `/etc/api/config.yaml`                                     |
| Named volume `exports` with the `local` driver | worker      | Kept files on `swarm-2`'s disk                                               |

## Why the file hides the hard parts

### One service can't fail over

`worker` is pinned to `node.hostname == swarm-2` because its volume lives on
that node's disk. If `swarm-2` dies, Swarm has nowhere to reschedule it, so
the exports stop until the node returns. Moving the files to object storage
removes both the pin and that failure.

### Secrets don't travel with the stack

Swarm keeps secrets encrypted in the swarm and gives them only to the
services granted access. The stack file names `db_url` but holds no value.
Bring each value from where you created it, such as a password manager or
CI variables, and set it on the target before cutover.

### Rolling updates become the host's job

`order: start-first` and `failure_action: rollback` are what made Swarm
deploys safe. A single host running `docker compose up` replaces containers
in place. On a platform, check how it starts the new version before
stopping the old one and how it rolls back.

## Mapping each setting

| Setting                    | One host with Compose                  | Gregale (from its Compose key reference)                       |
| -------------------------- | -------------------------------------- | -------------------------------------------------------------- |
| Replicas                   | Runs them on the one host              | Applied as instances                                           |
| Placement                  | Nothing to place                       | Warning; Gregale places services                               |
| Update and rollback config | Your own script                        | Warning; releases and rollback are the platform's              |
| Memory limit               | Applied                                | Applied; reservations warn                                     |
| Overlay networks           | A bridge network on the host           | Warning; services call each other by name through `depends_on` |
| Named volume               | Same, still on one disk                | Warning: no persistent volumes; use object storage             |
| External secret            | Becomes a file or variable you provide | Set as a Gregale secret                                        |
| Health check               | Applied                                | Applied                                                        |

## A rehearsal that proves the move

1. Export the running state: `docker service inspect --pretty` for each
   service, and compare it with the stack file; services edited with
   `docker service update` drift from it.
2. Copy the `exports` volume to a bucket and point `worker` at it.
3. Deploy the target beside Swarm with its own URL, then run the same
   smoke test against both.
4. Lower the DNS TTL a day ahead, switch, and keep the Swarm running
   untouched until you have watched a full day of traffic.
5. Roll back by switching DNS back; don't delete the Swarm stack until the
   TTL has passed.

## On Gregale

Gregale (we run it) deploys a Compose file as one project: each service is
an app, HTTP services scale to zero when idle, and the plan lists every key it
applies, ignores or warns about before anything is created. Persistent
volumes aren't supported, so the volume step above isn't optional. Services
count toward the plan's app limit: Hobby is $10 a month for 5, Pro $30 for 25.

Related: [Gregale vs Kubernetes](/vs/kubernetes), [deploy a Docker Compose app to production](/articles/deploy-docker-compose-app-to-production),
[Railway vs Coolify when one server is no longer enough](/articles/railway-vs-coolify-outgrowing-one-server) and
[when a small ECS service should move off Fargate](/articles/move-off-aws-fargate-small-ecs-service).

Sources: Docker's [Compose deploy
specification](https://docs.docker.com/reference/compose-file/deploy/) and
[Swarm secrets](https://docs.docker.com/engine/swarm/secrets/)
documentation, and [Gregale's Compose key
reference](/docs/compose-keys), checked 20 December 2026; the stack file
and `docker compose config` run described above.
