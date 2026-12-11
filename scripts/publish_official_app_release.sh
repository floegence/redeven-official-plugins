#!/usr/bin/env bash
set -euo pipefail

tag="${1:?release tag is required}"
app=$(node scripts/resolve_release_app.mjs "$tag")
version=$(jq -r '.app.version' "apps/$app/manifest.json")
[[ "$version" =~ ^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]]
[[ "$tag" = "$app-v$version" ]]
display_name=$(jq -r '.app.display_name' "apps/$app/manifest.json")
readback=$(mktemp -d)
trap 'rm -rf "$readback"' EXIT
if gh release view "$tag" >/dev/null 2>&1; then
  # Reconcile publication after a lost response without rebuilding or replacing assets.
  gh release download "$tag" --dir "$readback"
  test "$(find "$readback" -maxdepth 1 -type f | wc -l | tr -d ' ')" = 2
  node scripts/release_official_app.mjs verify "$app" "$readback"
  test "$(gh release view "$tag" --json isDraft,isPrerelease --jq '.isDraft or .isPrerelease')" = false
  exit 0
fi
npm run release:build -- "$app"
npm run release:verify -- "$app"
output="dist/$app/$version"
package="$output/$app-$version.redevplugin"
metadata="$output/$app-$version.metadata.json"
test -f "$package"
test -f "$metadata"
gh release create "$tag" "$package" "$metadata" --verify-tag \
  --title "Redeven $display_name $version" \
  --notes "$display_name $version. Install the ordinary .redevplugin package through Redeven."
gh release download "$tag" --dir "$readback"
test "$(find "$readback" -maxdepth 1 -type f | wc -l | tr -d ' ')" = 2
cmp "$package" "$readback/$app-$version.redevplugin"
cmp "$metadata" "$readback/$app-$version.metadata.json"
node scripts/release_official_app.mjs verify "$app" "$readback"
test "$(gh release view "$tag" --json isDraft,isPrerelease --jq '.isDraft or .isPrerelease')" = false
