**Choose Argo CD if people outside the platform team need a screen to see,
approve and sync releases. Choose Flux if everything should happen in Git and one
team runs the cluster. Promotion works the same way in both: a pull request that
changes one image digest. The biggest day-to-day difference is the rollback. In
Argo CD you can't use its rollback while automatic sync is on.**

| Question                              | Argo CD 3.6                         | Flux 2.10                              |
| ------------------------------------- | ----------------------------------- | -------------------------------------- |
| How often it checks Git               | About every 3 minutes, plus webhook | An interval you set, plus webhook      |
| Undoes manual changes in the cluster  | Only with `selfHeal` on             | Yes, at each interval                  |
| Deletes what you removed from Git     | Only with `prune` on                | You must choose yes or no              |
| Web interface                         | Included                            | Separate projects                      |
| Who may sync or roll back             | Its own roles, per app              | Kubernetes roles and Git permissions   |
| Block releases at certain times       | Sync windows                        | Suspend by hand or script              |
| Update the image tag in Git by itself | Image Updater, a separate part      | Image automation, separate controllers |

## What we compared

On 22 December 2026 we read the documentation of Argo CD 3.6.7 and Flux 2.10.2.
We also built a small repository with a staging and a production folder and
rendered both with `kubectl kustomize`, before and after a promotion. We didn't
install either tool in a cluster, so we can't tell you how long a sync takes. The
last section shows how to measure it.

## The promotion is the same in both

Build the image once. Then move its digest, not a tag, from one folder to the
next:

```yaml
# apps/shop/production/kustomization.yaml
resources:
  - ../base
images:
  - name: ghcr.io/acme/shop
    digest: sha256:4f1c…
```

A tag can be moved to another image later. A digest can't. In our example the pull
request changed one line, and afterwards both folders rendered the same image.

That pull request is your review step. It shows who approved the release and when,
in either tool. So don't choose between them by the promotion itself. Look at what
happens around it.

## Where they differ

### Rolling back

In both tools the clean way back is to revert the commit. The tool then applies
the earlier digest like any other change.

Argo CD also has a rollback button and command that returns to an earlier sync
without touching Git. Its docs say that it doesn't work while automated sync is
on. During an incident you would first have to turn that off. Decide in advance
which way you will use, and write it down.

Flux has no such command. You revert in Git, or run `flux suspend` and change the
cluster by hand until the revert is merged.

### Manual changes in the cluster

Someone scales a deployment with `kubectl` at night. Flux sets it back at its next
interval. Argo CD shows the app as out of sync and leaves it, unless `selfHeal` is
on. Then it corrects it after about five seconds.

Both choices make sense. Flux enforces Git. Argo CD, as it comes, reports first and
lets you decide.

### Deleting

If you remove a file from Git, Argo CD keeps the object in the cluster until you
turn on `prune`. In Flux, `prune` is a required field, so you can't forget to
decide.

### Seeing what's going on

Argo CD's web interface shows each app, its state and its objects, and lets people
with the right role sync them. For developers who don't use `kubectl` this is often
the whole reason to choose it. Flux works from the command line and through
Kubernetes objects. Web interfaces exist, for example from the Flux Operator or
Capacitor, and you install them yourself.

### Who decides

Argo CD has users, groups and roles of its own. It can let one team sync staging
but not production. With Flux, whoever can merge to the production folder can
release. Protect that folder with required reviews.

## Settings to change on the first day

For Argo CD, if Git should be the only truth:

```yaml
syncPolicy:
  automated:
    prune: true
    selfHeal: true
```

For Flux, wait for the app to be healthy, so that a failed release is reported as
one:

```yaml
spec:
  interval: 10m
  prune: true
  wait: true
  timeout: 5m
```

Add a Git webhook in both. Without it, a merge waits for the next check.

## Which to pick

- **Argo CD:** many teams, people who need a screen, and roles per app.
- **Flux:** one platform team, many clusters set up in the same way, and
  everything as Kubernetes objects.
- **The one you have:** both are mature. Moving costs more than either difference
  saves.
- **Neither:** one app on one cluster. A CI job that runs `kubectl apply` is
  simpler. Add GitOps when manual changes or unclear releases start to cost you
  time.

## Verify it

In a test cluster, run these four and write down the times:

1. Merge a digest change and wait until the new pods are ready.
2. Revert it and wait until the old pods are ready.
3. Change the replicas by hand and see if and when they are set back.
4. Merge a digest that doesn't exist. The old pods must keep running, and someone
   must get an alert.

## On Gregale

Gregale (we run it) isn't Kubernetes, and neither tool works with it. If you have a
cluster and a team for it, keep them. If you run a few web apps and Kubernetes is
only there to deploy them, you may not need GitOps tools at all: on Gregale a
deploy comes from Git or one command, earlier versions stay available for a
rollback, and a new version can get a small share of the traffic first.

Related: [Docker Compose or Kubernetes on one
server](/articles/docker-compose-vs-kubernetes-single-host), [find drift between
environments](/articles/preview-deploy-diff-and-environment-drift) and [gRPC load
balancing](/articles/grpc-load-balancing).

Sources: Argo CD on [automated
sync](https://argo-cd.readthedocs.io/en/stable/user-guide/auto_sync/),
[rollback](https://argo-cd.readthedocs.io/en/stable/user-guide/commands/argocd_app_rollback/)
and [sync windows](https://argo-cd.readthedocs.io/en/stable/user-guide/sync_windows/);
Flux on [Kustomizations](https://fluxcd.io/flux/components/kustomize/kustomizations/),
[image updates](https://fluxcd.io/flux/guides/image-update/) and [web
interfaces](https://fluxcd.io/ecosystem/). Checked 22 December 2026.
