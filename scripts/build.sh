#!/usr/bin/env bash
# Builds release WASM for every contract and prints each file's size.
set -euo pipefail
cd "$(dirname "$0")/.."

stellar contract build

shopt -s nullglob
wasms=(target/wasm32v1-none/release/*.wasm)
if [ "${#wasms[@]}" -eq 0 ]; then
  echo "No WASM artifacts found in target/wasm32v1-none/release/." >&2
  exit 1
fi

for wasm in "${wasms[@]}"; do
  printf '%-24s %8s bytes\n' "$(basename "$wasm")" "$(wc -c < "$wasm" | tr -d ' ')"
done
