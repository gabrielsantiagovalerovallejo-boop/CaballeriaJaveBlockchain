# KYC/KYB verifier operations runbook

This runbook describes the human and operational controls around the on-chain
`kyc-registry`. It complements the [KYC/KYB implementation guide](kyc-kyb.md) and the\n[privacy and trust control profile](kyc-kyb-trust-controls.md);
it does not replace legal advice, a regulated entity's compliance programme, or
the applicable anchor's SEP-12 documentation.

## 1. Roles and responsibilities

| Role | Responsibility | Minimum control |
|---|---|---|
| Intake operator | Opens a case and collects the provider's customer reference | Uses an approved provider and an authenticated channel |
| Reviewer | Evaluates the provider's KYC or KYB outcome and supporting evidence | Records a reasoned decision in the approved case system |
| Authorised verifier | Attests the decision on Stellar | Uses an individually controlled signer authorised by the registry |
| Compliance owner | Defines risk policy, retention, escalation and expiry rules | Reviews policy and exceptions periodically |
| Auditor | Reconciles case decisions with registry events | Receives read-only access wherever possible |

Avoid assigning intake, review and on-chain approval to one person when the
organisation's risk profile or policy requires separation of duties. A contract
signature proves that an authorised address submitted a status; it does not
prove that the underlying identity review was correct.

## 2. Donor KYC workflow

1. Create a case in the organisation's approved case-management system. Assign a
   random internal case reference; do not use a person's name, document number,
   email address or provider customer ID as an on-chain identifier.
2. Confirm that the anchor is an approved provider and that its SEP-12 endpoint
   is the provider's documented HTTPS endpoint. Prefer discovering `KYC_SERVER`
   from the provider's trusted home domain via SEP-1; the client falls back to
   `TRANSFER_SERVER` only when `KYC_SERVER` is not advertised. Obtain the donor verification
   type from the provider; do not assume that type names are portable between
   anchors.
3. Authenticate to the provider using a short-lived, least-privilege SEP-10
   bearer token. Supply it through the local environment or secret manager, not
   command-line arguments, source files, shell history, screenshots or logs.
4. Retrieve the status for the intended customer and donor verification type.
   The supplied read-only helper treats only `ACCEPTED` as verified. A
   `PROCESSING`, `NEEDS_INFO` or `REJECTED` result is not an approval. When synchronizing
   the registry, the attestation helper writes `Unverified` for `PROCESSING`/`NEEDS_INFO` and
   `Rejected` for `REJECTED`, clearing any previous approval.
5. Independently confirm that the provider customer record is bound to the
   Stellar address in the case. This off-chain binding is a verifier
   responsibility; the registry deliberately does not store customer IDs or
   identity evidence.
6. Have the reviewer record the decision, evidence references, reviewer,
   provider, decision time and rationale in the protected case system. Store
   only the minimum evidence required by the organisation's retention policy.
7. If approved, calculate an expiry ledger according to the organisation's
   risk-based review interval and the current network ledger. Submit
   `set_status` for `SubjectKind::Kyc` using an authorised verifier. Never
   treat an arbitrary or already-passed ledger as a valid approval expiry.
8. Reconcile the transaction result and `verification_updated` event with the
   case. Confirm the subject address, `Kyc` kind, status and expiry match the
   approved case before communicating completion.

## 3. Organisation KYB workflow

Follow the same control sequence, using the provider's organisation/business
verification type and `SubjectKind::Kyb`. The reviewer should verify that the
provider record refers to the correct legal entity and assess the evidence
required by the organisation's policy. Depending on jurisdiction and risk,
that may include legal existence, registration details, authority of
representatives, ownership/control information and applicable screening.
Do not assume that an anchor's `ACCEPTED` response alone satisfies every
internal or legal KYB obligation.

KYC and KYB are independent records. An address approved as a donor is not
automatically approved as an organisation, and changing one kind must not be
used as a substitute for changing the other.

## 4. Decision and lifecycle rules

