"""Revoke an on-chain KYC/KYB approval after a reviewed lifecycle decision."""

import argparse
import os
import subprocess
import sys

CLI_TIMEOUT_SECONDS = 30

TYPE_KINDS = {"donor": "Kyc", "organization": "Kyb"}


def revoke(args, *, environ=None, runner=subprocess.run):
    """Write Revoked for one subject/kind after signer and permission preflight."""
    if not args.confirm_binding or not args.confirm_revocation:
        print("Explicit address-binding and revocation confirmations are required.", file=sys.stderr)
        return 2
    child_env = dict(os.environ if environ is None else environ)
    child_env.pop("SEP12_TOKEN", None)
    child_env.pop("SEP10_SECRET_KEY", None)

    try:
        identity = runner(
            ["stellar", "keys", "address", args.source_account],
            check=False, env=child_env, capture_output=True, text=True, timeout=CLI_TIMEOUT_SECONDS,
        )
    except FileNotFoundError:
        print("Install Stellar CLI 27 and add it to your PATH.", file=sys.stderr)
        return 1
    except subprocess.TimeoutExpired:
        print("Stellar CLI signer lookup timed out; no revocation was submitted.", file=sys.stderr)
        return 1
    except OSError:
        print("Stellar CLI signer lookup could not run; no revocation was submitted.", file=sys.stderr)
        return 1
    addresses = (identity.stdout or "").strip().splitlines()
    if identity.returncode != 0 or not addresses or addresses[-1].strip() != args.verifier:
        print("The --source-account key does not match --verifier; no transaction was submitted.", file=sys.stderr)
        return 2

    base = [
        "stellar", "contract", "invoke",
        "--id", args.registry,
        "--network", args.network,
        "--source-account", args.source_account,
    ]
    try:
        authorized = runner(
            base + ["--send=no", "--", "is_verifier", "--address", args.verifier],
            check=False, env=child_env, capture_output=True, text=True, timeout=CLI_TIMEOUT_SECONDS,
        )
    except FileNotFoundError:
        print("Install Stellar CLI 27 and add it to your PATH.", file=sys.stderr)
        return 1
    except subprocess.TimeoutExpired:
        print("Verifier permission check timed out; no revocation was submitted.", file=sys.stderr)
        return 2
    except OSError:
        print("Verifier permission check could not run; no revocation was submitted.", file=sys.stderr)
        return 2
    lines = (authorized.stdout or "").strip().lower().splitlines()
    if authorized.returncode != 0 or not lines or lines[-1].strip() != "true":
        print("The configured verifier is not authorized by this registry; no transaction was submitted.", file=sys.stderr)
        return 2

    command = base + [
        "--send=yes", "--",
        "set_status",
        "--caller", args.verifier,
        "--subject", args.subject,
        "--kind", TYPE_KINDS[args.role],
        "--status", "Revoked",
        "--expires_at_ledger", "0",
    ]
    try:
        result = runner(command, check=False, env=child_env, timeout=CLI_TIMEOUT_SECONDS)
    except FileNotFoundError:
        print("Install Stellar CLI 27 and add it to your PATH.", file=sys.stderr)
        return 1
    except subprocess.TimeoutExpired:
        print("Revocation submission timed out; the ledger outcome is unknown. Query has_record before retrying.", file=sys.stderr)
        return 3
    except OSError:
        print("Stellar CLI could not submit the revocation transaction.", file=sys.stderr)
        return 1
    if result.returncode != 0:
        print("The KYC/KYB revocation transaction failed; reconcile the case before retrying.", file=sys.stderr)
        return result.returncode

    try:
        checked = runner(
            base + [
                "--send=no", "--", "has_record",
                "--subject", args.subject,
                "--kind", TYPE_KINDS[args.role],
                "--status", "Revoked",
                "--expires_at_ledger", "0",
            ],
            check=False, env=child_env, capture_output=True, text=True, timeout=CLI_TIMEOUT_SECONDS,
        )
    except FileNotFoundError:
        print("Revocation was submitted, but read-back could not run; reconcile manually.", file=sys.stderr)
        return 3
    except (subprocess.TimeoutExpired, OSError):
        print("Revocation was submitted, but read-back timed out or could not run; reconcile manually.", file=sys.stderr)
        return 3
    lines = (checked.stdout or "").strip().lower().splitlines()
    if checked.returncode != 0 or not lines or lines[-1].strip() != "true":
        print("Revocation was submitted, but exact Revoked status/expiry read-back did not match.", file=sys.stderr)
        return 3
    try:
        inactive_check = runner(
            base + [
                "--send=no", "--", "is_verified",
                "--subject", args.subject,
                "--kind", TYPE_KINDS[args.role],
            ],
            check=False, env=child_env, capture_output=True, text=True, timeout=CLI_TIMEOUT_SECONDS,
        )
    except FileNotFoundError:
        print("Revocation record matches, but active-state read-back could not run; reconcile manually.", file=sys.stderr)
        return 3
    except (subprocess.TimeoutExpired, OSError):
        print("Revocation record matches, but active-state read-back timed out or could not run; reconcile manually.", file=sys.stderr)
        return 3
    inactive_lines = (inactive_check.stdout or "").strip().lower().splitlines()
    if inactive_check.returncode != 0 or not inactive_lines or inactive_lines[-1].strip() != "false":
        print("Revocation record matches, but the registry still reports the subject as verified.", file=sys.stderr)
        return 3

    print(f"{args.role} registry revocation confirmed by exact status and inactive-state read-back.")
    return 0


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("role", choices=TYPE_KINDS)
    parser.add_argument("--registry", required=True)
    parser.add_argument("--subject", required=True, help="Stellar address bound to the reviewed case")
    parser.add_argument("--verifier", required=True, help="Authorised verifier G... address")
    parser.add_argument("--source-account", required=True, help="Stellar CLI signer identity alias")
    parser.add_argument("--network", choices=("testnet", "mainnet"), default="testnet")
    parser.add_argument(
        "--confirm-binding", action="store_true", required=True,
        help="Confirm the subject address matches the protected case record.",
    )
    parser.add_argument(
        "--confirm-revocation", action="store_true", required=True,
        help="Confirm the reviewer authorised revocation of this KYC/KYB approval.",
    )
    return revoke(parser.parse_args(argv))


if __name__ == "__main__":
    sys.exit(main())
