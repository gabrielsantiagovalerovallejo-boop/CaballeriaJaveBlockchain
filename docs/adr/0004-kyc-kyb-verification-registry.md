# 4. On-chain KYC/KYB verification registry with off-chain SEP-12 checks

- **Status:** Accepted
- **Date:** 2026-12-03
- **Related:** [ADR 0003](0003-members-sign-proof-of-spend.md), [KYC/KYB guide](../kyc-kyb.md), [kyc-registry README](../../contracts/kyc-registry/README.md)

## Context

[ADR 0003](0003-members-sign-proof-of-spend.md) records budget execution under Stellar addresses,
leaving identity binding off the ledger. Funders, oversight bodies and partner anchors still need
a way to check whether a donor (`Kyc`) or organisation (`Kyb`) address has passed verification
without storing personal data, identity documents or provider credentials on chain.

Stellar anchors expose customer verification status through SEP-12, but smart contracts cannot
call external HTTP endpoints directly, and different roles (donor vs. organisation) require
independent verification lifecycles and expiry times.

## Decision

1. **Separate on-chain status from off-chain identity data.** `contracts/kyc-registry` stores only
   a Stellar `Address`, a `SubjectKind` (`Kyc` or `Kyb`), a `VerificationStatus` (`Unverified`,
   `Approved`, `Rejected`, `Revoked`) and an `expires_at_ledger` sequence number. Customer IDs,
   provider tokens and identity documents never touch the ledger.
2. **Primary verifier with revocable delegates and controlled rotation.** The primary verifier is set in `__constructor`
   with its own authorization and may grant or revoke delegated verifier addresses stored in
   persistent storage. A primary-key rotation requires the current primary to propose a successor
   and that exact successor to accept with its own signature. The current primary can cancel a
   pending transfer; until acceptance, it remains authoritative. Existing delegates remain active
   across rotation. Revoking a delegate stops future updates without invalidating prior active
   decisions until they expire or are updated.
3. **Ledger-based expiration.** `is_verified` returns `true` only when `status == Approved` and
   `env.ledger().sequence() < expires_at_ledger`. Non-approved states always store expiry `0`.
4. **Shared client interface.** `packages/common/src/kyc.rs` exposes `KycRegistryInterface` and
   `SubjectKind` so other contracts can query verification status through a stable trait without
   coupling to `kyc-registry` internals.
5. **Off-chain SEP-10/SEP-12 and registry clients.** `examples/sep10_auth.py` discovers the
   anchor's SEP-10 endpoint and signing key, validates and signs its challenge for a controlled
   local test account, and exchanges it for a short-lived JWT. `examples/sep12_status.py` uses
   that Bearer token to read donor or organisation status. `examples/registry_status.py` queries
   the deployed registry without signing. Production browser wallets must sign SEP-10 challenges
   client-side; the CLI seed-based helper is for controlled testnet use only.

## Consequences

- Contracts and auditors can verify whether an address is currently approved for `Kyc` or `Kyb`
  in a single read, with every status change emitted via `verification_updated`.
- No personally identifiable information (PII) is written to Stellar.
- Linking a SEP-12 customer ID to a Stellar address remains an off-chain responsibility of an
  authorised verifier.
- Primary-verifier rotation is implemented as an auditable propose/accept handshake with a
  primary-authorized cancellation path. Contract upgrades remain unsupported and require a
  separate immutability-versus-governance decision before mainnet deployment.
