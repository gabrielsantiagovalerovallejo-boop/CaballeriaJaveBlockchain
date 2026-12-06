# KYC/KYB registry

The contract stores verification decisions for Stellar addresses. Donor (`Kyc`) and
organisation (`Kyb`) decisions are independent, including when they use the same address.
The [shared client](../../packages/common/src/kyc.rs) returns `true` only for an approved
decision whose expiry ledger is strictly greater than the current ledger.

| Function | Purpose |
|---|---|
| `__constructor(verifier)` | Sets the primary verifier at deployment with that address's authorization. |
| `propose_primary_verifier(caller, proposed)` | Starts a primary-verifier transfer; the current primary must authorize it. |
| `accept_primary_verifier(proposed)` | Completes a pending transfer; only the proposed verifier can authorize acceptance. |
| `cancel_primary_verifier_transfer(caller)` | Cancels a pending transfer; only the current primary can authorize cancellation. |
| `grant_verifier(delegate)` | Lets the primary verifier authorize a delegate. |
| `revoke_verifier(delegate)` | Removes the delegate's authority to make future updates. |
| `is_verifier(address)` | Checks whether an address can update decisions. |
| `set_status(caller, subject, kind, status, expires_at_ledger)` | Lets a verifier approve, reject, revoke or clear a decision. |
| `get_verification(subject, kind)` | Returns the stored status and expiry, defaulting to `Unverified` and `0`. |
| `has_record(subject, kind, status, expires_at_ledger)` | Confirms an exact stored status/expiry pair for reliable audit read-back. |
| `is_verified(subject, kind)` | Checks whether an approval is currently valid. |
| `is_pair_verified(donor, foundation)` | Checks donor KYC and foundation KYB in one invocation and one ledger snapshot. |

Primary-verifier rotation is a two-step handshake: the current primary proposes a successor, and that exact address must sign the acceptance. Until acceptance, the current primary remains authoritative. Proposal, acceptance and cancellation emit `primary_verifier_transfer_proposed`, `primary_verifier_transfer_accepted` and `primary_verifier_transfer_cancelled` events. The current primary can cancel a pending handoff; cancelling when none exists is an idempotent no-op. Replacing a pending successor emits a cancellation event for the superseded address before the new proposal; repeating the same pending proposal is an idempotent no-op. Existing delegates remain active across rotation; the new primary can manage them after acceptance.

Approved records must expire before the shared persistent-storage TTL horizon (`ttl::BUMP_TO`, currently 120 days in ledgers). This prevents a record from being archived by storage TTL before its advertised approval expiry when no consumer reads it. Choose a shorter risk-based review period when appropriate; renewals require a new reviewed attestation.

Granting and revoking a delegate emits `verifier_granted` and `verifier_revoked`
events, respectively. Repeating an existing grant or revocation is idempotent and emits no
duplicate event. Removing a delegate keeps that delegate's previous decisions in effect until
they expire or an authorized verifier updates them. A revoked, rejected or unverified record has an expiry
of `0`. The `verification_updated` event indexes the subject address, kind and authorising
verifier address, and carries the new status and expiry. Donors and organisations can
attribute each decision to the verifier key that signed it. Customer IDs, provider credentials and identity documents stay off
the ledger.

The contract declares `event_schema: kyc-registry/1` in WASM metadata. CI checks this declaration, and the release workflow builds and attests the registry WASM alongside `budget-treasury`. Deploy the matching release asset with `scripts/deploy-kyc-registry.sh --wasm <asset> --release <tag>`; the helper verifies GitHub Actions provenance for the exact version tag before upload. Local builds remain supported for development but are recorded as `build_verified: false`.

Run `cargo test -p kyc-registry` for the authorization, expiration and integration tests. See
the [KYC/KYB guide](../../docs/kyc-kyb.md) for the off-chain verification flow.
