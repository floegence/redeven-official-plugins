#!/usr/bin/env bash
set -euo pipefail

app=${1:?App slug is required}
artifact=${2:?Worker artifact is required}
output=${3:?release output is required}
root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)
[[ $app =~ ^[a-z][a-z0-9-]*$ && $artifact =~ ^[a-z][a-z0-9_]*\.wasm$ ]]
[[ $output == "$root/dist/release/$app/"* && $output != */../* ]]
worker=$root/apps/$app/worker
test -f "$worker/Cargo.lock"
work=$(mktemp -d "${TMPDIR:-/tmp}/official-release-worker.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
mkdir "$work/result"
component=rust-std-1.98.0-wasm32-unknown-unknown
if [[ -n ${REDEVEN_WASM_STDLIB_ARCHIVE:-} ]]; then
  test -f "$REDEVEN_WASM_STDLIB_ARCHIVE"
  cp -- "$REDEVEN_WASM_STDLIB_ARCHIVE" "$work/target.tar.xz"
else
  curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' --max-time 120 --retry 2 \
    "https://static.rust-lang.org/dist/2026-08-20/$component.tar.xz" -o "$work/target.tar.xz"
fi
(cd "$work" && printf '%s  target.tar.xz\n' '3bb537c09555b96020a38a3a8810c38908b194eff3c2cb6184a45dda5c6828de' | shasum -a 256 -c -)
tar -xJf "$work/target.tar.xz" -C "$work"
stdlib=$work/$component/rust-std-wasm32-unknown-unknown/lib/rustlib/wasm32-unknown-unknown
test -d "$stdlib/lib"
cargo vendor --locked --versioned-dirs --manifest-path "$worker/Cargo.toml" "$work/vendor" >/dev/null
docker run --rm --platform linux/amd64 --network=none --user "$(id -u):$(id -g)" \
  --mount "type=bind,src=$worker,dst=/src,readonly" \
  --mount "type=bind,src=$work/vendor,dst=/vendor,readonly" \
  --mount "type=bind,src=$stdlib,dst=/usr/local/rustup/toolchains/1.98.0-x86_64-unknown-linux-gnu/lib/rustlib/wasm32-unknown-unknown,readonly" \
  --mount "type=bind,src=$work/result,dst=/out" \
  --env HOME=/tmp --env CARGO_HOME=/tmp/cargo --env CARGO_TARGET_DIR=/tmp/build --env RUSTUP_TOOLCHAIN=1.98.0 --workdir /src \
  'docker.io/library/rust:1.98.0-bookworm@sha256:4e4a7e7939c17991ab35f2b8c2e67593980f771d28f6b1254b1850f860fd0c7f' \
  bash -euc 'rustc -Vv | grep -Fx "release: 1.98.0"; cargo build --frozen --release --target wasm32-unknown-unknown --config '\''source.crates-io.replace-with="vendor"'\'' --config '\''source.vendor.directory="/vendor"'\''; cp "/tmp/build/wasm32-unknown-unknown/release/$1" /out/worker.wasm' -- "$artifact"
test -s "$work/result/worker.wasm"
mkdir -p "$(dirname "$output")"
mv "$work/result/worker.wasm" "$output"
