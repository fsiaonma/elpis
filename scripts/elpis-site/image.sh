#!/usr/bin/env bash
set -euo pipefail
[[ $# == 2 && $1 == /* && $2 =~ ^[a-f0-9]{40}$ ]] || exit 2
out=$1
rev=$2
[[ "$(cat "$out/revision")" == "$rev" ]] || exit 1
tag="elpis-site:sha-$rev"
docker buildx build --load --provenance=false --sbom=false --platform linux/amd64 --pull=false --network=none --build-arg "REVISION=$rev" -t "$tag" "$out"
image=$(docker image inspect --format '{{.Id}}' "$tag")
bash "$(dirname "$0")/verify-image.sh" "$image" "$rev"
printf '%s\n' "$image" > "$out/tested-id"
