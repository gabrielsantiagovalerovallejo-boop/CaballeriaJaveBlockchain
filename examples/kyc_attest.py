"""Synchronize a reviewed SEP-12 case to the Soroban KYC/KYB registry.

The command deliberately requires separate operator confirmations for the off-chain
customer/address binding and human review. It never writes identity data to Stellar.
"""
import argparse
import os
import subprocess
import sys

from .sep12_discovery import Sep12DiscoveryError, discover_sep12_server
from .sep12_status import StatusCheckError, customer_status
from .sep10_token import Sep10TokenError, subject_from_sep10_token

CLI_TIMEOUT_SECONDS = 30

TYPE_VARIABLES = {
    "donor": ("SEP12_DONOR_TYPE", "Kyc"),
    "organization": ("SEP12_ORGANIZATION_TYPE", "Kyb"),
}
REGISTRY_STATUSES = {
    "ACCEPTED": "Approved",
    "PROCESSING": "Unverified",
    "NEEDS_INFO": "Unverified",
    "REJECTED": "Rejected",
    "UNKNOWN": "Unverified",
}


def attest(args, *, environ=None, status_reader=customer_status, runner=subprocess.run):
    """Check SEP-12 and optionally submit an explicitly confirmed registry decision."""
    env = os.environ if environ is None else environ
    if not args.confirm_binding or not args.confirm_review:
        raise StatusCheckError("Explicit binding and human-review confirmations are required.")
    type_variable, kind = TYPE_VARIABLES[args.role]
    customer_type = env.get(type_variable, "").strip()
    token = env.get("SEP12_TOKEN", "").strip()
    if not customer_type or not token:
        raise StatusCheckError(f"Set {type_variable} and SEP12_TOKEN before attesting.")

    # Bind the reviewed on-chain subject to the wallet authenticated by SEP-10.
    # The SEP-12 provider remains responsible for validating the JWT signature.
    try:
        token_subject = subject_from_sep10_token(token)
    except Sep10TokenError as error:
        raise StatusCheckError(str(error)) from None
    if token_subject != args.subject:
        raise StatusCheckError(
            "SEP-10 authenticated account does not match the on-chain subject; no attestation is allowed."
        )

    server = args.server or discover_sep12_server(args.home_domain)
    status = status_reader(server, args.customer_id, customer_type, token)
    if status not in REGISTRY_STATUSES:
        raise StatusCheckError("SEP-12 status cannot be mapped to a registry decision.")
    registry_status = REGISTRY_STATUSES[status]
    if status == "ACCEPTED":
        if not isinstance(args.expires_at_ledger, int) or args.expires_at_ledger <= 0:
            raise StatusCheckError("An approved SEP-12 result requires a positive expiry ledger.")
        expected_expiry = args.expires_at_ledger
    else:
        expected_expiry = 0

    print(f"SEP-12 {args.role} status: {status}")
    print(f"Proposed on-chain status: {registry_status}")
    print("Reviewer confirmed customer-to-Stellar-address binding and reviewed the case outcome.")
    if not args.submit:
        print("No transaction submitted. Add --submit after reviewing the proposed status.")
        return 0

    command = [
        "stellar", "contract", "invoke",
        "--id", args.registry,
        "--network", args.network,
        "--source-account", args.source_account,
        "--send=yes",
        "--",
        "set_status",
        "--caller", args.verifier,
        "--subject", args.subject,
        "--kind", kind,
        "--status", registry_status,
        "--expires_at_ledger", str(expected_expiry),
    ]
    # SEP-10/SEP-12 credentials are not needed by the Stellar CLI subprocess.
    child_env = dict(env)
    child_env.pop("SEP12_TOKEN", None)
    child_env.pop("SEP10_SECRET_KEY", None)

    # The contract caller must be the key that authorizes the transaction.
    # Resolve the CLI alias before broadcasting to prevent signer mismatches.
    try:
        identity = runner(
            ["stellar", "keys", "address", args.source_account],
            check=False, env=child_env, capture_output=True, text=True, timeout=CLI_TIMEOUT_SECONDS,
        )
    except FileNotFoundError:
        print("Install Stellar CLI 27 and add it to your PATH.", file=sys.stderr)
        return 1
    except subprocess.TimeoutExpired:
        print("Stellar CLI signer lookup timed out; no transaction was submitted.", file=sys.stderr)
        return 1
    except OSError:
        print("Stellar CLI signer lookup could not run; no transaction was submitted.", file=sys.stderr)
        return 1
    resolved_address = (identity.stdout or "").strip().splitlines()
    if identity.returncode != 0 or not resolved_address or resolved_address[-1].strip() != args.verifier:
        print("The --source-account key does not match the --verifier address; no transaction was submitted.", file=sys.stderr)
        return 2

    # Fail before broadcasting when the configured verifier has no active
    # permission in this registry.
    authorization_check = [
        "stellar", "contract", "invoke",
        "--id", args.registry,
        "--network", args.network,
        "--source-account", args.source_account,
        "--send=no",
        "--",
        "is_verifier",
        "--address", args.verifier,
    ]
    try:
        authorized = runner(
            authorization_check, check=False, env=child_env,
            capture_output=True, text=True, timeout=CLI_TIMEOUT_SECONDS,
        )
    except FileNotFoundError:
        print("Install Stellar CLI 27 and add it to your PATH.", file=sys.stderr)
        return 1
    except subprocess.TimeoutExpired:
        print("Verifier permission check timed out; no transaction was submitted.", file=sys.stderr)
        return 2
    except OSError:
        print("Verifier permission check could not run; no transaction was submitted.", file=sys.stderr)
        return 2
    authorization_lines = (authorized.stdout or "").strip().lower().splitlines()
    if authorized.returncode != 0 or not authorization_lines or authorization_lines[-1].strip() != "true":
        print("The configured verifier is not authorized by this registry; no transaction was submitted.", file=sys.stderr)
        return 2

    try:
        result = runner(command, check=False, env=child_env, timeout=CLI_TIMEOUT_SECONDS)
    except FileNotFoundError:
        print("Install Stellar CLI 27 and add it to your PATH.", file=sys.stderr)
        return 1
    except subprocess.TimeoutExpired:
        print("Registry submission timed out; the ledger outcome is unknown. Query has_record before retrying.", file=sys.stderr)
        return 3
    except OSError:
        print("Stellar CLI could not submit the registry transaction.", file=sys.stderr)
        return 1
    if result.returncode != 0:
        print("The KYC/KYB registry transaction failed; reconcile the case before retrying.", file=sys.stderr)
        return result.returncode

    # Read the exact status and expiry back from Soroban. A boolean
    # is_verified query cannot distinguish Rejected, Revoked and Unverified.
    readback = [
        "stellar", "contract", "invoke",
        "--id", args.registry,
        "--network", args.network,
        "--source-account", args.source_account,
        "--send=no",
        "--",
        "has_record",
        "--subject", args.subject,
        "--kind", kind,
        "--status", registry_status,
        "--expires_at_ledger", str(expected_expiry),
    ]
    try:
        checked = runner(readback, check=False, env=child_env, capture_output=True, text=True, timeout=CLI_TIMEOUT_SECONDS)
    except FileNotFoundError:
        print("Registry transaction was submitted, but read-back could not run; reconcile manually.", file=sys.stderr)
        return 3
    except (subprocess.TimeoutExpired, OSError):
        print("Registry transaction was submitted, but read-back timed out or could not run; reconcile manually.", file=sys.stderr)
        return 3
    lines = (checked.stdout or "").strip().lower().splitlines()
    if checked.returncode != 0 or not lines or lines[-1].strip() != "true":
        print("Registry transaction was submitted, but exact status/expiry read-back did not match the reviewed decision.", file=sys.stderr)
        return 3

    if status == "ACCEPTED":
        active_check = [
            "stellar", "contract", "invoke",
            "--id", args.registry,
            "--network", args.network,
            "--source-account", args.source_account,
            "--send=no",
            "--",
            "is_verified",
            "--subject", args.subject,
            "--kind", kind,
        ]
        try:
            active = runner(
                active_check, check=False, env=child_env,
                capture_output=True, text=True, timeout=CLI_TIMEOUT_SECONDS,
            )
        except FileNotFoundError:
            print("Registry record matches, but active-approval read-back could not run.", file=sys.stderr)
            return 3
        except (subprocess.TimeoutExpired, OSError):
            print("Registry record matches, but active-approval read-back timed out or could not run.", file=sys.stderr)
            return 3
        active_lines = (active.stdout or "").strip().lower().splitlines()
        if active.returncode != 0 or not active_lines or active_lines[-1].strip() != "true":
            print("Registry record matches, but the approval is not currently active (expiry or storage TTL).", file=sys.stderr)
            return 3

    print(f"Registry status {registry_status} with expiry ledger {expected_expiry} confirmed by read-only Soroban queries.")
    return 0


