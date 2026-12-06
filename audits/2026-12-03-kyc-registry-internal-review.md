# Internal review: kyc-registry

| | |
|---|---|
| **Date** | 2026-12-03 |
| **Scope** | `contracts/kyc-registry`, `packages/common/src/kyc.rs`, `examples/registry_status.py`, `examples/sep12_status.py` |
| **Type** | Internal code and architecture review. Not an independent audit. |

## Summary

`kyc-registry` enforces its core privacy and authorization invariants: only a Stellar address,
`SubjectKind` (`Kyc` or `Kyb`), `VerificationStatus` and `expires_at_ledger` are stored on chain,
with no PII or provider credentials. Authorization requires `verifier.require_auth()` at
construction and checks primary or active delegated verifier signatures on every status update.
Five design findings are documented below; the resolved items reflect the current `main` implementation, not an independent security audit.

## Findings

| ID | Severity | Status | Finding |
|---|---|---|---|
| KR-01 | Medium | Resolved in `main` | Single primary verifier key with no rotation path |
| KR-02 | Medium | Open, planned | No on-chain upgrade mechanism |
| KR-03 | Low | Resolved in `main` | Delegated verifier grant/revoke actions emit no events |
| KR-04 | Low | Documented | `get_verification` extends persistent TTL during reads |
| KR-05 | Info | Accepted | Off-chain binding between SEP-12 customer ID and Stellar address |
| KR-06 | Medium | Resolved in `main` | Revocation helper checked the inverse of the exact-record read-back result |

## Details

### KR-01: Single primary verifier key with no rotation path

`DataKey::Verifier` is written once in `__constructor` and cannot be rotated. If the primary
verifier key is lost or compromised, delegates cannot be safely re-administered without deploying
a new registry instance.

**Resolved.** The current primary proposes a successor, and only that exact address can accept with its own authorization. Until acceptance, the current primary remains authoritative. Proposal, acceptance and primary-authorized cancellation are emitted as indexed events. A cancelled successor cannot later accept; repeated cancellation is a no-op. Regression tests cover unauthorized proposals and cancellations, non-pending acceptors, missing signatures, successful rotation and event topics.

### KR-02: No on-chain upgrade mechanism

Unlike `budget-treasury`, `kyc-registry` does not expose an `upgrade` entrypoint. Any bug fix or
interface change requires deploying a fresh instance and migrating consumers.

**Plan.** Evaluate whether `kyc-registry` should stay immutable by design or adopt governed
upgrades with a pre-upgrade event before mainnet.

### KR-03: Delegated verifier grant/revoke actions emit no events

**Resolved.** `grant_verifier` now emits `verifier_granted` when a delegate is newly
authorized, and `revoke_verifier` emits `verifier_revoked` when an active delegate is removed.
Both events index the delegate address. Repeated grants and revocations emit no duplicate
events. The contract tests assert the event topics and idempotent behavior; the event catalog
is maintained in [`docs/events.md`](../docs/events.md).

This closes the event-history gap for permission changes going forward; it does not retroactively
reconstruct delegation changes made before the new events were deployed.

### KR-04: `get_verification` extends persistent TTL during reads

`get_verification` calls `ttl::extend_persistent(&env, &key)` when a record exists. In pure
read-only simulations (`--send=no`) this has no ledger effect, while cross-contract calls during
write transactions pay to extend the queried record's lifetime. Documented in
[`docs/storage-and-ttl.md`](../docs/storage-and-ttl.md).

### KR-05: Off-chain binding between SEP-12 customer ID and Stellar address

`examples/sep12_status.py` checks an anchor's SEP-12 status by customer ID or SEP-10 token,
while `kyc-registry` keys records by Stellar `Address`. Linking the two remains the verifier's
off-chain responsibility, by design, to keep PII off the ledger (see
[ADR 0004](../docs/adr/0004-kyc-kyb-verification-registry.md)).


### KR-06: Revocation helper checked the inverse of the exact-record read-back result

The revocation helper submitted `Revoked` with expiry `0`, then incorrectly expected `has_record` to return `false`. That query returns `true` when the exact stored status and expiry match; only `is_verified` should return `false` for a revoked record. This caused a successful revocation to be reported as unconfirmed.

**Resolved.** `examples/kyc_revoke.py` now requires `has_record == true` for the exact `Revoked`/zero-expiry record and separately requires `is_verified == false`. The regression tests cover successful exact read-back, a mismatching record and a contradictory active-state response. This review note records the code-level correction; the Python test suite still needs to be executed in CI or a local environment.