| Provider or reviewer outcome | Registry action |
|---|---|
| Provider returns `ACCEPTED` and the reviewer approves | Set `Approved` with a future expiry ledger |
| Provider returns `PROCESSING` or `NEEDS_INFO` | Do not approve; keep the record unverified or follow up off-chain |
| Provider returns `REJECTED` | Record `Rejected` when a verifier decision is required |
| Previously approved case no longer meets policy | Set `Revoked` promptly |
| Approval reaches its expiry ledger | It is no longer verified; re-check and renew only after review |
| Provider returns an unknown non-empty status | Map to `Unverified` after human review; clear any prior approval |
| Provider cannot be reached | Do not create a new attestation; existing approval remains until expiry unless a verifier explicitly revokes it |

An approval is valid only while the current ledger sequence is strictly less
than `expires_at_ledger`. It is invalid on the expiry ledger itself.
The registry also rejects approval expiries at or beyond the shared persistent
storage TTL horizon (currently `ttl::BUMP_TO`, 120 days in ledgers). Set a
shorter risk-based review interval; do not advertise a longer validity period
than the record's storage lifetime can guarantee without being read.
Non-approved statuses store expiry `0`. A failed or ambiguous provider check
must never be converted into an approval for availability or convenience.

Renewal is a new decision, not an automatic extension. Re-check the provider
status, re-confirm the address binding and reviewer approval, then submit a new
future expiry. When a decision must be withdrawn, revoke it rather than relying
on a downstream consumer to notice a case-management update.

The `kyc_attest.py` and `kyc_revoke.py` Stellar CLI subprocesses have a 30-second
execution limit. A timeout during a broadcast does **not** prove that the
transaction failed: the RPC or CLI may have submitted it before the local
process stopped waiting. Treat the outcome as unknown, inspect the transaction
and query `has_record` (then `is_verified` for an approval) before any retry.
Never blindly resubmit a timed-out approval or revocation. Read-only preflight
and read-back timeouts also fail closed and must be reconciled before the case
is marked complete.

## 5. Verifier key and delegate controls

- Keep the primary verifier key in an organisation-controlled signer or
  hardware-backed custody system. Do not share seed phrases or use a shared
  human login.
- Grant delegates only to individually attributable addresses with a defined
  operational need. Record owner, purpose, approver and review date off-chain.
- Review the delegate list periodically and after staff, vendor or incident
  changes. Revoke access promptly when it is no longer required.
- Remember that revoking a delegate stops future updates; it does not erase
  decisions that delegate previously recorded. Review those decisions
  separately when investigating misuse.
- Rotate the primary verifier through the contract's propose/accept handshake.
  Verify the proposed address out of band before proposal, require the
  successor's own signature for acceptance, and retain the transaction/event
  references. Cancel a pending transfer if the destination is wrong or the
  handoff is no longer authorised.
- Test recovery and key rotation on testnet before relying on the process in a
  production environment.

## 6. Privacy, evidence and logging

The registry is intentionally limited to a Stellar address, subject kind,
verification status and expiry ledger. Never write names, dates of birth,
document numbers, addresses, customer IDs, beneficial-owner details, document
hashes, provider tokens or free-text reviewer notes to contract storage or
event data.
The public address/status association and historical events are immutable and
may be linkable to a person or organisation. Revocation stops current approval;
it does not erase that public history. Obtain the required privacy/legal approval
before publishing the association, and never promise on-chain erasure.

Keep the identity evidence and the mapping between the internal case, provider
customer and Stellar address in an access-controlled off-chain system. Encrypt
it in transit and at rest, restrict access by role, define retention/deletion
periods, and audit access. Logs should contain operational correlation IDs and
sanitised outcomes only; do not log bearer tokens, raw provider responses or
identity documents.

When an approved retention or erasure request applies, first confirm the
subject/address binding and revoke any active on-chain approval for the affected
kind. Then use the authenticated SEP-12 deletion helper only after checking
legal holds and the organisation's retention policy. A provider's HTTP 200
confirms acceptance of that request; it does not prove deletion from backups,
internal case systems or other processors. Reconcile the provider's deletion
evidence, uploaded-file retention/deletion status, registry revocation event
and all separately controlled copies before closing the request. Do not assume
customer deletion automatically removes independent file objects or backups. KYC and KYB are separate records: revoke only the kind
covered by the approved request unless policy requires both to be withdrawn.

## 7. Reconciliation and exception handling

