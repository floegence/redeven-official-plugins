#!/usr/bin/env bash
set -euo pipefail

exec bash "$(dirname "${BASH_SOURCE[0]}")/../../../scripts/build_release_worker.sh" mind-map redeven_official_mind_map_worker.wasm "$@"
