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
Five design findings are documented below for tracking before any mainnet deployment.

## Findings

| ID | Severity | Status | Finding |
|---|---|---|---|
| KR-01 | Medium | Open, planned | Single primary verifier key with no rotation path |
| KR-02 | Medium | Open, planned | No on-chain upgrade mechanism |
| KR-03 | Low | Open | Delegated verifier grant/revoke actions emit no events |
| KR-04 | Low | Documented | `get_verification` extends persistent TTL during reads |
| KR-05 | Info | Accepted | Off-chain binding between SEP-12 customer ID and Stellar address |

## Details

### KR-01: Single primary verifier key with no rotation path

`DataKey::Verifier` is written once in `__constructor` and cannot be rotated. If the primary
verifier key is lost or compromised, delegates cannot be safely re-administered without deploying
a new registry instance.

**Plan.** Add a two-step primary verifier transfer (or multisig/admin governance) before mainnet.

### KR-02: No on-chain upgrade mechanism

Unlike `budget-treasury`, `kyc-registry` does not expose an `upgrade` entrypoint. Any bug fix or
interface change requires deploying a fresh instance and migrating consumers.

**Plan.** Evaluate whether `kyc-registry` should stay immutable by design or adopt governed
upgrades with a pre-upgrade event before mainnet.

### KR-03: Delegated verifier grant/revoke actions emit no events

`set_status` publishes `VerificationUpdated`, but `grant_verifier` and `revoke_verifier` emit no
events. Indexers and auditors cannot reconstruct the history of who held verifier permissions
from events alone.

**Plan.** Emit `verifier_granted` and `verifier_revoked` events on delegation changes.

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
