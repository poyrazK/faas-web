#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 2 || ! $1 =~ ^ghcr\.io/[a-z0-9][a-z0-9._-]*/[a-z0-9][a-z0-9._/-]*$ || ! $2 =~ ^v[12]$ ]]; then
  echo "usage: bash publish.sh ghcr.io/owner/disposable-package v1|v2" >&2
  exit 2
fi

image=$1
revision=$2
here=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
mkdir "$scratch/context"
cp -- "$here/Dockerfile" "$here/server.mjs" "$scratch/context/"
metadata="$scratch/push-metadata.json"
docker buildx build --platform linux/amd64 --provenance=false --sbom=false \
  --file "$scratch/context/Dockerfile" --build-arg "REVISION=$revision" \
  --tag "$image:$revision" --push --metadata-file "$metadata" "$scratch/context" >&2
digest=$(jq -er '."containerimage.digest" | select(test("^sha256:[a-f0-9]{64}$"))' "$metadata")
printf '%s@%s\n' "$image" "$digest"