For each decision, retain the transaction hash, registry address, subject
address, subject kind, status, expiry ledger, event reference and internal case
reference in the protected audit record. Periodically reconcile that record
against `verification_updated` events. Also reconcile
`verifier_granted`, `verifier_revoked` and primary-verifier transfer events
against the approved access register.

If the provider is unavailable, the customer binding is uncertain, the
transaction fails, the event does not match the case, or a signer is suspected
of compromise:

1. Do not issue or extend an approval based on an assumption.
2. Preserve relevant transaction hashes and sanitised operational logs.
3. Escalate to the compliance owner and security contact under the
   organisation's incident process.
4. Revoke affected verifier access or verification decisions when authorised
   and appropriate; consider key rotation if signer compromise is suspected.
5. Reconcile all decisions made by the affected verifier and document the
   remediation.

## 8. Testnet acceptance checklist

- [ ] Donor and organisation cases use distinct provider verification types.
- [ ] Only `ACCEPTED` can proceed to reviewer approval.
- [ ] A provider outage, malformed response or unknown status fails closed.
- [ ] The off-chain customer-to-address binding is checked by an authorised reviewer.
- [ ] KYC and KYB approvals are independently queried and independently expired.
- [ ] Revocation makes the corresponding kind unverified without changing the other kind.
- [ ] Delegate grant, revocation and primary rotation are reconciled to emitted events.
- [ ] No personal data or provider credentials appear in transaction arguments, events or logs.

The commands and fictional fixtures in [the implementation guide](kyc-kyb.md)
and [testnet walkthrough](kyc-testnet.md) are demonstrations only. Use
fictional profiles and team-controlled testnet addresses; never put real
identity data or production credentials in a demo.


## 9. Verifier identity, separation and recovery evidence

Before enabling a verifier address, the compliance owner must complete a
restricted verifier-register entry containing the legal organisation name,
jurisdiction, registration reference, public signer address, primary/delegate
role, named key custodians, business owner, approval record, activation date,
last review date and recovery contact. A second authorised person must verify
the public address through an independent channel before it is entered in the
registry. The register must not contain seed phrases, private keys or identity
documents in this repository.

Apply these role boundaries:

- Intake staff may create and update provider cases but cannot attest.
- Reviewers approve or reject case evidence but cannot submit the same case's
  on-chain attestation.
- Delegate signers submit only reviewed decisions and cannot grant or revoke
  verifier access.
- The primary governance signer grants/revokes delegates and manages primary
  rotation; it should not be used for routine case attestations.
- A separate auditor reconciles the case, signer, event and ledger outcome.

The contract currently allows the primary verifier to call `set_status`.
Therefore the two-person separation rule is an operating control, not a
contract-enforced prohibition. If policy requires cryptographically enforced
separation, use a tested multisignature/smart-account signer policy and a
submission process that collects the required independent authorisations.
Do not represent a written procedure as on-chain enforcement.

Production key baseline: use organisation-controlled 2-of-3 signing with
independent compliance, security and recovery custodians; keep keys in
hardware-backed or managed custody; require MFA for the custody platform;
never share seed phrases; and record every access, export, rotation and
recovery event. Review the verifier register and delegate set at least
quarterly and immediately after staff departure, role change, vendor change or
suspected compromise. Remove access promptly under the organisation's
documented incident SLA.

For a compromised delegate, revoke it, reconcile all decisions it signed since
the last clean review, and re-attest only after independent case review. For a
lost/compromised primary, invoke the documented recovery authority and the
on-chain propose/accept handoff. If the primary cannot authorize a handoff,
freeze new attestations, deploy a new registry, and migrate treasury consumers
only under an approved incident/change plan. Test both scenarios on Testnet.
Retain the incident ticket, approvals, address-verification evidence,
transaction hashes, event references and post-recovery access review.

## 10. Operational privacy control evidence

The external case-management system must have a completed data-protection
record before real identity evidence is accepted. Use
[the KYC/KYB data-protection standard](kyc-kyb-data-protection-standard.md)
as the acceptance checklist. At minimum, retain evidence of TLS configuration,
encryption-at-rest/KMS settings, role and MFA configuration, access-log
sampling, backup protection, retention schedule, legal-hold workflow, deletion
reconciliation and incident response. A policy statement without system
configuration or test evidence is not a completed control.
