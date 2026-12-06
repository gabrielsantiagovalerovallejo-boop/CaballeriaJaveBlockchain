#!/usr/bin/env python3
"""Validate Stellar deployment manifests in deployments/*.json."""

from __future__ import annotations

import base64
import binascii
import json
import re
import sys
from datetime import date
from pathlib import Path

STRKEY_ACCOUNT = 6 << 3
STRKEY_CONTRACT = 2 << 3
SHA256_HEX_RE = re.compile(r"^[0-9a-f]{64}$")
REPO_ROOT = Path(__file__).resolve().parent.parent


def is_valid_strkey(value: object, allowed_versions: tuple[int, ...]) -> bool:
    """Return True if value is a valid Stellar StrKey with matching version byte and CRC-16."""
    if not isinstance(value, str) or len(value) != 56:
        return False
    try:
        raw = base64.b32decode(value, casefold=False)
    except (binascii.Error, ValueError):
        return False
    if len(raw) != 35 or raw[0] not in allowed_versions:
        return False
    expected_crc = binascii.crc_hqx(raw[:-2], 0).to_bytes(2, "little")
    return raw[-2:] == expected_crc


def is_valid_iso_date(value: object) -> bool:
    if not isinstance(value, str) or len(value) != 10:
        return False
    try:
        date.fromisoformat(value)
    except ValueError:
        return False
    return True


def validate_entry(label: str, entry: object, *, is_retired: bool = False) -> list[str]:
    errors: list[str] = []
    if not isinstance(entry, dict):
        return [f"{label}: expected a JSON object"]

    contract_id = entry.get("contract_id")
    wasm_hash = entry.get("wasm_hash")
    deployed_at = entry.get("deployed_at")

    if contract_id is not None and not is_valid_strkey(contract_id, (STRKEY_CONTRACT,)):
        errors.append(f"{label}: invalid contract_id {contract_id!r}")

    if wasm_hash is not None and (not isinstance(wasm_hash, str) or not SHA256_HEX_RE.match(wasm_hash)):
        errors.append(f"{label}: wasm_hash must be a 64-character lowercase hex SHA-256")

    if deployed_at is not None and not is_valid_iso_date(deployed_at):
        errors.append(f"{label}: deployed_at must be an ISO date (YYYY-MM-DD)")

    if contract_id is not None and not is_retired:
        for required in ("wasm_hash", "source_commit", "deployed_at"):
            if not entry.get(required):
                errors.append(f"{label}: active contract missing required field {required!r}")

    deployer = entry.get("deployer")
    if deployer is not None and not is_valid_strkey(deployer, (STRKEY_ACCOUNT,)):
        errors.append(f"{label}: invalid deployer account address {deployer!r}")

    primary_verifier = entry.get("primary_verifier")
    if primary_verifier is not None and not is_valid_strkey(primary_verifier, (STRKEY_ACCOUNT,)):
        errors.append(f"{label}: invalid primary_verifier account address {primary_verifier!r}")
    if label.endswith("contracts.kyc-registry") and contract_id is not None and primary_verifier is None:
        errors.append(f"{label}: active KYC registry missing required field 'primary_verifier'")

    if label.endswith("contracts.kyc-registry") and contract_id is not None:
        if entry.get("event_schema") != "kyc-registry/1":
            errors.append(f"{label}: active KYC registry must declare event_schema 'kyc-registry/1'")

    if label.endswith("contracts.budget-treasury"):
        gate = entry.get("kyc_gate")
        version = entry.get("version")
        version_match = re.match(r"^(\d+)\.(\d+)\.(\d+)", version) if isinstance(version, str) else None
        version_tuple = tuple(int(part) for part in version_match.groups()) if version_match else None
        requires_gate = gate == "required" or (version_tuple is not None and version_tuple >= (0, 5, 0))
        if gate not in (None, "required", "not_enforced_legacy_demo"):
            errors.append(f"{label}: kyc_gate must be 'required' or 'not_enforced_legacy_demo'")
        if requires_gate:
            if gate != "required":
                errors.append(f"{label}: budget-treasury v0.5.0+ must declare kyc_gate='required'")
            registry = entry.get("kyc_registry")
            foundation = entry.get("foundation_subject")
            if not is_valid_strkey(registry, (STRKEY_CONTRACT,)):
                errors.append(f"{label}: KYC-gated treasury requires a valid kyc_registry contract address")
            if not is_valid_strkey(foundation, (STRKEY_ACCOUNT,)):
                errors.append(f"{label}: KYC-gated treasury requires a valid foundation_subject account address")
        elif gate == "not_enforced_legacy_demo" and (entry.get("kyc_registry") or entry.get("foundation_subject")):
            errors.append(f"{label}: legacy demo gate marker cannot include active KYC gate bindings")

    admins = entry.get("admins")
    if admins is not None:
        if not isinstance(admins, list) or len(admins) < 2:
            errors.append(f"{label}: admins must contain at least two distinct addresses")
        else:
            invalid = [a for a in admins if not is_valid_strkey(a, (STRKEY_ACCOUNT, STRKEY_CONTRACT))]
            if invalid:
                errors.append(f"{label}: invalid admin address(es): {invalid!r}")
            if len(set(admins)) < 2:
                errors.append(f"{label}: admins must contain at least two distinct addresses")

    if not is_retired:
        token = entry.get("token")
        if token is not None and not is_valid_strkey(token, (STRKEY_CONTRACT,)):
            errors.append(f"{label}: invalid token contract address {token!r}")

    if entry.get("build_verified") is True and not entry.get("release"):
        errors.append(f"{label}: build_verified is true but release tag is missing")

    superseded_by = entry.get("superseded_by")
    if superseded_by is not None and not is_valid_strkey(superseded_by, (STRKEY_CONTRACT,)):
        errors.append(f"{label}: invalid superseded_by contract address {superseded_by!r}")

    return errors


