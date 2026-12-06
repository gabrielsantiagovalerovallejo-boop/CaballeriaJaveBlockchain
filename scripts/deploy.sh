#!/usr/bin/env bash
# Deploy one KYC-gated budget-treasury instance and record it in deployments/<network>.json.
#
# Usage:
#   scripts/deploy.sh <testnet|mainnet> --source <cli-identity> \
#     --admin <G...> --admin <G...> --token <C...> --symbol <ASSET_CODE> \
#     --foundation <G...> [--name <manifest-key>] [--wasm <release.wasm> --release <tag>]
#
# The KYC registry contract ID is read from deployments/<network>.json.
# Deploy the registry first. Local registry builds are accepted on testnet only
# when ALLOW_UNVERIFIED_KYC_REGISTRY=yes; mainnet always requires an attested registry.
# Mainnet also requires CONFIRM_MAINNET=yes and a provenance-verified treasury WASM.
set -euo pipefail
cd "$(dirname "$0")/.."

usage() { sed -n '2,13p' "$0" >&2; }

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

source_id="" token="" symbol="" name="budget-treasury" wasm="" release="" foundation=""
admins=()
while [ $# -gt 0 ]; do
  case "$1" in
    --source) require_value "$@"; source_id="$2"; shift 2 ;;
    --admin) require_value "$@"; admins+=("$2"); shift 2 ;;
    --token) require_value "$@"; token="$2"; shift 2 ;;
    --symbol) require_value "$@"; symbol="$2"; shift 2 ;;
    --foundation) require_value "$@"; foundation="$2"; shift 2 ;;
    --name) require_value "$@"; name="$2"; shift 2 ;;
    --wasm) require_value "$@"; wasm="$2"; shift 2 ;;
    --release) require_value "$@"; release="$2"; shift 2 ;;
    -h | --help) usage; exit 0 ;;
    *) echo "Unknown option: $1" >&2; usage; exit 1 ;;
  esac
done

if [ -z "$source_id" ] || [ -z "$token" ] || [ -z "$symbol" ] || [ -z "$foundation" ] || [ "${#admins[@]}" -lt 2 ]; then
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
if [ -n "$wasm" ] && [ -z "$release" ]; then
  echo "--wasm needs --release <tag>: the release that attested it." >&2
  exit 1
fi
if [ -n "$release" ] && [ -z "$wasm" ]; then
  echo "--release can only be used together with --wasm <file>." >&2
  exit 1
fi
package_version="$(grep -m1 '^version = ' contracts/budget-treasury/Cargo.toml | cut -d '"' -f2)"
if [ -n "$release" ] && [ "$release" != "v$package_version" ]; then
  echo "Release tag must be v$package_version to match budget-treasury Cargo.toml." >&2
  exit 1
fi

# Validate the public address types and StrKey checksums before invoking Stellar CLI.
python3 - "$foundation" "$token" <<'PY'
import base64
import binascii
import sys

def valid(value, version):
    try:
        raw = base64.b32decode(value)
    except (binascii.Error, ValueError):
        return False
    return (
        len(raw) == 35
        and raw[0] == version
        and raw[-2:] == binascii.crc_hqx(raw[:-2], 0).to_bytes(2, "little")
    )

if not valid(sys.argv[1], 6 << 3):
    raise SystemExit("The --foundation value must be a checksum-valid Stellar G... account.")
if not valid(sys.argv[2], 2 << 3):
    raise SystemExit("The --token value must be a checksum-valid Stellar C... contract.")
PY

# The KYC registry must already be deployed on the same network.
registry_info="$(python3 - "$network" <<'PY'
import json
import sys
from pathlib import Path

manifest = json.loads((Path("deployments") / f"{sys.argv[1]}.json").read_text(encoding="utf-8"))
entry = manifest.get("contracts", {}).get("kyc-registry", {})
contract_id = entry.get("contract_id")
if not isinstance(contract_id, str) or not contract_id:
    raise SystemExit("Deploy kyc-registry first; no registry contract ID is recorded in the network manifest.")
