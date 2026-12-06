# KYC/KYB registry threat model

**Scope:** `contracts/kyc-registry`, the shared registry interface, and the
SEP-10/SEP-12 client examples. This is a design aid, not a penetration test,
independent security audit, legal assessment or certification.

## 1. Security objectives

1. Only the current primary verifier or an active delegate can change a
   verification record, and the relevant signer must authorise the transaction.
2. A positive result is scoped to one Stellar address and one subject kind
   (`Kyc` or `Kyb`), and becomes invalid at its expiry ledger.
3. No identity documents, names, document numbers, provider customer identifiers or
   provider credentials are stored on-chain. The public subject address and
   verification history may still be linkable personal data and cannot be erased.
4. Verifier delegation, primary-key handoffs and each status attestation are
   attributable to the signing Stellar address through contract events.
5. Off-chain status checks fail closed when the provider response is missing,
   malformed, unknown or unavailable.

## 2. Assets and trust boundaries

| Asset | Location | Security requirement |
|---|---|---|
| Identity evidence and case notes | Approved off-chain case system | Confidentiality, integrity, retention controls |
| Provider customer ID to Stellar address mapping | Restricted off-chain system | Correct binding; least-privilege access |
| SEP-10 bearer token | Secret manager or process environment | Confidentiality; never log or commit |
| Primary and delegate signing keys | Signer custody | Individual control, authorisation and recovery |
| Verification status and expiry | Soroban persistent storage | Authorised updates and deterministic reads |
| Registry events and transaction hashes | Stellar ledger | Public auditability; no PII in payloads |
| Provider status response | Anchor HTTPS endpoint | Authenticated transport and strict status parsing |

The provider boundary is external to the contract. Soroban cannot call the
anchor's HTTP API, so an authorised verifier evaluates the off-chain result
and submits an on-chain attestation. The platform, provider and case system
must not be treated as interchangeable trust domains.

## 3. Threats and existing controls

| Threat | Impact | Existing control or required operation | Residual risk |
|---|---|---|---|
| Unauthorised status update | False approval or denial | Primary/delegate check plus `require_auth` on every update | A compromised authorised key can still act within its permissions |
| Delegate retains access after role change | Continued unauthorised attestations | Primary can revoke delegates; access changes emit events | Revocation does not erase decisions already made |
| Primary key lost or compromised | Registry administration unavailable or abused | Two-step successor proposal and signed acceptance; cancellation by current primary | Recovery still depends on a functioning current primary and a secure successor |
| Wrong successor accepted | Control of verifier administration transferred | Exact pending address must accept with its own signature | Out-of-band address verification remains operationally necessary |
| Expired approval treated as valid | Ineligible subject accepted downstream | Strict ledger comparison; false on the expiry boundary | Consumers must call the registry rather than cache indefinitely |
| KYC confused with KYB | Wrong verification scope | Separate `SubjectKind` storage key and independent lifecycle | Integrators can still query the wrong kind |
| Provider outage or unfamiliar status | Availability pressure leads to unsafe approval | SEP-12 helper accepts only known statuses and only `ACCEPTED` is positive | Human operators could bypass the helper or misinterpret a provider |
| Bearer token sent to another host | Provider account compromise | HTTPS-only URL validation and redirects disabled | Operator must configure the correct trusted host |
| Compromised home-domain metadata advertises a hostile KYC endpoint | Customer data and bearer token disclosed to an attacker | Resolve SEP-1 only from the explicitly trusted home domain; require HTTPS and reject URL credentials, query strings, fragments and redirects | Trust in the home domain and its DNS/TLS control remains an external dependency |
| PII leaked through ledger or logs | Irreversible public disclosure | Minimal on-chain schema; examples avoid printing provider details; CI scans repository history for exposed credentials | The public subject address and its verification history may themselves be personal data when linkable; revocation cannot erase ledger history; secret scanning cannot revoke a credential already exposed |
| Provider deletion response mistaken for complete erasure | Retained personal data or false compliance claim | Authenticated SEP-12 DELETE helper reports only provider acceptance; operations must reconcile provider and case-system retention | Backups, legal holds and third-party systems may retain records under separate policies |
| False provider-to-address association | Wrong real-world subject receives approval | Explicit off-chain binding and reviewer confirmation | The binding is not cryptographically proven by the registry |
| Unattributed status decision | Donors cannot identify which verifier made a decision | `verification_updated` indexes the subject, kind and signing verifier address | Public address attribution does not establish the human identity or review quality behind the key |
| Persistent storage archival | Record becomes unavailable to consumers | TTL extension on relevant reads and writes | Operators must understand Soroban TTL economics and monitor lifecycle |
| CLI or RPC timeout during a status broadcast | Operator may repeat a transaction whose first submission actually succeeded | Attestation and revocation helpers use bounded subprocess timeouts and report an unknown outcome after broadcast timeout | Operator must inspect transaction history and perform exact read-back before retrying |
| Direct token transfer to treasury address | Tokens arrive without donor/foundation KYC checks or a project source allocation | The accounting `fund` entrypoint is KYC-gated; direct token transfers do not create `FundKey` balances or `project_funded` events | Reconcile unallocated token-balance surplus; direct transfers are not recognised as project funding |