def validate_manifest(data: object, source: str = "<manifest>") -> list[str]:
    errors: list[str] = []
    if not isinstance(data, dict):
        return [f"{source}: root must be a JSON object"]

    for field in ("network", "network_passphrase", "contracts"):
        if field not in data:
            errors.append(f"{source}: missing required top-level field {field!r}")

    if data.get("network") not in ("testnet", "mainnet"):
        errors.append(f"{source}: network must be 'testnet' or 'mainnet'")

    contracts = data.get("contracts")
    if not isinstance(contracts, dict):
        errors.append(f"{source}: 'contracts' must be a JSON object")
    else:
        for name, entry in contracts.items():
            errors.extend(validate_entry(f"{source}:contracts.{name}", entry, is_retired=False))

    retired = data.get("retired")
    if retired is not None:
        if not isinstance(retired, dict):
            errors.append(f"{source}: 'retired' must be a JSON object")
        else:
            for name, entry in retired.items():
                errors.extend(validate_entry(f"{source}:retired.{name}", entry, is_retired=True))

    return errors


def validate_file(path: Path) -> list[str]:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        return [f"{path}: failed to read JSON ({exc})"]
    return validate_manifest(data, source=str(path))


def main(argv: list[str] | None = None) -> int:
    paths = [Path(arg) for arg in (argv if argv is not None else sys.argv[1:])]
    if not paths:
        paths = sorted((REPO_ROOT / "deployments").glob("*.json"))

    if not paths:
        print("No deployment manifest files found.", file=sys.stderr)
        return 1

    all_errors: list[str] = []
    for path in paths:
        all_errors.extend(validate_file(path))

    if all_errors:
        for err in all_errors:
            print(f"ERROR: {err}", file=sys.stderr)
        return 1

    print(f"Validated {len(paths)} deployment manifest(s) successfully.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