verified = entry.get("build_verified") is True
print(f"{contract_id}|{str(verified).lower()}|{entry.get('event_schema', '')}")
PY
)"
IFS='|' read -r kyc_registry kyc_registry_verified kyc_registry_schema <<< "$registry_info"
if [ "$kyc_registry_schema" != "kyc-registry/1" ]; then
  echo "The network manifest does not identify a compatible kyc-registry/1 contract." >&2
  exit 1
fi
if [ "$network" = mainnet ] && [ "$kyc_registry_verified" != true ]; then
  echo "Mainnet treasury deployment requires a provenance-verified KYC registry build." >&2
  exit 1
fi
if [ "$network" = testnet ] && [ "$kyc_registry_verified" != true ] && [ "${ALLOW_UNVERIFIED_KYC_REGISTRY:-}" != yes ]; then
  echo "The KYC registry is not provenance-verified. Set ALLOW_UNVERIFIED_KYC_REGISTRY=yes only for controlled testnet development." >&2
  exit 1
fi

if [ -n "$wasm" ]; then
  if [ ! -f "$wasm" ]; then
    echo "WASM file not found: $wasm" >&2
    exit 1
  fi
  if ! command -v gh >/dev/null 2>&1; then
    echo "GitHub CLI is required to verify release provenance. Install gh and authenticate it." >&2
    exit 1
  fi
  release_commit="$(git rev-parse --verify "$release^{commit}" 2>/dev/null)" || {
    echo "Release tag '$release' is not present locally. Fetch the tag before deploying." >&2
    exit 1
  }
  gh attestation verify "$wasm" \
    --repo santimaxx/CaballeriaJaveBlockchain \
    --signer-workflow santimaxx/CaballeriaJaveBlockchain/.github/workflows/release.yml \
    --source-ref "refs/tags/$release"
  verified=true
  source_commit="$(git rev-parse --short "$release_commit")"
else
  if [ "$network" = mainnet ]; then
    echo "Mainnet treasury deployment requires a provenance-verified release WASM." >&2
    exit 1
  fi
  ./scripts/build.sh
  wasm=target/wasm32v1-none/release/budget_treasury.wasm
  verified=false
  source_commit="$(git rev-parse --short HEAD)"
fi

if [ ! -f "$wasm" ]; then
  echo "Budget treasury WASM not found at $wasm." >&2
  exit 1
fi
meta="$(stellar contract info meta --wasm "$wasm" 2>/dev/null)"
schema="$(printf '%s\n' "$meta" | sed -n 's/.*event_schema: //p' | tr -d '\r')"
if [ "$schema" != "proof-of-spend/1" ]; then
  echo "Expected event_schema: proof-of-spend/1 in the treasury WASM; found '${schema:-none}'." >&2
  exit 1
fi
if [ "$verified" = true ] && ! printf '%s\n' "$meta" | grep -Fq 'source_repo: github:santimaxx/CaballeriaJaveBlockchain'; then
  echo "The release WASM does not identify the expected source repository." >&2
  exit 1
fi

source_address="$(stellar keys address "$source_id" | tr -d '\r')"
wasm_hash="$(stellar contract upload --wasm "$wasm" \
  --source-account "$source_id" --network "$network" | tr -d '\r')"
admins_json="[$(printf '"%s",' "${admins[@]}" | sed 's/,$//')]"
contract_id="$(stellar contract deploy --wasm-hash "$wasm_hash" \
  --source-account "$source_id" --network "$network" \
  -- --admins "$admins_json" --token "$token" --token_symbol "$symbol" \
  --kyc_registry "$kyc_registry" --foundation_subject "$foundation" | tr -d '\r')"

