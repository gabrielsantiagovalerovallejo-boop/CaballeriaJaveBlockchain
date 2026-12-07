# Evidence Retention and Disposition Schedule

## Purpose and status

This schedule proposes a way to classify project evidence and define retention and disposal decisions. It recognizes that off-chain records, public ledger data, build artifacts, and personal information have different retention and deletion properties.

It is not a legal retention schedule and does not claim that PACTO has implemented automated retention or deletion.

## Evidence categories

| Category | Examples | Governance consideration |
|---|---|---|
| Source and release evidence | Commits, build records, artifact digests | Preserve version and provenance |
| Test evidence | Test output, simulations, review notes | Retain context and reproducibility |
| On-chain references | Transaction hashes, ledger references | Public ledger data may not be erasable |
| Identity evidence | KYC/KYB submissions and decisions | Minimize access and retention |
| Operational records | Incidents, approvals, exceptions | Preserve accountability |
| Financial evidence | Reconciliation and allocation records | Align with applicable accounting obligations |

## Retention decision factors

For each record type, document purpose, legal or institutional basis, sensitivity, authoritative owner, retention trigger, retention period, access rules, legal hold conditions, disposal method, and evidence of disposal.

Do not invent a universal retention period. It must be determined by applicable law, institutional policy, contractual requirements, and operational necessity.

## Deletion and immutability

Deleting an off-chain copy does not erase public blockchain history. Conversely, a public transaction reference does not justify retaining unnecessary personal identity evidence off-chain.

Where deletion is not technically possible, document the limitation and consider minimizing future linkage or access, subject to legal and operational constraints.

## Holds and exceptions

A legal or institutional hold may suspend routine disposal. Record the authority, scope, start date, review date, and release decision. Avoid indefinite retention by default.

## PACTO-specific boundaries

Do not store identity documents, secrets, or unnecessary personal data in public repositories. RPC provider retention is not a substitute for a governed institutional archive. The project should not promise complete erasure of public ledger data.

## Adoption checklist

- [ ] Inventory evidence categories and owners.
- [ ] Define purpose and retention trigger.
- [ ] Determine applicable obligations before setting periods.
- [ ] Restrict access to sensitive records.
- [ ] Define holds and disposal approvals.
- [ ] Preserve disposal evidence where appropriate.
- [ ] Disclose immutable-ledger limitations.

## Status note

This schedule is proposed and does not establish legal compliance or completed deletion controls.