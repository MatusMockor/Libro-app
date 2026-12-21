#!/usr/bin/env bash
set -euo pipefail

tag=$1
tested_sha=$2
part='(0|[1-9][0-9]{0,8})'
pattern="^api-v${part}\\.${part}\\.${part}$"

if [[ ! $tag =~ $pattern ]]; then
  echo "Expected a stable api-vX.Y.Z tag with 1-9 digits per component and no leading zeros." >&2
  exit 1
fi

commit=$(git rev-parse --verify "refs/tags/$tag^{commit}")
tested_commit=$(git rev-parse --verify "$tested_sha^{commit}")
if [[ $commit != "$tested_commit" ]]; then
  echo "$tag no longer points to the tested commit." >&2
  exit 1
fi

if ! git merge-base --is-ancestor "$commit" refs/remotes/origin/main; then
  echo "$tag must point to a commit on main." >&2
  exit 1
fi