DEPLOY_CONTRACT_ID="$contract_id" \
DEPLOY_WASM_HASH="$wasm_hash" \
DEPLOY_SOURCE_COMMIT="$source_commit" \
DEPLOY_DATE="$(date -u +%F)" \
DEPLOY_DEPLOYER="$source_address" \
DEPLOY_ADMINS_JSON="$admins_json" \
DEPLOY_TOKEN="$token" \
DEPLOY_SYMBOL="$symbol" \
DEPLOY_SCHEMA="$schema" \
DEPLOY_VERIFIED="$verified" \
DEPLOY_RELEASE="$release" \
DEPLOY_VERSION="$package_version" \
DEPLOY_KYC_REGISTRY="$kyc_registry" \
DEPLOY_FOUNDATION="$foundation" \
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
    "version": os.environ["DEPLOY_VERSION"],
    "kyc_gate": "required",
    "admins": json.loads(os.environ["DEPLOY_ADMINS_JSON"]),
    "token": os.environ["DEPLOY_TOKEN"],
    "token_symbol": os.environ["DEPLOY_SYMBOL"],
    "kyc_registry": os.environ["DEPLOY_KYC_REGISTRY"],
    "foundation_subject": os.environ["DEPLOY_FOUNDATION"],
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

python3 -B scripts/validate_manifests.py "deployments/$network.json"
echo "Deployed KYC-gated $name to $network: $contract_id"
echo "WASM hash: $wasm_hash"
echo "KYC registry: $kyc_registry"
echo "Foundation subject: $foundation"
echo "Build provenance verified: $verified"
echo "Recorded in deployments/$network.json. Review and commit it."
\t' read -r kyc_registry kyc_registry_verified kyc_registry_schema <<< "$registry_info"
if [ "$network" = mainnet ] && [ "$kyc_registry_verified" != true ]; then
  echo "Mainnet treasury deployment requires a provenance-verified KYC registry build." >&2
  exit 1
fi
if [ "$network" = testnet ] && [ "$kyc_registry_verified" != true ] && [ "${ALLOW_UNVERIFIED_KYC_REGISTRY:-}" != yes ]; then
  echo "The KYC registry is not provenance-verified. Set ALLOW_UNVERIFIED_KYC_REGISTRY=yes only for controlled testnet development." >&2
  exit 1
fi

if [ -n "$wasm" ]; then
  if [ ! -f "$wasm" ]; then
    echo "WASM file not found: $wasm" >&2
    exit 1
  fi
  if ! command -v gh >/dev/null 2>&1; then
    echo "GitHub CLI is required to verify release provenance. Install gh and authenticate it." >&2
    exit 1
  fi
  release_commit="$(git rev-parse --verify "$release^{commit}" 2>/dev/null)" || {
    echo "Release tag '$release' is not present locally. Fetch the tag before deploying." >&2
    exit 1
  }
  gh attestation verify "$wasm" \
    --repo santimaxx/CaballeriaJaveBlockchain \
    --signer-workflow santimaxx/CaballeriaJaveBlockchain/.github/workflows/release.yml \
    --source-ref "refs/tags/$release"
  verified=true
  source_commit="$(git rev-parse --short "$release_commit")"
else
  if [ "$network" = mainnet ]; then
    echo "Mainnet treasury deployment requires a provenance-verified release WASM." >&2
    exit 1
  fi
  ./scripts/build.sh
  wasm=target/wasm32v1-none/release/budget_treasury.wasm
  verified=false
  source_commit="$(git rev-parse --short HEAD)"
fi

if [ ! -f "$wasm" ]; then
  echo "Budget treasury WASM not found at $wasm." >&2
  exit 1
fi
meta="$(stellar contract info meta --wasm "$wasm" 2>/dev/null)"
schema="$(printf '%s\n' "$meta" | sed -n 's/.*event_schema: //p' | tr -d '\r')"
if [ "$schema" != "proof-of-spend/1" ]; then
  echo "Expected event_schema: proof-of-spend/1 in the treasury WASM; found '${schema:-none}'." >&2
  exit 1
fi
if [ "$verified" = true ] && ! printf '%s\n' "$meta" | grep -Fq 'source_repo: github:santimaxx/CaballeriaJaveBlockchain'; then
  echo "The release WASM does not identify the expected source repository." >&2
  exit 1
fi

