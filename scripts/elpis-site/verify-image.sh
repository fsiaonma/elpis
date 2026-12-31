#!/usr/bin/env bash
set -euo pipefail
[[ $# == 2 && $1 =~ ^sha256:[a-f0-9]{64}$ && $2 =~ ^[a-f0-9]{40}$ ]] || exit 2
image=$1
rev=$2
metadata=$(docker image inspect --format '{{.Os}}/{{.Architecture}} {{.Config.User}} {{index .Config.Labels "org.opencontainers.image.revision"}} {{index .Config.Labels "org.opencontainers.image.source"}}' "$image")
[[ "$metadata" == "linux/amd64 65532:65532 $rev https://github.com/fsiaonma/elpis" ]] || exit 1
cid=$(docker run --rm --detach --platform linux/amd64 --pull=never --network=none --read-only --cap-drop=ALL --security-opt=no-new-privileges --memory=128m --pids-limit=64 "$image")
[[ "$cid" =~ ^[0-9a-f]{64}$ ]] || exit 1
trap 'docker rm -f "$cid" >/dev/null' EXIT
for i in {1..12}; do
  if docker exec "$cid" /site -check "$rev"; then
    echo "Verified $rev on $image"
    exit 0
  fi
  sleep 1
done
exit 1
