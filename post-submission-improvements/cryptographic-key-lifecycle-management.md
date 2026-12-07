# Cryptographic Key Lifecycle Management

## 1. Purpose

This document defines a proposed governance reference for cryptographic keys used by PACTO-related wallets, deployment identities, administrative accounts, and operational tooling. It describes controls to consider before any production use; it does not assert that a centralized key-management service, hardware security module (HSM), multisignature wallet, automated rotation mechanism, or formal key ceremony currently exists.

The objective is to reduce the likelihood and impact of key loss, theft, unauthorized use, accidental disclosure, and unclear ownership.

## 2. Scope and trust boundaries

Key management must distinguish at least the following categories:

- **User wallet keys:** controlled by donors or other external account holders. PACTO should not request or retain users' secret keys.
- **Contract administration keys:** identities authorized to invoke privileged contract operations, where such authority exists.
- **Deployment and release credentials:** credentials used by maintainers or automation to publish artifacts or interact with deployment infrastructure.
- **Operational service credentials:** secrets used by any off-chain service, indexer, integration, or administrative interface, if introduced.
- **Recovery material:** backup material or recovery mechanisms associated with the preceding categories.

A Stellar account public key is an identifier; it is not secret. A secret seed or equivalent signing material must be treated as highly sensitive. SEP-10 authentication demonstrates control of an account key for an authentication flow; it does not establish a person's legal identity.

## 3. Lifecycle model

A governed lifecycle should cover these stages:

1. **Ownership and classification:** assign a business owner, technical custodian, purpose, privilege level, environment, and classification before a key is used.
2. **Generation:** generate keys using a vetted cryptographic wallet or approved cryptographic library with appropriate randomness. Do not generate production secrets through ad hoc scripts or predictable values.
3. **Registration:** record non-secret metadata such as public key, key identifier, owner, purpose, creation date, environment, authorization scope, and review date.
4. **Storage:** keep secret material in an appropriate wallet, secrets manager, or hardware-backed custody solution. Never commit seeds, private keys, recovery phrases, or unencrypted secret exports to Git.
5. **Access:** grant access according to least privilege and separation of duties. Prefer individual identities, time-bounded access, and auditable approval over shared credentials.
6. **Use:** require explicit authorization for privileged signing. Review transaction destination, network, operation, asset, amount, and fee before signing.
7. **Rotation or replacement:** rotate when exposure is suspected, personnel or responsibilities change, authorization changes, or policy requires it. Rotation must include dependent services and documented validation.
8. **Revocation and retirement:** remove obsolete credentials from authorized systems, revoke permissions where supported, and document residual on-chain or external dependencies.
9. **Destruction:** securely destroy retired secret copies when retention is no longer justified, subject to recovery, legal, and evidence-preservation requirements.

## 4. Access control and separation of duties

A future operational policy should identify who may:

- Request creation or replacement of a key.
- Approve its intended purpose and privilege scope.
- Generate or import secret material.
- Authorize transactions or privileged contract calls.
- Access backup or recovery material.
- Review access logs and approve retirement.

For high-impact keys, the requester, approver, and operator should not be the same person wherever organizational capacity permits. Emergency access should be time-limited, recorded, reviewed after use, and restricted to a documented incident.

## 5. Backup and recovery

Recovery design must balance availability with confidentiality. A backup is not safe merely because it is offline. Define:

- Which keys are recoverable and which are intentionally non-recoverable.
- Approved backup media and encryption requirements.
- The people or roles able to access recovery material.
- Geographic and physical separation where appropriate.
- A recovery authorization procedure and identity checks.
- Periodic recovery tests using non-production material or controlled exercises.
- Evidence that recovery succeeded without exposing the secret.

Never place recovery phrases in issue trackers, chat transcripts, screenshots, documentation examples, or repository history.

## 6. Rotation and compromise response

A suspected compromise should trigger a documented response:

1. Open an incident record and identify the potentially affected key and authority.
2. Stop or restrict further use where technically possible.
3. Identify accounts, contracts, services, and automation that trust the key.
4. Revoke or replace the affected authority using a verified procedure.
5. Review relevant transactions, deployment records, access logs, and repository history.
6. Preserve evidence without copying secret material into the incident record.
7. Validate the replacement configuration and communicate the outcome to accountable stakeholders.
8. Record residual risk and corrective actions.

Rotation is not equivalent to erasing prior exposure. Public keys and on-chain actions remain visible, and a compromised key may have already exercised authority.

## 7. Environment separation

Testnet, development, and any future production environment should use distinct keys and credentials. Testnet secrets must not be promoted into production. Production credentials, if ever introduced, should not be present in local examples, demo configuration, public documentation, or CI logs.

The current PACTO submission is a Stellar Testnet MVP. This document does not imply that production keys or a production custody arrangement have been established.

## 8. Evidence and audit trail

A future key register should contain metadata only:

| Field | Description |
|---|---|
| Key identifier | Non-secret reference |
| Public key or account | Public identifier, where applicable |
| Owner and custodian | Accountable role and technical custodian |
| Purpose and environment | Intended use and network |
| Privilege scope | Operations or systems the key can authorize |
| Creation and review dates | Lifecycle checkpoints |
| Status | Proposed, active, restricted, compromised, retired |
| Approval reference | Link to an authorization record |
| Rotation/revocation record | Date and evidence reference |

Do not include secret seeds, private keys, recovery phrases, encrypted secret blobs, or passwords in this register.

## 9. Relationship to the current implementation

This is a governance proposal, not an implementation statement. Before adopting it, maintainers should inspect the current repository, deployment process, Stellar account configuration, and any external services to identify actual signing authorities and custody arrangements. The document does not claim that PACTO currently has automated key rotation, HSM-backed custody, multisignature controls, a key inventory, or a tested disaster-recovery process.

## 10. Adoption checklist

- [ ] Inventory actual signing identities and classify their privileges.
- [ ] Assign accountable owners and custodians.
- [ ] Separate test and production credentials.
- [ ] Remove any secrets from tracked files and review repository history for accidental exposure.
- [ ] Define approval and separation-of-duties requirements.
- [ ] Define backup, recovery, rotation, and compromise procedures.
- [ ] Establish a metadata-only key register.
- [ ] Test recovery and incident procedures without exposing live secrets.
- [ ] Review the policy after material changes to contracts, infrastructure, or personnel.

## 11. Review triggers

Review this document when a new privileged contract operation is introduced, administrative authority changes, a new off-chain service is deployed, wallet custody arrangements change, a key incident occurs, or a production-readiness assessment begins.