## 4. Abuse cases to test before deployment

### A. Verifier authorisation

- Attempt `set_status` with an unrelated address and no matching signer.
- Attempt delegate grant/revocation without the primary signature.
- Revoke a delegate, then attempt a second update from that address.
- Confirm that the old primary loses authority after an accepted rotation.
- Confirm that a pending successor cannot act before acceptance and that a
  cancelled or superseded successor cannot later accept.
- Replace a pending successor and verify the cancellation event precedes the
  replacement proposal; repeat the same proposal and verify no duplicate event.

### B. Decision integrity

- Attempt an approval with an expiry equal to or below the current ledger.
- Check the ledger immediately before expiry and exactly on the expiry ledger.
- Revoke KYC for an address that still has KYB approval; verify KYB remains
  unchanged, and repeat in the opposite direction.
- Submit rejected and revoked states with a non-zero caller-supplied expiry;
  verify the stored expiry is zero.
- Confirm that a failed update does not overwrite a previous valid approval.

### C. Provider boundary

- Return each supported SEP-12 status and an unknown status.
- Simulate HTTP 401, 403, 404, 429, server errors, timeout and connection loss.
- Return malformed JSON and a response larger than the configured limit.
- Attempt an HTTP URL, a URL with user information, query or fragment, and a
  redirect to a different host.
- Verify that tokens and raw provider response bodies never appear in output,
  exception messages or test fixtures intended for publication.

### D. Privacy and auditability

- Inspect contract arguments, event topics/data and application logs for
  customer IDs, document data, names, tokens or reviewer notes.
- Reconcile every status event to a protected case reference.
- Reconcile every grant, revocation and primary transfer event to an approved
  access change.
- Verify that public examples use fictional profiles and testnet addresses.

## 5. Deployment gates

Before any production deployment, the responsible team should:

- complete the test matrix above and retain reproducible test results;\n- keep the repository-history secret scan passing and rotate/revoke any credential found in prior commits;
- review the contract source, WASM hash, deployment address and signer custody;
- define provider allowlisting, token issuance, rotation and revocation;
- define risk-based review intervals and ledger-expiry conversion procedures;
- approve a documented process for address binding and evidence retention;
- establish monitoring for verifier changes, status changes, failed provider
  checks and approaching expiry;
- rehearse delegate removal, primary rotation and incident escalation on
  testnet;
- obtain an independent security review and jurisdiction-specific compliance
  review.

The KYC registry testnet deployment is pending in the deployment manifest. Passing these
checks or the repository's automated tests does not by itself establish
production readiness or legal compliance.


## 6. Additional trust and governance invariants

- Donor and foundation must be different Stellar addresses. The pair-check
  contract returns false for a same-address pair even if that address has
  separate approved KYC and KYB records. The treasury regression suite
  exercises this through the actual `fund` entrypoint.
- The foundation-to-treasury binding is immutable after construction. The
  foundation's authorization of that binding is currently verified off-chain
  and retained in deployment evidence; it is not a separate constructor
  signature enforced by the contract.
- The primary verifier can technically attest as well as administer
  delegates. Organisational separation is therefore not cryptographically
  enforced by this contract alone. Use a tested threshold signer or future
  contract-level role separation if policy requires enforced dual control.
- A public signer address does not establish a natural person's identity.
  Maintain a restricted external verifier identity register and independently
  validate the organisation's authority and custody of the address.
- Off-chain privacy controls are external dependencies. The repository cannot
  prove that a provider or case-management system encrypts backups, enforces
  MFA, deletes expired files or restricts staff access. Require configuration
  evidence and periodic control tests before production onboarding.
