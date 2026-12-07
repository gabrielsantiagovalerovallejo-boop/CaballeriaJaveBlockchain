# PACTO — Matriz de evaluación del reto KYC/KYB

**Proyecto:** PACTO · **Equipo:** Juanda y Santi · **Track:** KYC/KYB · **Red:** Stellar Testnet

Consulta primero la [visión integral de PACTO](pacto-project-overview.md), el [README principal](../README.md) y la [guía de entrega](../SUBMISSION.md).

Esta matriz evalúa la respuesta de PACTO al reto KYC/KYB. Distingue
repository evidence from proof that must be produced in a live demonstration.
A helper, unit test or offline fixture is not evidence of a successful
provider-backed KYC/KYB decision.

## 1. Live end-to-end demonstration — 30%

**Public browser evidence**

The [production demo](https://caballeriajaveblockchain-santimaxx.vercel.app) is a read-only Testnet client. It refreshes the registry pair every 10 seconds, displays the latest ledger and local/UTC timing, checks the six curated historical status transactions by decoding their XDR, and allows evaluators to query another public Stellar address. These interface capabilities make the registry behavior easier to inspect; they do not replace the provider-backed SEP-10/SEP-12 evidence or prove a funding transaction.

**Implementation available**

- SEP-10 authentication with anchor discovery, server-signature and challenge
  validation, local signer authentication, and short-lived JWT exchange.
- SEP-1 discovery of `KYC_SERVER`, falling back to `TRANSFER_SERVER`.
- SEP-12 donor and organisation customer submission, status polling,
  `NEEDS_INFO` field discovery, and optional binary-document upload.
- Human-confirmed status synchronization to Soroban, followed by a read-only
  on-chain verification query.
- Separate offline fixtures for accepted, processing, needs-info, rejected,
  unknown-provider-status and provider-unavailable outcomes.

**Evidence still required for the live score**

1. Use an actual approved test anchor and its published donor and KYB types.
2. Authenticate two controlled test accounts; submit a fictional donor profile
   and a fictional foundation profile through the provider.
3. Show the real provider customer IDs are kept off-chain, then poll both
   profiles and show the provider's actual statuses.
4. Demonstrate at least one non-accepted state and, if the provider supports it,
   a `NEEDS_INFO` round trip by submitting the exact requested fields.
5. Use the active registry deployment recorded in deployments/testnet.json; attest
   donor KYC and foundation KYB only after the reviewer confirms each
   identity/address binding and case outcome. The current deployed WASM records
   remain build_verified: false and have no SEP-55 release attestation.
6. Show transaction hashes, `verification_updated` events, signer attribution,
   and read-only registry queries. Revoke one approval and show that the other
   subject kind remains independent.

The offline demo is a fallback only. It does not contact an anchor, issue a
JWT, upload a customer, or create an on-chain record.

## 2. SEP-10 / SEP-12 correctness — 25%

| Requirement | Repository evidence |
|---|---|
| SEP-1 service discovery | `examples/sep12_discovery.py` |
| SEP-10 challenge and JWT | `examples/sep10_auth.py` |
| SEP-12 customer create/update | `examples/sep12_submit.py` |
| SEP-12 status query | `examples/sep12_status.py` |
| Missing-field schema and `NEEDS_INFO` | `examples/sep12_requirements.py` |
| Binary evidence upload and file references | `examples/sep12_files.py` |
| Uploaded evidence metadata reconciliation | `examples/sep12_files_list.py` |
| Authenticated customer-data deletion | `examples/sep12_delete.py` |
| KYC/KYB status-to-registry mapping and exact status/expiry read-back | `examples/kyc_attest.py`, `has_record` Soroban query |
| Wallet-to-case subject binding | `examples/sep10_token.py` checks the unexpired SEP-10 JWT `sub` against the exact on-chain `--subject`; the anchor validates the JWT signature during SEP-12 |
| Reviewed KYC/KYB revocation | `examples/kyc_revoke.py` |

Anchor-specific field names, accepted customer types, optional endpoints,
document constraints and business rules must come from the chosen provider.
SEP-12 does not standardize donor/foundation type names.

## 3. Privacy and security — 20%

Implemented controls include HTTPS-only provider URLs, disabled redirects,
bounded request/response sizes, short network timeouts, strict JSON parsing,
file-type signature and response-metadata checks, authenticated SEP-12 customer
erasure requests, and generic provider errors that do not echo response bodies. Registry attestation and revocation CLI calls are now bounded by explicit timeouts; if a broadcast times out, the helper reports an unknown ledger outcome and requires read-only reconciliation before retrying. The examples avoid printing customer fields, document bytes,
JWTs or secret seeds. CI also runs Gitleaks against repository history to detect accidentally committed credentials; any discovered live credential must still be revoked or rotated. The registry stores only the Stellar subject address,
KYC/KYB kind, status and expiry; provider IDs and identity evidence remain
off-chain.

A successful SEP-12 deletion response confirms provider acceptance, not proof
that backups or separately controlled systems have erased every copy. The
operator must still use fictional demo data, a dedicated testnet key,
restricted local files or a secret manager, and an approved case-management
system. A production application must use a non-custodial wallet signing
experience rather than collecting a donor's secret seed.

## 4. Donor and foundation trust — 15%

The registry separates KYC from KYB, requires verifier authorisation and
transaction signatures, supports delegate revocation and two-step primary
verifier transfer, enforces future expiry for approvals, and attributes each
status event to the signer address. The operations runbook defines intake,
review, binding confirmation, expiry, revocation and reconciliation.
The [privacy and trust control profile](kyc-kyb-trust-controls.md) defines what
donors and foundations can independently verify, the limits of on-chain
attestations, separation of duties, verifier custody and a privacy-safe public
receipt format. `examples/kyc_trust_check.py` performs a read-only bilateral
check through the contract's single-snapshot `is_pair_verified` method. The
donor can then use `examples/donor-statement.mjs` and the [donor audit
playbook](donor-auditing.md) to reconcile funding, spending, approvers and
receipt evidence. These are independent checks: identity status does not prove
fund use, and a clean spending report does not prove legal identity.

New `budget-treasury` instances now store the KYC registry contract and
foundation SEP-10 account at construction. Every `fund` call invokes
`is_pair_verified(donor, foundation)` and rejects funding unless donor KYC and
foundation KYB are both approved and unexpired at the same ledger snapshot.
There is no permissionless funding bypass or post-deployment disable switch.
The deployment helper requires a registry already recorded in the same
network manifest; mainnet deployment requires its provenance-verified build.

The active Testnet deployment recorded in `deployments/testnet.json` is
`budget-treasury` v0.5.0 and declares `kyc_gate: required`, with the registry
contract and foundation subject bound at construction. The older v0.4.0
instance is retained under the manifest's `retired` inventory and is explicitly
labelled `not_enforced_legacy_demo`; it must not be presented as the integrated
KYC-gated treasury. The active v0.5.0 deployment is the instance referenced by
the current README and submission guide. Both deployed WASM records still have
`build_verified: false` and no SEP-55 release attestation, which is disclosed
rather than represented as verified release provenance.

The gate covers the accounting `fund` entrypoint. Direct token transfers to
the treasury address cannot be intercepted by Soroban and do not create a
project/source allocation or `project_funded` event; they are unallocated
surplus, not accepted project funding.

For the demonstration, publish the provider home domain and documented types,
identify the verifier organisation and public signer address, show who reviewed
each fictional case, and retain the corresponding transaction/event references.
A signer address is attributable on-chain but does not by itself prove a
human's identity, independence or review quality.

## 5. Commits and teamwork — 10%

The repository history provides substantial attributable collaboration
evidence: GitHub's paginated commit history showed **130 commits authored by
`PilotK300`**. The teammate's KYC/KYB-relevant contributions include registry
contract tests, the KYC interface/event parity checker, its tests, a registry
security review, the KYC/KYB ADR, storage and event documentation, deployment
manifest validation, read-only registry status tooling, and CI integration.

The current implementation work is also committed directly to `main` with
scoped messages. The [team contribution evidence note](kyc-kyb-team-contributions.md)
links the commit history and identifies concrete examples. During the
presentation, explain the actual division of responsibilities and show the
author-filtered history; do not imply all 130 commits were exclusively KYC/KYB.

## Build and external completion gates

The release workflow now builds and attests both deployable WASM artifacts, checks the KYC registry's `kyc-registry/1` event-schema metadata, and publishes a dedicated `kyc_registry_<tag>.wasm` release asset. The KYC deployment helper can verify the release-asset attestation and workflow provenance before uploading it. CI also checks the registry metadata in the WASM build.

## Delivery evidence and disclosed limitations

The repository records a completed Testnet demonstration: SEP-10 authentication,
SEP-12 submissions for fictional donor and foundation profiles (both returned
`ACCEPTED`), on-chain KYC/KYB approval and revocation transactions, and bilateral
funding-gate simulations. The root README links the transaction evidence and
explains which steps were performed manually versus by tooling. The active
v0.5.0 treasury and registry contract IDs, WASM hashes, source revisions and
configuration are recorded in `deployments/testnet.json`.

The following are deliberately **not** claimed as completed release guarantees:

- Both Testnet WASM entries remain `build_verified: false` and have no SEP-55
  provenance attestation.
- The recorded `fund` success/rejection checks used `--send=no`; they are
  simulations, not broadcast funding transactions.
- The historical provider outcomes were written to the registry with
  `set_status`; the SEP-12 response was not automatically synchronized by
  `kyc_attest` during that recorded run.
- SEP-10 proves control of a Stellar account, not legal identity; the
  SEP-12-case-to-address binding was a human-reviewed off-chain step.
- This is a Testnet demonstration, not a Mainnet deployment, production
  identity-verification service, independent security audit or legal-compliance
  certification.

For evaluator-facing navigation and exact public links, see
[`SUBMISSION.md`](../SUBMISSION.md).

Do not commit provider credentials, seed phrases, JWTs, customer IDs, identity
documents or real personal data to satisfy the demonstration checklist.


## Technical guarantee and remaining operational evidence

The treasury integration is an enforced gate on the accounting `fund`
entrypoint, not just an independent read-only check. Donor and foundation must
be distinct addresses and both active records must pass in one registry
invocation. This does not intercept direct token transfers and does not protect
the legacy Testnet treasury. The foundation's authorization of the immutable
treasury binding is retained as an external signed deployment record; the
constructor does not independently require a foundation signature.

Verifier separation, external verifier identity, signer custody and recovery
are defined in the operations runbook and trust-control profile. The contract
still permits the primary verifier to attest, so human separation is not
cryptographically guaranteed unless a tested threshold signer policy is used.
External data encryption, access control, retention and deletion are
requirements on the provider/case system and require operational evidence;
they are not proven by this repository's source code.
