#!/usr/bin/env bash
set -euo pipefail

exec bash "$(dirname "${BASH_SOURCE[0]}")/build_release_worker.sh" weather redeven_official_weather_worker.wasm "$@"
