# KYC/KYB off-chain data-protection standard

**Status:** required operational baseline; configuration and evidence must be
completed by the organisation operating the anchor/case-management system.
This repository does not store identity documents and cannot itself enforce
controls inside external provider systems.

## 1. Scope and data inventory

Apply this standard to SEP-12 customer fields, uploaded identity files,
provider customer IDs, customer-to-Stellar-address bindings, reviewer notes,
screening results, audit exports, backups and support tickets.

Maintain a data inventory with, for each category: purpose, system of record,
data owner, authorised roles, processors, storage region, retention rule,
legal-hold rule, deletion method and evidence location. Do not collect fields
that are not required by the selected anchor and the organisation's approved
risk policy.

## 2. Transport and storage encryption

- Require HTTPS with TLS 1.2 or newer for every provider and case-system
  connection; prefer TLS 1.3 where supported. Validate certificates and
  hostnames. Disable redirects for requests carrying bearer tokens.
- Require encryption at rest for databases, object storage, file uploads,
  exports, snapshots and backups. Use an organisation-approved managed KMS
  with envelope encryption; restrict key administration separately from case
  content access.
- Store secrets and SEP-10 bearer tokens in an approved secret manager or
  short-lived process environment. Never place them in source code, command
  arguments, shell history, CI logs or case notes.
- Document key owners, rotation procedure, recovery procedure and revocation
  process. Test recovery without exposing production keys.

**Evidence required:** provider TLS configuration or test result; case-system
encryption settings; KMS key policy and key-rotation record; backup encryption
configuration; a successful restore test from an encrypted backup.

## 3. Identity, access and audit

- Use unique named accounts and MFA for every human with access to identity
  evidence or verifier custody. Shared accounts are prohibited.
- Apply least-privilege role-based access: intake, reviewer, verifier, auditor,
  compliance owner and system administrator. Intake cannot attest; the
  reviewer cannot attest their own case; auditors receive read-only access.
- Require approval from a second authorised person for privileged access,
  bulk export, key administration and retention-policy changes.
- Log authentication, case reads, document downloads, edits, exports, role
  changes, deletion requests and key-management actions. Logs must be
  append-only or tamper-evident and must exclude document contents, bearer
  tokens, seed phrases and unnecessary personal fields.
- Review access at least quarterly and immediately after staff departure,
  role change, vendor change or suspected compromise. Remove departed users
  within the organisation's documented incident SLA.

**Evidence required:** role matrix; MFA policy/configuration; access-review
record; sample sanitised audit log; export approval record; joiner/mover/leaver
test evidence.

## 4. Retention, backup and deletion

There is no universal retention duration that this repository can prescribe
for every jurisdiction, provider or record category. Before production use,
the organisation's legal/compliance owner must approve a retention schedule
for each category in the inventory. A blank, indefinite or ownerless rule is
not acceptable for production onboarding.

The schedule must distinguish active case files, raw uploaded documents,
provider customer records, reviewer decisions, audit records, backups and
legal holds. Configure automatic expiry/deletion where supported. Define
backup expiry and ensure deletion propagates through backup rotation; document
any immutable backup window and the residual exposure during that window.

For each erasure request:
1. Authenticate the requester and verify the subject/case binding.
2. Check legal holds and the approved retention schedule.
3. Revoke the relevant on-chain approval when required by policy.
4. Submit authenticated SEP-12 deletion and separately delete eligible
   internal case copies and uploaded file objects.
5. Obtain provider acknowledgement and, where available, file-level deletion
   status; do not treat HTTP 200 alone as proof of full erasure.
6. Record the systems checked, outstanding backup windows, exceptions and
   completion approver in the restricted audit record.

**Evidence required:** approved retention schedule; legal-hold procedure;
test case demonstrating scheduled deletion; provider deletion response;
file-object deletion reconciliation; backup-expiry evidence; sampled deletion
audit record.

## 5. Incident response

Maintain a documented process for lost devices, compromised verifier keys,
unauthorised document access, accidental disclosure, provider breach and
failed deletion. It must identify an escalation route appropriate to the
organisation, containment owner, key-revocation authority, provider contact,
evidence-preservation procedure, notification decision owner and recovery
steps. Rehearse at least one tabletop scenario before production onboarding
and after material changes.

## 6. Production acceptance checklist

- [ ] Data inventory and purpose/owner for every category approved.
- [ ] TLS 1.2+ and certificate validation verified for all endpoints.
- [ ] Encryption-at-rest enabled for primary storage, file objects, exports
      and backups.
- [ ] KMS access separated from case-data access; rotation and recovery tested.
- [ ] Unique accounts, MFA and least-privilege roles configured.
- [ ] Self-review is prevented by workflow and audit checks.
- [ ] Access and export audit logs are tamper-evident and sanitised.
- [ ] Retention schedule approved for every category; no indefinite defaults.
- [ ] Legal-hold, deletion, file-object and backup-expiry procedures tested.
- [ ] Incident response and key-compromise recovery rehearsed.
- [ ] Evidence is retained in the restricted compliance repository, not in
      this public source repository.

Do not mark this control complete because the checklist exists. Mark each item
complete only after the named system owner supplies the configuration or test
evidence and the compliance owner signs off.
