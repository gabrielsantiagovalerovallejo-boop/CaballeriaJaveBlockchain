#!/usr/bin/env bash
# Build, deploy and record the KYC/KYB registry with the primary verifier as deployer.
#
# Usage:
#   scripts/deploy-kyc-registry.sh <testnet|mainnet> --source <cli-identity> --verifier <G...>
#
# The constructor requires the primary verifier's authorization. The selected
# Stellar CLI identity must therefore resolve to exactly --verifier.
# Local builds are recorded with build_verified=false; no release attestation
# is claimed by this helper. Mainnet requires CONFIRM_MAINNET=yes.
set -euo pipefail
cd "$(dirname "$0")/.."

usage() { sed -n '2,13p' "$0" >&2; }

network="${1:-}"
case "$network" in
  -h | --help) usage; exit 0 ;;
  testnet | mainnet) shift ;;
  *) usage; exit 1 ;;
esac

source_id="" verifier=""
while [ "$#" -gt 0 ]; do
  case "$1" in
    --source)
      [ "$#" -ge 2 ] && [ -n "$2" ] || { echo "--source requires a CLI identity alias." >&2; exit 1; }
      source_id="$2"; shift 2 ;;
    --verifier)
      [ "$#" -ge 2 ] && [ -n "$2" ] || { echo "--verifier requires a G... address." >&2; exit 1; }
      verifier="$2"; shift 2 ;;
    -h | --help) usage; exit 0 ;;
    *) echo "Unknown option: $1" >&2; usage; exit 1 ;;
  esac
done

if [ -z "$source_id" ] || [ -z "$verifier" ]; then
  usage
  exit 1
fi
if [ "$network" = mainnet ] && [ "${CONFIRM_MAINNET:-}" != yes ]; then
  echo "Refusing to deploy to mainnet without CONFIRM_MAINNET=yes." >&2
  exit 1
fi
if [ -n "$(git status --porcelain)" ]; then
  echo "The working tree must be clean before deployment." >&2
  exit 1
fi

source_address="$(stellar keys address "$source_id" | tr -d '\r')"
if [ "$source_address" != "$verifier" ]; then
  echo "The --source identity must resolve to the --verifier address because the constructor requires verifier authorization." >&2
  exit 1
fi

python3 -B scripts/validate_manifests.py "deployments/$network.json"
stellar contract build --package kyc-registry --locked
wasm="target/wasm32v1-none/release/kyc_registry.wasm"
if [ ! -f "$wasm" ]; then
  echo "KYC registry WASM not found at $wasm." >&2
  exit 1
fi
schema="$(stellar contract info meta --wasm "$wasm" 2>/dev/null | sed -n 's/.*event_schema: //p' | tr -d '\r')"
if [ -z "$schema" ]; then
  echo "The KYC registry WASM does not declare event_schema in its contract metadata." >&2
  exit 1
fi

wasm_hash="$(stellar contract upload --wasm "$wasm" \
  --source-account "$source_id" --network "$network" | tr -d '\r')"
contract_id="$(stellar contract deploy --wasm-hash "$wasm_hash" \
  --source-account "$source_id" --network "$network" \
  -- --verifier "$verifier" | tr -d '\r')"

DEPLOY_CONTRACT_ID="$contract_id" \
DEPLOY_WASM_HASH="$wasm_hash" \
DEPLOY_SOURCE_COMMIT="$(git rev-parse --short HEAD)" \
DEPLOY_DATE="$(date -u +%F)" \
DEPLOYER_ADDRESS="$source_address" \
PRIMARY_VERIFIER="$verifier" \
DEPLOY_SCHEMA="$schema" \
python3 - "$network" <<'PY'
import json
import os
import sys
import tempfile
from pathlib import Path

network = sys.argv[1]
path = Path("deployments") / f"{network}.json"
manifest = json.loads(path.read_text(encoding="utf-8"))
contracts = manifest.setdefault("contracts", {})
old = contracts.get("kyc-registry")
entry = {
    "contract_id": os.environ["DEPLOY_CONTRACT_ID"],
    "wasm_hash": os.environ["DEPLOY_WASM_HASH"],
    "source_commit": os.environ["DEPLOY_SOURCE_COMMIT"],
    "deployed_at": os.environ["DEPLOY_DATE"],
    "deployer": os.environ["DEPLOYER_ADDRESS"],
    "primary_verifier": os.environ["PRIMARY_VERIFIER"],
    "event_schema": os.environ["DEPLOY_SCHEMA"],
    "build_verified": False,
    "release": None,
    "purpose": "KYC/KYB registry; local build, not SEP-55 attested",
}
if old and old.get("contract_id"):
    old["superseded_by"] = entry["contract_id"]
    retired = manifest.setdefault("retired", {})
    base = f"kyc-registry-{old.get('source_commit') or 'unknown'}"
    key = base
    suffix = 2
    while key in retired:
        key = f"{base}-{suffix}"
        suffix += 1
    retired[key] = old
contracts["kyc-registry"] = entry

with tempfile.NamedTemporaryFile(
    "w", encoding="utf-8", dir=path.parent, prefix=f".{path.name}.",
    suffix=".tmp", delete=False,
) as temporary:
    json.dump(manifest, temporary, indent=2)
    temporary.write("\n")
    temp_path = Path(temporary.name)
os.replace(temp_path, path)
PY

python3 -B scripts/validate_manifests.py "deployments/$network.json"
echo "Deployed kyc-registry to $network: $contract_id"
echo "WASM hash: $wasm_hash"
echo "Primary verifier: $verifier"
echo "Recorded in deployments/$network.json. Review and commit the manifest."