source_address="$(stellar keys address "$source_id" | tr -d '\r')"
wasm_hash="$(stellar contract upload --wasm "$wasm" \
  --source-account "$source_id" --network "$network" | tr -d '\r')"
admins_json="[$(printf '"%s",' "${admins[@]}" | sed 's/,$//')]"
contract_id="$(stellar contract deploy --wasm-hash "$wasm_hash" \
  --source-account "$source_id" --network "$network" \
  -- --admins "$admins_json" --token "$token" --token_symbol "$symbol" \
  --kyc_registry "$kyc_registry" --foundation_subject "$foundation" | tr -d '\r')"

DEPLOY_CONTRACT_ID="$contract_id" \
DEPLOY_WASM_HASH="$wasm_hash" \
DEPLOY_SOURCE_COMMIT="$source_commit" \
DEPLOY_DATE="$(date -u +%F)" \
DEPLOY_DEPLOYER="$source_address" \
DEPLOY_ADMINS_JSON="$admins_json" \
DEPLOY_TOKEN="$token" \
DEPLOY_SYMBOL="$symbol" \
DEPLOY_SCHEMA="$schema" \
DEPLOY_VERIFIED="$verified" \
DEPLOY_RELEASE="$release" \
DEPLOY_KYC_REGISTRY="$kyc_registry" \
DEPLOY_FOUNDATION="$foundation" \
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
    "version": "0.5.0",
    "kyc_gate": "required",
    "admins": json.loads(os.environ["DEPLOY_ADMINS_JSON"]),
    "token": os.environ["DEPLOY_TOKEN"],
    "token_symbol": os.environ["DEPLOY_SYMBOL"],
    "kyc_registry": os.environ["DEPLOY_KYC_REGISTRY"],
    "foundation_subject": os.environ["DEPLOY_FOUNDATION"],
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

python3 -B scripts/validate_manifests.py "deployments/$network.json"
echo "Deployed KYC-gated $name to $network: $contract_id"
echo "WASM hash: $wasm_hash"
echo "KYC registry: $kyc_registry"
echo "Foundation subject: $foundation"
echo "Build provenance verified: $verified"
echo "Recorded in deployments/$network.json. Review and commit it."
\t' read -r kyc_registry kyc_registry_verified kyc_registry_schema <<< "$registry_info"
if [ "$kyc_registry_schema" != "kyc-registry/1" ]; then
  echo "The network manifest does not identify a compatible kyc-registry/1 contract." >&2
  exit 1
fi
if [ "$network" = mainnet ] && [ "$kyc_registry_verified" != true ]; then
  echo "Mainnet treasury deployment requires a provenance-verified KYC registry build." >&2
  exit 1
fi
if [ "$network" = testnet ] && [ "$kyc_registry_verified" != true ] && [ "${ALLOW_UNVERIFIED_KYC_REGISTRY:-}" != yes ]; then
  echo "The KYC registry is not provenance-verified. Set ALLOW_UNVERIFIED_KYC_REGISTRY=yes only for controlled testnet development." >&2
  exit 1
fi

if [ -n "$wasm" ]; then
  if [ ! -f "$wasm" ]; then
    echo "WASM file not found: $wasm" >&2
    exit 1
  fi
  if ! command -v gh >/dev/null 2>&1; then
    echo "GitHub CLI is required to verify release provenance. Install gh and authenticate it." >&2
    exit 1
  fi
  release_commit="$(git rev-parse --verify "$release^{commit}" 2>/dev/null)" || {
    echo "Release tag '$release' is not present locally. Fetch the tag before deploying." >&2
    exit 1
  }
  gh attestation verify "$wasm" \
    --repo santimaxx/CaballeriaJaveBlockchain \
    --signer-workflow santimaxx/CaballeriaJaveBlockchain/.github/workflows/release.yml \
    --source-ref "refs/tags/$release"
  verified=true
  source_commit="$(git rev-parse --short "$release_commit")"
