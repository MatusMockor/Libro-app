#!/usr/bin/env bash
set -euo pipefail

check="$(cd "$(dirname "$0")" && pwd)/check-api-tag.sh"
repo=$(mktemp -d)
trap 'rm -rf "$repo"' EXIT
cd "$repo"
git init -q -b main
git config user.name "Release Test"
git config user.email "release@example.invalid"
git config commit.gpgsign false
git config tag.gpgsign false
git commit -qm initial --allow-empty
initial=$(git rev-parse HEAD)
git tag api-v0.1.0
git commit -qm second --allow-empty
git update-ref refs/remotes/origin/main HEAD
git tag -a api-v1.2.3 -m release

bash "$check" api-v0.1.0 "$initial"
bash "$check" api-v1.2.3 "$(git rev-parse HEAD)"
bash "$check" api-v1.2.3 "$(git rev-parse refs/tags/api-v1.2.3)"

reject() {
  if bash "$check" "$1" "$2" 2>/dev/null; then
    echo "Unexpectedly accepted $1 at $2" >&2
    exit 1
  fi
}

reject api-v0.1.0 HEAD
reject api-v1.2.4 HEAD
for tag in api-v01.2.3 api-v1.2.3-rc.1 api-v1.2.1000000000 v1.2.3 api-v1x2x3; do
  git tag "$tag"
  reject "$tag" HEAD
done

git switch -qc feature
git commit -qm feature --allow-empty
git tag api-v2.0.0
reject api-v2.0.0 HEAD
