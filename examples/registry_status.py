"""Read a demo registry on Stellar testnet without sending a transaction."""

import argparse
import base64
import binascii
import subprocess
import sys


SUBJECT_KIND = {"donor": "Kyc", "organization": "Kyb"}
SIMULATION_SOURCE = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF"
STRKEY_ACCOUNT = 6 << 3
STRKEY_CONTRACT = 2 << 3


def validate_address(value, allowed_versions):
    try:
        raw = base64.b32decode(value)
    except (binascii.Error, ValueError):
        raise argparse.ArgumentTypeError("Expected a public Stellar address.") from None
    if (
        len(raw) != 35 or raw[0] not in allowed_versions
        or raw[-2:] != binascii.crc_hqx(raw[:-2], 0).to_bytes(2, "little")
    ):
        raise argparse.ArgumentTypeError("Expected a public Stellar address of the requested kind.")
    return value


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("registry", type=lambda value: validate_address(value, (STRKEY_CONTRACT,)))
    parser.add_argument(
        "subject", type=lambda value: validate_address(value, (STRKEY_ACCOUNT, STRKEY_CONTRACT)),
    )
    parser.add_argument("role", choices=SUBJECT_KIND)
    parser.add_argument(
        "--network",
        choices=("testnet", "mainnet"),
        default="testnet",
        help="Stellar network to query (default: testnet).",
    )
    parser.add_argument(
        "--details",
        action="store_true",
        help="Query get_verification (status and expiry ledger) instead of is_verified.",
    )
    args = parser.parse_args(argv)

    method = "get_verification" if args.details else "is_verified"
    command = [
        "stellar", "contract", "invoke", "--id", args.registry, "--network", args.network,
        "--source-account", SIMULATION_SOURCE, "--send=no", "--",
        method, "--subject", args.subject, "--kind", SUBJECT_KIND[args.role],
    ]
    try:
        return subprocess.run(command, check=False).returncode
    except FileNotFoundError:
        print("Install Stellar CLI 27 and add it to your PATH.", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