def positive_ledger(value):
    try:
        parsed = int(value)
    except ValueError:
        raise argparse.ArgumentTypeError("expiry ledger must be a positive integer") from None
    if parsed <= 0:
        raise argparse.ArgumentTypeError("expiry ledger must be a positive integer")
    return parsed


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("role", choices=TYPE_VARIABLES)
    endpoint = parser.add_mutually_exclusive_group(required=True)
    endpoint.add_argument("--server", help="Trusted SEP-12 HTTPS base URL")
    endpoint.add_argument("--home-domain", help="Discover KYC_SERVER from the anchor stellar.toml (SEP-1)")
    parser.add_argument("--customer-id", required=True, help="Provider customer ID; never written on-chain")
    parser.add_argument("--registry", required=True, help="KYC registry contract ID")
    parser.add_argument("--subject", required=True, help="Stellar address bound to the reviewed case")
    parser.add_argument("--verifier", required=True, help="Authorised verifier G... address")
    parser.add_argument("--source-account", required=True, help="Stellar CLI signer identity alias")
    parser.add_argument("--expires-at-ledger", type=positive_ledger, help="Required only when the provider returns ACCEPTED")
    parser.add_argument("--network", choices=("testnet", "mainnet"), default="testnet")
    parser.add_argument(
        "--confirm-binding", action="store_true", required=True,
        help="Confirm the provider customer is bound to --subject off-chain.",
    )
    parser.add_argument(
        "--confirm-review", action="store_true", required=True,
        help="Confirm a human reviewer reviewed the provider result and selected the on-chain decision.",
    )
    parser.add_argument(
        "--submit", action="store_true",
        help="Broadcast the reviewed SEP-12 decision (approval, rejection or unverified).",
    )
    args = parser.parse_args(argv)
    try:
        return attest(args)
    except (StatusCheckError, Sep12DiscoveryError, ValueError) as error:
        print(str(error), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
