#!/usr/bin/env bash
# Deploys one budget-treasury instance and records it in
# deployments/<network>.json.
#
# Usage:
#   scripts/deploy.sh <testnet|mainnet> \
#     --source <cli-identity> \
#     --admin <G...> --admin <G...> [--admin <G...>] \
#     --token <C...> --symbol <ASSET_CODE> \
#     [--name <manifest-key>] [--wasm <release.wasm> --release <tag>]
#
# * <cli-identity> is a key in the Stellar CLI keystore of the person
#   deploying. Keys are never read from this repository.
# * The deployer does not become a member: only the --admin addresses do, and
#   at least two distinct admins are required.
# * --token is the asset contract the treasury holds (e.g. the USDC SAC) and
#   --symbol its code, which payment budget lines must use.
# * Mainnet needs CONFIRM_MAINNET=yes in the environment.
# * The working tree must be clean, so the manifest points at the exact source.
# * --wasm deploys a WASM built and attested by .github/workflows/release.yml
#   (SEP-55), so explorers can verify it. Without it, the script builds locally
#   and the instance is recorded as not build-verified.
#
# An existing entry under the same name is moved to "retired".
set -euo pipefail
cd "$(dirname "$0")/.."

usage() { sed -n '2,24p' "$0" >&2; }

require_value() {
  if [ "$#" -lt 2 ] || [ -z "$2" ]; then
    echo "Option $1 requires a value." >&2
    usage
    exit 1
  fi
}

network="${1:-}"
case "$network" in
  -h | --help) usage; exit 0 ;;
  testnet | mainnet) shift ;;
  *) usage; exit 1 ;;
esac

source_id="" token="" symbol="" name="budget-treasury" wasm="" release=""
admins=()
while [ $# -gt 0 ]; do
  case "$1" in
    --source) require_value "$@"; source_id="$2"; shift 2 ;;
    --admin) require_value "$@"; admins+=("$2"); shift 2 ;;
    --token) require_value "$@"; token="$2"; shift 2 ;;
    --symbol) require_value "$@"; symbol="$2"; shift 2 ;;
    --name) require_value "$@"; name="$2"; shift 2 ;;
    --wasm) require_value "$@"; wasm="$2"; shift 2 ;;
    --release) require_value "$@"; release="$2"; shift 2 ;;
    -h | --help) usage; exit 0 ;;
    *) echo "Unknown option: $1" >&2; usage; exit 1 ;;
  esac
done

if [ -z "$source_id" ] || [ -z "$token" ] || [ -z "$symbol" ] || [ "${#admins[@]}" -lt 2 ]; then
  usage
  exit 1
fi
distinct_admins=$(printf '%s\n' "${admins[@]}" | sort -u | wc -l | tr -d ' ')
if [ "$distinct_admins" -lt 2 ]; then
  echo "At least two distinct --admin addresses are required." >&2
  exit 1
fi
if [ "$network" = mainnet ] && [ "${CONFIRM_MAINNET:-}" != yes ]; then
  echo "Refusing to deploy to mainnet without CONFIRM_MAINNET=yes." >&2
  exit 1
fi
if [ -n "$(git status --porcelain)" ]; then
  echo "The working tree has uncommitted changes. Commit first." >&2
  exit 1
fi

if [ -n "$wasm" ]; then
  if [ ! -f "$wasm" ]; then
    echo "WASM file not found: $wasm" >&2
    exit 1
  fi
  if [ -z "$release" ]; then
    echo "--wasm needs --release <tag>: the release that attested it." >&2
    exit 1
  fi
  if ! stellar contract info meta --wasm "$wasm" 2>/dev/null | grep -q "source_repo: github:"; then
    echo "The WASM has no source_repo meta: it was not built by the release workflow." >&2
    exit 1
  fi
  verified=true
else
  if [ -n "$release" ]; then
    echo "--release can only be used together with --wasm <file>." >&2
    exit 1
  fi
  ./scripts/build.sh
  wasm=target/wasm32v1-none/release/budget_treasury.wasm
  verified=false
fi
schema=$(stellar contract info meta --wasm "$wasm" 2>/dev/null | sed -n 's/.*event_schema: //p' | tr -d '\r')
if [ -z "$schema" ]; then
  echo "The WASM does not declare event_schema in its contract meta." >&2
  exit 1
fi

wasm_hash=$(stellar contract upload --wasm "$wasm" \
  --source-account "$source_id" --network "$network" | tr -d '\r')
admins_json="[$(printf '"%s",' "${admins[@]}" | sed 's/,$//')]"
contract_id=$(stellar contract deploy --wasm-hash "$wasm_hash" \
  --source-account "$source_id" --network "$network" \
  -- --admins "$admins_json" --token "$token" --token_symbol "$symbol" | tr -d '\r')

DEPLOY_CONTRACT_ID="$contract_id" \
DEPLOY_WASM_HASH="$wasm_hash" \
DEPLOY_SOURCE_COMMIT="$(git rev-parse --short HEAD)" \
DEPLOY_DATE="$(date -u +%F)" \
DEPLOY_DEPLOYER="$(stellar keys address "$source_id" | tr -d '\r')" \
DEPLOY_ADMINS_JSON="$admins_json" \
DEPLOY_TOKEN="$token" \
DEPLOY_SYMBOL="$symbol" \
DEPLOY_SCHEMA="$schema" \
DEPLOY_VERIFIED="$verified" \
DEPLOY_RELEASE="$release" \
python3 - "deployments/$network.json" "$name" <<'PY'
import json
import os
import sys

path, name = sys.argv[1], sys.argv[2]
with open(path, encoding="utf-8") as f:
    manifest = json.load(f)

entry = {
    "contract_id": os.environ["DEPLOY_CONTRACT_ID"],
    "wasm_hash": os.environ["DEPLOY_WASM_HASH"],
    "source_commit": os.environ["DEPLOY_SOURCE_COMMIT"],
    "deployed_at": os.environ["DEPLOY_DATE"],
    "deployer": os.environ["DEPLOY_DEPLOYER"],
    "admins": json.loads(os.environ["DEPLOY_ADMINS_JSON"]),
    "token": os.environ["DEPLOY_TOKEN"],
    "token_symbol": os.environ["DEPLOY_SYMBOL"],
    "event_schema": os.environ["DEPLOY_SCHEMA"],
    "build_verified": os.environ["DEPLOY_VERIFIED"] == "true",
    "release": os.environ["DEPLOY_RELEASE"] or None,
}

old = manifest.setdefault("contracts", {}).get(name)
if old and old.get("contract_id"):
    old["superseded_by"] = entry["contract_id"]
    retired = manifest.setdefault("retired", {})
    base_key = f"{name}-{old.get('source_commit') or 'unknown'}"
    retired_key = base_key
    if retired_key in retired:
        retired_key = f"{base_key}-{old['contract_id'][:8].lower()}"
    suffix = 2
    while retired_key in retired:
        retired_key = f"{base_key}-{suffix}"
        suffix += 1
    retired[retired_key] = old

manifest["contracts"][name] = entry
with open(path, "w", encoding="utf-8") as f:
    json.dump(manifest, f, indent=2)
    f.write("\n")
PY

echo "Deployed $name to $network: $contract_id"
echo "Recorded in deployments/$network.json. Review and commit it."
