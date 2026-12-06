"""Read-only bilateral donor/foundation trust check against the Soroban KYC registry.

This checks the registry's current is_verified result for donor KYC and foundation
KYB. It does not identify a person, validate the off-chain review, or submit a
transaction. Run only against a trusted registry ID and network.
"""
import argparse
import base64
import binascii
import json
import subprocess
import sys

SUBJECT_KIND = {"donor": "Kyc", "foundation": "Kyb"}
SIMULATION_SOURCE = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF"
STRKEY_ACCOUNT = 6 << 3
STRKEY_CONTRACT = 2 << 3


def validate_address(value, allowed_versions):
    try:
        raw = base64.b32decode(value)
    except (binascii.Error, ValueError):
        raise argparse.ArgumentTypeError("Expected a public Stellar address.") from None
    if (
        len(raw) != 35
        or raw[0] not in allowed_versions
        or raw[-2:] != binascii.crc_hqx(raw[:-2], 0).to_bytes(2, "little")
    ):
        raise argparse.ArgumentTypeError("Expected a valid Stellar address of the requested kind.")
    return value


def parse_boolean_result(stdout):
    """Accept only an unambiguous boolean returned by the Stellar CLI."""
    value = (stdout or "").strip()
    if value.lower() == "true":
        return True
    if value.lower() == "false":
        return False
    try:
        decoded = json.loads(value)
    except (TypeError, ValueError):
        return None
    return decoded if isinstance(decoded, bool) else None


def query_active(registry, subject, kind, network, runner=None):
    runner = subprocess.run if runner is None else runner
    command = [
        "stellar", "contract", "invoke",
        "--id", registry,
        "--network", network,
        "--source-account", SIMULATION_SOURCE,
        "--send=no",
        "--",
        "is_verified",
        "--subject", subject,
        "--kind", kind,
    ]
    try:
        result = runner(
            command, check=False, capture_output=True, text=True, timeout=30,
        )
    except FileNotFoundError:
        raise RuntimeError("Install Stellar CLI 27 and add it to PATH.") from None
    except subprocess.TimeoutExpired:
        raise RuntimeError("The read-only registry query timed out; no trust result was produced.") from None
    except OSError:
        raise RuntimeError("The Stellar CLI could not be executed; no trust result was produced.") from None
    if result.returncode != 0:
        raise RuntimeError("The registry query failed; no trust result was produced.")
    parsed = parse_boolean_result(result.stdout)
    if parsed is None:
        raise RuntimeError("The CLI returned an unrecognised result; failing closed.")
    return parsed


def main(argv=None, *, runner=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "registry",
        type=lambda value: validate_address(value, (STRKEY_CONTRACT,)),
        help="KYC registry contract C... address",
    )
    parser.add_argument(
        "--donor",
        required=True,
        type=lambda value: validate_address(value, (STRKEY_ACCOUNT, STRKEY_CONTRACT)),
        help="Donor Stellar address whose KYC record should be checked",
    )
    parser.add_argument(
        "--foundation",
        required=True,
        type=lambda value: validate_address(value, (STRKEY_ACCOUNT, STRKEY_CONTRACT)),
        help="Foundation Stellar address whose KYB record should be checked",
    )
    parser.add_argument("--network", choices=("testnet", "mainnet"), default="testnet")
    args = parser.parse_args(argv)

    if args.donor == args.foundation:
        parser.error("donor and foundation addresses must be different subjects")

    try:
        donor_active = query_active(
            args.registry, args.donor, SUBJECT_KIND["donor"], args.network, runner,
        )
        foundation_active = query_active(
            args.registry, args.foundation, SUBJECT_KIND["foundation"], args.network, runner,
        )
    except RuntimeError as error:
        print(str(error), file=sys.stderr)
        return 2

    print("Bilateral KYC/KYB trust check (read-only)")
    print(f"Donor KYC: {'ACTIVE' if donor_active else 'NOT ACTIVE'}")
    print(f"Foundation KYB: {'ACTIVE' if foundation_active else 'NOT ACTIVE'}")
    print(f"Pair result: {'BOTH ACTIVE' if donor_active and foundation_active else 'INCOMPLETE'}")
    print("Scope: active registry records only; not proof of civil identity or review quality.")
    return 0 if donor_active and foundation_active else 1


if __name__ == "__main__":
    sys.exit(main())
