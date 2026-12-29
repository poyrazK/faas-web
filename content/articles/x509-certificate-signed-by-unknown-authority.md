**`x509: certificate signed by unknown authority` means a Go program checked
a server's certificate and couldn't trace it to any root it trusts.** Docker,
kubectl, Helm and Terraform are written in Go, so they print the same
message. In a container, the usual cause is that the image has no CA
certificates; on a company network or with a private registry, it's a CA nobody
added. Find your case in the table below. For a Go binary in a `FROM scratch`
image, which has no roots at all, copy the bundle in from the build stage:

```dockerfile
FROM golang:1.26-alpine AS build
WORKDIR /src
COPY . .
RUN CGO_ENABLED=0 go build -o /app .

FROM scratch
COPY --from=build /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/
COPY --from=build /app /app
ENTRYPOINT ["/app"]
```

The `golang` images include `ca-certificates`, so the file exists in the build
stage. If the image already has certificates and the error continues, the
server's chain ends at a root nobody added: a company proxy, a private CA or
a self-signed certificate.

| Where you see it                                      | Most likely cause                                                          | Fix                                                                            |
| ----------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Your Go service, only in its container                | The image has no CA bundle                                                 | Copy `ca-certificates.crt` in, or embed fallback roots                         |
| Your Go service, against an internal host             | The host's certificate comes from a private CA                             | Add the CA to the image's bundle, or point `SSL_CERT_FILE` at a bundle with it |
| Everything on a company network                       | TLS inspection re-signs traffic with the company's root                    | Install that root in the system store or the image                             |
| `docker pull` or `docker login` to a private registry | The registry's certificate comes from a CA the Docker daemon doesn't trust | Put the CA in `/etc/docker/certs.d/<registry>:<port>/ca.crt`                   |
| `kubectl` after a cluster was recreated               | The kubeconfig still holds the old cluster's CA                            | [Fetch new credentials for the cluster](#4-kubectl-with-stale-credentials)     |
| Kubernetes `ErrImagePull` or `ImagePullBackOff`       | The node's containerd doesn't trust the registry's CA                      | [Add the CA on every node](#kubernetes-image-pulls)                            |
| "failed calling webhook"                              | The webhook's `caBundle` doesn't match its certificate                     | [Refresh the `caBundle`](#kubernetes-admission-webhooks)                       |
| GitLab Runner                                         | The runner or the job image doesn't trust your GitLab server's CA          | [Set `tls-ca-file`](#gitlab-runner)                                            |
| `terraform init` or `apply`                           | A provider or registry sits behind a private CA or an inspecting proxy     | [Add the root to the machine](#terraform-and-other-command-line-tools)         |
| Only in a Linux container, fine on your Mac           | The server leaves out its intermediate certificate                         | Fix the server's chain                                                         |

## See which certificate is missing

Ask the server what it sends, and who signed it:

```sh
openssl s_client -connect registry.example.com:443 -servername registry.example.com -showcerts </dev/null 2>/dev/null |
  grep -E '^ *[0-9]+ s:|^ *i:'
```

Each certificate has a subject (`s:`) and an issuer (`i:`). The issuer on the
last line is the one your machine has to trust:

- **It's your company, or a product such as Zscaler or Netskope:** a proxy
  re-signs the traffic. You need the company's root certificate.
- **It's an internal name:** the server uses a private CA. Ask its owner for the
  CA certificate, not the server's own certificate.
- **It's a public CA such as Let's Encrypt or DigiCert:** your side has no roots
  or old ones. Install or update `ca-certificates`.
- **There's only one certificate, and its issuer has another name:** the server
  probably leaves out its intermediate, and the fix is on the server.

## The forms it takes

Go 1.26 printed this on 18 December 2026 for a server whose chain ends at an
untrusted root:

```text
Get "https://untrusted-root.badssl.com/": tls: failed to verify certificate: x509: certificate signed by unknown authority
```

Go releases before 1.20 omit the `tls: failed to verify certificate:` prefix.
A longer variant adds `(possibly because of "crypto/rsa: verification error"
while trying to verify candidate authority certificate …)`. It means a
certificate with the right name was found but didn't sign this one, which
usually happens when two CAs share a name. Tools add their own prefix:
`Error response from daemon: Get "https://registry.example.com/v2/": …` from
Docker, `Unable to connect to the server: …` from kubectl.

## Common causes

### 1. The image has no root certificates

On Linux, Go reads the system bundle from a fixed list of paths, starting with
`/etc/ssl/certs/ca-certificates.crt` (Debian, Ubuntu) and `/etc/ssl/cert.pem`
(Alpine). It also checks the `SSL_CERT_FILE` and `SSL_CERT_DIR` variables. In
`FROM scratch` none of them exist. Copy the file as shown above, or build the
roots into the binary:

```go
import _ "golang.org/x/crypto/x509roots/fallback"
```

That package embeds Mozilla's root list and registers it with
`x509.SetFallbackRoots`. Go uses it only when the system provides no roots,
so a bundle you add later still wins. `gcr.io/distroless/static` already
includes CA certificates, so a binary on that base works without either step.

### 2. A private CA or a company proxy

Internal services often use certificates from a company CA. Networks that
inspect TLS re-sign every site with the company's root. Don't set
`InsecureSkipVerify: true`. Add the root instead, either to the image:

```dockerfile
COPY company-root.crt /usr/local/share/ca-certificates/company-root.crt
RUN update-ca-certificates
```

or to one client, by loading it into a `CertPool` and setting it as
`tls.Config.RootCAs`. On Linux, `SSL_CERT_FILE=/path/bundle.pem` replaces the
default bundle for every Go program in that environment, so the file must
contain the public roots as well as yours.

### 3. Docker and a private registry

The Docker daemon, not your shell, verifies the registry. Give it the CA:

```sh
sudo mkdir -p /etc/docker/certs.d/registry.example.com:5000
sudo cp ca.crt /etc/docker/certs.d/registry.example.com:5000/ca.crt
```

Rootless Docker reads `~/.config/docker/certs.d` instead. Docker Desktop reads
`~/.docker/certs.d` in your home folder and can also use the CAs in the
operating system's certificate store. Restart Docker Desktop after a change.

This covers `docker pull` and `docker push`. A `RUN` step that downloads
something runs inside the base image, with the image's own CA list, so it needs
the CA in the Dockerfile as in the step above.

### 4. kubectl with stale credentials

The kubeconfig stores the cluster's CA in `certificate-authority-data`. A
recreated cluster or a rotated CA no longer matches it. Fetch fresh
credentials from the provider, for example `aws eks update-kubeconfig` or
`gcloud container clusters get-credentials`, rather than adding
`insecure-skip-tls-verify`. On a cluster you made with `kubeadm`, the message
ends in `candidate authority certificate "kubernetes"` when your copy is out of
date. Copy the current file from a control-plane node:

```sh
mv ~/.kube ~/.kube.bak && mkdir ~/.kube
sudo cp /etc/kubernetes/admin.conf ~/.kube/config
sudo chown $(id -u):$(id -g) ~/.kube/config
```

Also check that an old `KUBECONFIG` variable isn't pointing at another file:
`echo $KUBECONFIG`.

### 5. The server leaves out its intermediate

A server must send its intermediate certificates along with its own. On
macOS and Windows, Go asks the operating system to verify, and the OS can
fetch a missing intermediate. Go 1.26 on macOS loaded
`incomplete-chain.badssl.com` with `200 OK` on 18 December 2026. On Linux, Go
verifies the chain itself and doesn't fetch anything, so the same program
fails in a container. Check what the server sends with
`openssl s_client -connect host:443 -servername host`. If it lists only
certificate `0`, the fix is on the server: serve the full chain.

## Kubernetes, GitLab Runner and Terraform

### Kubernetes image pulls

The kubelet asks containerd to pull the image, so neither your laptop's Docker
settings nor an `imagePullSecret` changes who it trusts. On every node, put the
CA next to a `hosts.toml` for the registry:

```toml
# /etc/containerd/certs.d/registry.example.com:5000/hosts.toml
server = "https://registry.example.com:5000"

[host."https://registry.example.com:5000"]
  ca = "/etc/containerd/certs.d/registry.example.com:5000/ca.crt"
```

containerd only reads that folder when `config_path = "/etc/containerd/certs.d"`
is set in `/etc/containerd/config.toml`. After changing `config.toml`, restart
containerd. For minikube, copy the CA in PEM format to `~/.minikube/certs/` and
run `minikube start --embed-certs`.

### A pod that calls an internal service

Mount the CA and point the program at a bundle that has both the public roots
and yours:

```sh
cat /etc/ssl/certs/ca-certificates.crt company-root.crt > bundle.pem
kubectl create configmap ca-bundle --from-file=bundle.pem
```

```yaml
containers:
  - name: api
    env:
      - { name: SSL_CERT_FILE, value: /etc/ca/bundle.pem }
    volumeMounts:
      - { name: ca, mountPath: /etc/ca, readOnly: true }
volumes:
  - name: ca
    configMap: { name: ca-bundle }
```

Node.js and Python read other variables, `NODE_EXTRA_CA_CERTS` and
`REQUESTS_CA_BUNDLE`. See
[certificate verify failed](/articles/certificate-verify-failed).

### Kubernetes admission webhooks

`failed calling webhook "…": … x509: certificate signed by unknown authority`
means the API server doesn't trust the webhook's certificate. The CA it uses is
in the webhook's own configuration, in the `caBundle` field. It goes out of date
when the webhook's certificate is recreated and the configuration isn't, for
example after a partial reinstall. Compare the two:

```sh
kubectl get validatingwebhookconfiguration NAME \
  -o jsonpath='{.webhooks[0].clientConfig.caBundle}' | base64 -d | openssl x509 -noout -subject -dates
```

If the tool uses cert-manager, check that its CA injector is running, because it
fills in that field. Otherwise reinstall the chart so both parts are created
together.

### GitLab Runner

Save the CA under `/etc/gitlab-runner/certs/`, named after your server, for
example `gitlab.example.com.crt`, or name the file in `config.toml` with
`tls-ca-file`. That fixes the runner's own calls. A job that runs `git` or
`curl` inside its image needs the CA there too. With the Docker executor, mount
it and install it before each job:

```toml
[[runners]]
  pre_build_script = """
  cp /etc/gitlab-runner/certs/ca.crt /usr/local/share/ca-certificates/ca.crt
  update-ca-certificates --fresh > /dev/null
  """
  [runners.docker]
    volumes = ["/cache", "/path/to/ca.crt:/etc/gitlab-runner/certs/ca.crt:ro"]
```

### Terraform and other command-line tools

Terraform, Helm and the GitHub CLI are Go programs. On Linux they use the system
bundle or `SSL_CERT_FILE`. On macOS and Windows they ask the operating system, so
add the root to the Keychain or the Windows certificate store. On a CI runner:

```sh
sudo cp company-root.crt /usr/local/share/ca-certificates/
sudo update-ca-certificates
```

The file must be PEM text with a `.crt` name, or `update-ca-certificates` skips it.

## CA certificates in common base images

Checked 18 December 2026.

| Base image                       | CA certificates                               |
| -------------------------------- | --------------------------------------------- |
| `golang:<version>`               | Yes, the Debian `ca-certificates` package     |
| `golang:<version>-alpine`        | Yes, the image runs `apk add ca-certificates` |
| `gcr.io/distroless/static`       | Yes                                           |
| `scratch`                        | None: copy them in or embed fallback roots    |
| A trimmed Debian or Ubuntu image | Only if `ca-certificates` is installed        |

## Running a Go app on Gregale

- **A Go app built from `go.mod` doesn't need a Dockerfile.** Gregale builds a
  static binary and runs it on a shared Go base that keeps the C libraries a
  binary may need, so only your binary counts toward the plan's app layer
  limit. See the [Go runtime](/docs/runtime-go).
- **With your own Dockerfile, the image is yours.** A Dockerfile takes
  precedence over `go.mod`, and a `FROM scratch` final stage fails on Gregale
  exactly as above until you copy the CA bundle in.
- **A blocked connection times out; it isn't a certificate error.** Gregale
  drops outbound connections it doesn't allow, such as private address ranges
  and port 25, so the client waits for its deadline. See
  [context deadline exceeded](/articles/context-deadline-exceeded). An x509
  error means the TLS handshake happened and the certificate check failed.

Related: [SSL: CERTIFICATE_VERIFY_FAILED in Python](/articles/certificate-verify-failed),
[exec format error](/articles/exec-format-error), and
[ImagePullBackOff](/articles/imagepullbackoff).

Sources: Go's [`crypto/x509`](https://pkg.go.dev/crypto/x509) package and its
Linux root list in the Go source, [`x509roots/fallback`](https://pkg.go.dev/golang.org/x/crypto/x509roots/fallback),
Docker's [registry certificates](https://docs.docker.com/engine/security/certificates/),
containerd's [registry hosts](https://github.com/containerd/containerd/blob/main/docs/hosts.md),
Kubernetes' [kubeadm troubleshooting](https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/troubleshooting-kubeadm/)
and [admission webhooks](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/),
[minikube certificates](https://minikube.sigs.k8s.io/docs/handbook/untrusted_certs/),
[GitLab Runner certificates](https://docs.gitlab.com/runner/configuration/tls-self-signed/),
the official [`golang` image Dockerfiles](https://github.com/docker-library/golang)
and [distroless](https://github.com/GoogleContainerTools/distroless), checked
25 December 2026. The messages and the incomplete-chain result were
reproduced with Go 1.26 against [badssl.com](https://badssl.com/) on 18 December 2026.