else
  if [ "$network" = mainnet ]; then
    echo "Mainnet treasury deployment requires a provenance-verified release WASM." >&2
    exit 1
  fi
  ./scripts/build.sh
  wasm=target/wasm32v1-none/release/budget_treasury.wasm
  verified=false
  source_commit="$(git rev-parse --short HEAD)"
fi

if [ ! -f "$wasm" ]; then
  echo "Budget treasury WASM not found at $wasm." >&2
  exit 1
fi
meta="$(stellar contract info meta --wasm "$wasm" 2>/dev/null)"
schema="$(printf '%s\n' "$meta" | sed -n 's/.*event_schema: //p' | tr -d '\r')"
if [ "$schema" != "proof-of-spend/1" ]; then
  echo "Expected event_schema: proof-of-spend/1 in the treasury WASM; found '${schema:-none}'." >&2
  exit 1
fi
if [ "$verified" = true ] && ! printf '%s\n' "$meta" | grep -Fq 'source_repo: github:santimaxx/CaballeriaJaveBlockchain'; then
  echo "The release WASM does not identify the expected source repository." >&2
  exit 1
fi

source_address="$(stellar keys address "$source_id" | tr -d '\r')"
wasm_hash="$(stellar contract upload --wasm "$wasm" \
  --source-account "$source_id" --network "$network" | tr -d '\r')"
admins_json="[$(printf '"%s",' "${admins[@]}" | sed 's/,$//')]"
contract_id="$(stellar contract deploy --wasm-hash "$wasm_hash" \
  --source-account "$source_id" --network "$network" \
  -- --admins "$admins_json" --token "$token" --token_symbol "$symbol" \
  --kyc_registry "$kyc_registry" --foundation_subject "$foundation" | tr -d '\r')"

DEPLOY_CONTRACT_ID="$contract_id" \
DEPLOY_WASM_HASH="$wasm_hash" \
DEPLOY_SOURCE_COMMIT="$source_commit" \
DEPLOY_DATE="$(date -u +%F)" \
DEPLOY_DEPLOYER="$source_address" \
DEPLOY_ADMINS_JSON="$admins_json" \
DEPLOY_TOKEN="$token" \
DEPLOY_SYMBOL="$symbol" \
DEPLOY_SCHEMA="$schema" \
DEPLOY_VERIFIED="$verified" \
DEPLOY_RELEASE="$release" \
DEPLOY_KYC_REGISTRY="$kyc_registry" \
DEPLOY_FOUNDATION="$foundation" \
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
    "version": "0.5.0",
    "kyc_gate": "required",
    "admins": json.loads(os.environ["DEPLOY_ADMINS_JSON"]),
    "token": os.environ["DEPLOY_TOKEN"],
    "token_symbol": os.environ["DEPLOY_SYMBOL"],
    "kyc_registry": os.environ["DEPLOY_KYC_REGISTRY"],
    "foundation_subject": os.environ["DEPLOY_FOUNDATION"],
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

python3 -B scripts/validate_manifests.py "deployments/$network.json"
echo "Deployed KYC-gated $name to $network: $contract_id"
echo "WASM hash: $wasm_hash"
echo "KYC registry: $kyc_registry"
echo "Foundation subject: $foundation"
echo "Build provenance verified: $verified"
echo "Recorded in deployments/$network.json. Review and commit it."
\t' read -r kyc_registry kyc_registry_verified kyc_registry_schema <<< "$registry_info"
if [ "$network" = mainnet ] && [ "$kyc_registry_verified" != true ]; then
  echo "Mainnet treasury deployment requires a provenance-verified KYC registry build." >&2
  exit 1
fi
if [ "$network" = testnet ] && [ "$kyc_registry_verified" != true ] && [ "${ALLOW_UNVERIFIED_KYC_REGISTRY:-}" != yes ]; then
  echo "The KYC registry is not provenance-verified. Set ALLOW_UNVERIFIED_KYC_REGISTRY=yes only for controlled testnet development." >&2
  exit 1
fi

