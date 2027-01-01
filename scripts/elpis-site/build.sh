#!/usr/bin/env bash
set -euo pipefail
[[ $# == 2 && $1 =~ ^[a-f0-9]{40}$ && $2 == /* ]] || exit 2
rev=$1
out=$2
root=$(cd "$(dirname "$0")/../.." && pwd)
cd "$root"
[[ "$(git rev-parse HEAD)" == "$rev" ]] || { echo "Checkout changed" >&2; exit 1; }
mkdir -m 700 "$out"
tmp=$(mktemp -d "$out/build.XXXXXX")
trap 'rm -rf -- "$tmp"' EXIT
# Stage the selected commit, never copy a working tree or its hidden inputs.
git ls-tree -r "$rev" -- docs package.json CHANGELOG.md | awk '
  $1 != "100644" && $1 != "100755" { exit 1 }
  $4 !~ /^(docs\/[A-Za-z0-9_.\/-]+|package.json|CHANGELOG.md)$/ || $4 ~ /\/\./ || NF != 4 { exit 1 }
'
git archive "$rev" -- docs package.json CHANGELOG.md | tar -x -C "$tmp"
node "$tmp/docs/build.mjs"
node --check "$tmp/docs/app.js"
node --check "$tmp/docs/docs.bundle.js"
mkdir "$out/public"
node - "$tmp/docs" "$out/public" <<'NODE'
const fs=require("node:fs"), path=require("node:path");
const [from,to]=process.argv.slice(2);
function copy(dir){
 for(const f of fs.readdirSync(dir,{withFileTypes:true})){
  const file=path.join(dir,f.name);
  if(f.name.startsWith(".")||f.isSymbolicLink())throw Error("unapproved static file");
  if(f.isDirectory()){copy(file);continue}
  if(!f.isFile()||(!/\.(html|js|css|md|svg|jpg|webp|png|json|txt|xml)$/.test(f.name)&&path.relative(from,file)!=='site/shop.zip'))continue;
  const dest=path.join(to,path.relative(from,file));
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.copyFileSync(file,dest,fs.constants.COPYFILE_EXCL);
 }
}
copy(from);
NODE
cp scripts/elpis-site/{main.go,main_test.go} "$tmp/"
cp -R "$out/public" "$tmp/public"
cp scripts/elpis-site/Dockerfile "$out/"
printf '*\n!site\n!Dockerfile\n' > "$out/.dockerignore"
cd "$tmp"
export GOWORK=off GOENV=off CGO_ENABLED=0 GOPROXY=off
go test main.go main_test.go
GOOS=linux GOARCH=amd64 go build -buildvcs=false -trimpath -ldflags="-s -w -buildid= -X main.revision=$rev" -o "$out/site" main.go
chmod 0555 "$out/site"
printf '%s\n' "$rev" > "$out/revision"
