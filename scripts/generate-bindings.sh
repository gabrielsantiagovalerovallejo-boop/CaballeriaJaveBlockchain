#!/usr/bin/env bash
# Generates the TypeScript client for budget-treasury from the release WASM
# into bindings/typescript/budget-treasury.
#
# Usage: scripts/generate-bindings.sh
#
# The client is network-agnostic: pass the contract id, RPC URL and network
# passphrase when you create it (see deployments/<network>.json).
# Never edit the generated files by hand; run this script again instead.
set -euo pipefail
cd "$(dirname "$0")/.."

if ! command -v stellar >/dev/null 2>&1; then
  echo "stellar CLI is required to generate TypeScript bindings." >&2
  exit 1
fi

./scripts/build.sh > /dev/null

wasm=target/wasm32v1-none/release/budget_treasury.wasm
if [ ! -f "$wasm" ]; then
  echo "Expected compiled WASM at $wasm." >&2
  exit 1
fi
if ! stellar contract info meta --wasm "$wasm" 2>/dev/null | grep -Fq "event_schema: proof-of-spend/1"; then
  echo "The WASM at $wasm does not declare event_schema: proof-of-spend/1." >&2
  exit 1
fi

out=bindings/typescript/budget-treasury
stellar contract bindings typescript \
  --wasm "$wasm" \
  --output-dir "$out" \
  --overwrite

echo "Generated $out from commit $(git rev-parse --short HEAD)."