if [ -n "$wasm" ]; then
  if [ ! -f "$wasm" ]; then
    echo "WASM file not found: $wasm" >&2
    exit 1
  fi
  if ! command -v gh >/dev/null 2>&1; then
    echo "GitHub CLI is required to verify release provenance. Install gh and authenticate it." >&2
    exit 1
  fi
  release_commit="$(git rev-parse --verify "$release^{commit}" 2>/dev/null)" || {
    echo "Release tag '$release' is not present locally. Fetch the tag before deploying." >&2
    exit 1
  }
  gh attestation verify "$wasm" \
    --repo santimaxx/CaballeriaJaveBlockchain \
    --signer-workflow santimaxx/CaballeriaJaveBlockchain/.github/workflows/release.yml \
    --source-ref "refs/tags/$release"
  verified=true
  source_commit="$(git rev-parse --short "$release_commit")"
else
  if [ "$network" = mainnet ]; then
    echo "Mainnet treasury deployment requires a provenance-verified release WASM." >&2
    exit 1
  fi
  ./scripts/build.sh
  wasm=target/wasm32v1-none/release/budget_treasury.wasm
  verified=false
  source_commit="$(git rev-parse --short HEAD)"
fi

if [ ! -f "$wasm" ]; then
  echo "Budget treasury WASM not found at $wasm." >&2
  exit 1
fi
meta="$(stellar contract info meta --wasm "$wasm" 2>/dev/null)"
schema="$(printf '%s\n' "$meta" | sed -n 's/.*event_schema: //p' | tr -d '\r')"
if [ "$schema" != "proof-of-spend/1" ]; then
  echo "Expected event_schema: proof-of-spend/1 in the treasury WASM; found '${schema:-none}'." >&2
  exit 1
fi
if [ "$verified" = true ] && ! printf '%s\n' "$meta" | grep -Fq 'source_repo: github:santimaxx/CaballeriaJaveBlockchain'; then
  echo "The release WASM does not identify the expected source repository." >&2
  exit 1
fi

source_address="$(stellar keys address "$source_id" | tr -d '\r')"
wasm_hash="$(stellar contract upload --wasm "$wasm" \
  --source-account "$source_id" --network "$network" | tr -d '\r')"
admins_json="[$(printf '"%s",' "${admins[@]}" | sed 's/,$//')]"
contract_id="$(stellar contract deploy --wasm-hash "$wasm_hash" \
  --source-account "$source_id" --network "$network" \
  -- --admins "$admins_json" --token "$token" --token_symbol "$symbol" \
  --kyc_registry "$kyc_registry" --foundation_subject "$foundation" | tr -d '\r')"

DEPLOY_CONTRACT_ID="$contract_id" \
DEPLOY_WASM_HASH="$wasm_hash" \
DEPLOY_SOURCE_COMMIT="$source_commit" \
DEPLOY_DATE="$(date -u +%F)" \
DEPLOY_DEPLOYER="$source_address" \
DEPLOY_ADMINS_JSON="$admins_json" \
DEPLOY_TOKEN="$token" \
DEPLOY_SYMBOL="$symbol" \
DEPLOY_SCHEMA="$schema" \
DEPLOY_VERIFIED="$verified" \
DEPLOY_RELEASE="$release" \
DEPLOY_KYC_REGISTRY="$kyc_registry" \
DEPLOY_FOUNDATION="$foundation" \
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
    "version": "0.5.0",
    "kyc_gate": "required",
    "admins": json.loads(os.environ["DEPLOY_ADMINS_JSON"]),
    "token": os.environ["DEPLOY_TOKEN"],
    "token_symbol": os.environ["DEPLOY_SYMBOL"],
    "kyc_registry": os.environ["DEPLOY_KYC_REGISTRY"],
    "foundation_subject": os.environ["DEPLOY_FOUNDATION"],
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

python3 -B scripts/validate_manifests.py "deployments/$network.json"
echo "Deployed KYC-gated $name to $network: $contract_id"
echo "WASM hash: $wasm_hash"
echo "KYC registry: $kyc_registry"
echo "Foundation subject: $foundation"
echo "Build provenance verified: $verified"
echo "Recorded in deployments/$network.json. Review and commit it."
