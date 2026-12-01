#!/usr/bin/env bash
# Isolated checkout: no merge, no push, no modification of the caller's working tree.
set -euo pipefail
root=$(git rev-parse --show-toplevel)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
# The current committed map branch is the base of the temporary checkout.
git -C "$root" archive HEAD | tar -x -C "$work"
# Reuse existing remote-tracking refs. Fetch missing refs in a temporary repository.
remote=$(git -C "$root" remote get-url origin)
git -C "$work" init -q
for item in \
 '01-simulation:src/engine' '02-combat:src/combat' \
 '03-tower-needle:src/content/towers/needle.ts' '04-tower-cannon:src/content/towers/cannon.ts' \
 '09-tower-frost:src/content/towers/frost.ts' '23-tower-beacon:src/content/towers/beacon.ts' \
 '33-enemies:src/content/enemies.ts' '34-bosses:src/content/bosses.ts' '35-waves:src/content/waves.ts' \
 '37-difficulty-modes:src/modes' '80-progression-economy:src/content/economy.ts'; do
 branch=${item%%:*}; path=${item#*:}; ref=refs/remotes/origin/feature/$branch
 if git -C "$root" rev-parse --verify --quiet "$ref" >/dev/null; then
  sha=$(git -C "$root" rev-parse "$ref"); git -C "$root" archive "$sha" "$path" | tar -x -C "$work"
 else
  git -C "$work" fetch --no-tags --depth=1 "$remote" "refs/heads/feature/$branch"
  sha=$(git -C "$work" rev-parse FETCH_HEAD); git -C "$work" archive "$sha" "$path" | tar -x -C "$work"
 fi
 printf '%s %s\n' "$branch" "$sha" >&2
done
cd "$work"
npm ci >&2
node --import tsx validation/maps/lantern-garden/run-integrated.ts
