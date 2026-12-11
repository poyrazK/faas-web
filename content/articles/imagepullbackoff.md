**`ImagePullBackOff` means Kubernetes couldn't pull a container image and
is waiting before it tries again.** The first failure shows as
`ErrImagePull`; after that the kubelet backs off, doubling the wait up to
five minutes. The reason is in the pod's events: a wrong name or tag, a
private registry without credentials, a registry rate limit, or an image
with no variant for the node's architecture.

## Find the reason

```sh
kubectl describe pod POD          # read Events at the bottom
kubectl get events --field-selector involvedObject.name=POD
```

| The event says                                     | Cause                                                    | Fix                                                                                                   |
| -------------------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `not found`, `manifest unknown`                    | The image name or tag doesn't exist                      | Correct the image reference; check the tag was pushed                                                 |
| `pull access denied`, `unauthorized`, `401`, `403` | A private registry and no credentials, or expired ones   | Create an image pull secret and reference it (below)                                                  |
| `toomanyrequests`                                  | Docker Hub's pull rate limit                             | Authenticate the pulls, or mirror the image to your own registry                                      |
| `no match for platform in manifest`                | The image has no variant for the node's CPU architecture | Build for that platform, such as `linux/amd64` (see [exec format error](/articles/exec-format-error)) |
| `dial tcp ... i/o timeout`, `no such host`         | The node can't reach the registry                        | Check DNS, egress rules and proxies from the node                                                     |

## Add credentials for a private registry

```sh
kubectl create secret docker-registry regcred \
  --docker-server=ghcr.io --docker-username=USER --docker-password="$TOKEN"
```

```yaml
spec:
  imagePullSecrets:
    - name: regcred
  containers:
    - name: api
      image: ghcr.io/acme/api:1.2
```

Use a token that can only read packages. Short-lived registry passwords,
such as ECR's, expire after 12 hours and need refreshing.

## Prevent it

- Deploy images by digest (`@sha256:...`) so a moved or deleted tag can't
  break a restart.
- Keep `imagePullPolicy: IfNotPresent` for versioned tags, so restarts
  don't depend on the registry.
- Check a new image's platforms before you roll it out:
  `docker buildx imagetools inspect IMAGE`.

## Deploying images on Gregale

Gregale isn't Kubernetes, but the same failures show up at deploy time
instead of in a back-off loop. A pull that fails stops the deploy, and the
version already serving keeps serving:

| Gregale error                       | Meaning                                                                    |
| ----------------------------------- | -------------------------------------------------------------------------- |
| `422 image_not_found`               | The image could not be pulled                                              |
| `422 registry_image_unavailable`    | The registry wouldn't serve it                                             |
| `400 registry_credential_not_found` | A private image without saved credentials                                  |
| `422 image_manifest_invalid`        | The image's manifest can't be used; Gregale runs `linux/amd64` images only |

Gregale pulls the image once, when it deploys, and turns it into the app's
filesystem, so wakes don't depend on the registry. For a private image,
save a read-only token for that registry:

```sh
printf '%s\n' "$REGISTRY_TOKEN" | gregale registry set --app my-api \
  --registry ghcr.io --user USER --password-stdin
gregale doctor --image ghcr.io/acme/api:1.2
```

See [deploy a private Docker image from GHCR, ECR or Docker Hub](/articles/deploy-private-docker-image-ghcr-ecr-docker-hub)
and [registry credentials](/docs/registry-credentials).

Sources: Kubernetes' [images](https://kubernetes.io/docs/concepts/containers/images/)
and [pulling from a private registry](https://kubernetes.io/docs/tasks/configure-pod-container/pull-image-private-registry/),
checked on 9 December 2026.
