# KYC/KYB case and ledger reconciliation checklist

Use one copy per review period or incident. Keep completed copies in the
organisation's restricted compliance system, not in the public repository.
Never put personal data, provider customer IDs, identity-document references,
bearer tokens or private case notes in this checklist or in a public issue.

## Review metadata

| Field | Value |
|---|---|
| Review period | |
| Reviewer | |
| Registry contract ID and network | |
| Source event range / ledger range | |
| Internal review reference | |
| Date completed | |

## 1. Verifier access reconciliation

For every access change in the period, compare the approved access register
with the corresponding registry event and transaction.

| Control | Evidence to retain | Result |
|---|---|---|
| New delegate has an approved owner, purpose and approver | Restricted access-register entry; `verifier_granted` event | Pass / Fail / N/A |
| Delegate revocation matches the approved offboarding or incident action | Access-register change; `verifier_revoked` event | Pass / Fail / N/A |
| Primary transfer proposal identifies the intended successor | Approved change record; `primary_verifier_transfer_proposed` event | Pass / Fail / N/A |
| Primary transfer acceptance was signed by that exact successor | `primary_verifier_transfer_accepted` event | Pass / Fail / N/A |
| Cancelled transfer was authorised by the then-current primary | Change record; `primary_verifier_transfer_cancelled` event | Pass / Fail / N/A |
| No unexplained verifier changes occurred | Complete event search for the review range | Pass / Fail / N/A |

A delegate revocation prevents future updates by that address; it does not
invalidate historical decisions. Identify and review the delegate's decisions
separately if the reason for revocation requires it.

## 2. Verification decision reconciliation

For each `verification_updated` event, reconcile the event to an approved
off-chain case using a protected case reference.

| Field | Expected comparison |
|---|---|
| Transaction and event | Exists, succeeds, and is attributable to the expected registry |
| Subject | Matches the case's verified Stellar address |
| Kind | `Kyc` for donor, `Kyb` for organisation |
| Status | Matches the reviewer's signed/approved decision |
| Expiry | Future ledger for `Approved`; zero for all non-approved statuses |
| Verifier | Was the primary or an active delegate at the time of the update |
| Provider result | `ACCEPTED` at decision time for an approval |
| Address binding | Independently confirmed and recorded off-chain |
| On-chain read-back | `has_record` confirms exact status/expiry; `is_verified` is true for active approvals |
| Evidence handling | Stored in the approved restricted system, not on-chain |

## 3. Expiry and stale approval review

- [ ] Identify approvals whose expiry ledger falls within the next review
  window.
- [ ] Confirm that the organisation has a process to re-check provider status
  before renewal.
- [ ] Confirm that approvals are treated as expired at the expiry ledger, not
  after it.
- [ ] Identify expired approvals still represented as active in any downstream
  cache or reporting system.
- [ ] Confirm that a renewal is supported by a new review decision, not a
  blind extension.
- [ ] Confirm that rejected, revoked and unverified records are not treated as
  approved by consumers.

## 4. Provider and privacy controls

- [ ] Provider base URLs match the approved provider inventory and use HTTPS.
- [ ] Donor and organisation verification types match the provider's current
  documentation.
- [ ] Token issuance is least-privilege, short-lived where supported, and
  handled through an approved secret manager.
- [ ] Provider errors, timeouts, unknown statuses and malformed responses fail
  closed.
- [ ] Logs and events contain no personal data, identity documents, provider
  customer IDs, tokens or free-text case notes.
- [ ] Off-chain address bindings and evidence are access-controlled and follow
  the retention/deletion policy.
- [ ] The case-management system's access history is reviewed for anomalies.

## 5. Exceptions and remediation

For each failed control, record a separate restricted incident or exception
reference. Include the affected transaction/event references, impact
assessment, owner, due date and remediation status. Do not paste sensitive
evidence into this public repository.

| Exception reference | Control | Impact | Owner | Due date | Status |
|---|---|---|---|---|---|
| | | | | | |

Escalate suspected signer compromise, unexplained approvals, incorrect
subject/address bindings, privacy disclosure and discrepancies between the
case system and ledger through the organisation's security and compliance
incident process. Preserve relevant ledger references and sanitised logs.
Revoke access or decisions only through the organisation's authorised
response process.

## 6. Sign-off

| Role | Name / internal identifier | Date | Approval reference |
|---|---|---|---|
| Reviewer | | | |
| Compliance owner | | | |
| Security owner (if required) | | | |

This checklist is an operational aid. It does not certify a subject, provider,
registry deployment or organisation as compliant, and it is not an independent
security audit.
