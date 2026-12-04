# KYC/KYB registry

The contract stores verification decisions for Stellar addresses. Donor (`Kyc`) and
organisation (`Kyb`) decisions are independent, including when they use the same address.
The [shared client](../../packages/common/src/kyc.rs) returns `true` only for an approved
decision whose expiry ledger is strictly greater than the current ledger.

| Function | Purpose |
|---|---|
| `__constructor(verifier)` | Sets the primary verifier at deployment with that address's authorization. |
| `grant_verifier(delegate)` | Lets the primary verifier authorize a delegate. |
| `revoke_verifier(delegate)` | Removes the delegate's authority to make future updates. |
| `is_verifier(address)` | Checks whether an address can update decisions. |
| `set_status(caller, subject, kind, status, expires_at_ledger)` | Lets a verifier approve, reject, revoke or clear a decision. |
| `get_verification(subject, kind)` | Returns the stored status and expiry, defaulting to `Unverified` and `0`. |
| `is_verified(subject, kind)` | Checks whether an approval is currently valid. |

Granting and revoking a delegate emits `verifier_granted` and `verifier_revoked`
events, respectively. Repeating an existing grant or revocation is idempotent and emits no
duplicate event. Removing a delegate keeps that delegate's previous decisions in effect until
they expire or an authorized verifier updates them. A revoked, rejected or unverified record has an expiry
of `0`. The `verification_updated` event indexes the subject address and kind and carries
the new status and expiry. Customer IDs, provider credentials and identity documents stay off
the ledger.

Run `cargo test -p kyc-registry` for the authorization, expiration and integration tests. See
the [KYC/KYB guide](../../docs/kyc-kyb.md) for the off-chain verification flow.
