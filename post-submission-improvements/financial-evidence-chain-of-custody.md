# Financial Evidence Chain of Custody

## 1. Purpose

This document proposes controls for collecting, preserving, reviewing, and presenting evidence related to donations and treasury activity. It aims to make the origin and handling of each record traceable while minimizing unnecessary exposure of personal information.

It is a proposed governance standard, not a statement that PACTO currently operates a formal evidence-management platform or has completed a financial audit.

## 2. Evidence categories

Evidence may include:

- Wallet-generated transaction intent and approval details.
- Stellar transaction hashes, ledger references, and network results.
- Soroban invocation and contract-event records.
- Treasury account and asset balances captured at a defined time.
- Institutional accounting entries and receipts.
- Human verifier decisions and their approval records.
- External anchor responses and the review decision made from them.
- Incident, discrepancy, and correction records.

Classify each item by source, sensitivity, reliability, and purpose. A screenshot is not equivalent to a raw transaction record; a raw network record does not prove off-chain allocation or beneficiary receipt.

## 3. Chain-of-custody record

For every material evidence item, record:

| Field | Description |
|---|---|
| Evidence ID | Stable unique reference |
| Evidence type | Transaction, event, accounting record, decision, etc. |
| Source | System, organization, or person providing it |
| Acquisition time | When it was collected |
| Event time | When the underlying event occurred, if known |
| Network and environment | Testnet/Mainnet and relevant context |
| Original format | Format as received |
| Integrity reference | Cryptographic digest where appropriate |
| Custodian | Role responsible for preservation |
| Access history | Authorized access or transfer records |
| Related records | Transaction, case, or reconciliation identifiers |
| Limitations | Missing fields, retention limits, uncertainty |

Never include private keys, secret seeds, passwords, or wallet recovery phrases.

## 4. Collection procedure

1. Define the question the evidence is intended to answer.
2. Identify the authoritative source for that question.
3. Collect the original record where lawful and technically possible.
4. Record source, retrieval time, environment, and acquisition method.
5. Preserve the original without silently editing or normalizing it.
6. Create a working copy for analysis.
7. Calculate and record a digest if integrity verification is appropriate.
8. Restrict access according to sensitivity.
9. Link the evidence to the relevant transaction, decision, or case.
10. Document missing evidence and any assumptions.

A digest can help detect changes to a file after collection; it does not prove that the source was truthful or that the record was complete when first obtained.

## 5. Evidence interpretation

Separate the following claims:

- A transaction was constructed.
- A wallet authorized a transaction.
- A transaction was submitted.
- The network confirmed a result.
- A contract operation executed successfully.
- An asset reached a particular account.
- An institution recorded the receipt.
- Funds were allocated or used for a stated purpose.

Each claim requires evidence appropriate to that layer. Avoid using a single transaction hash to substantiate unsupported downstream claims.

## 6. PACTO-specific cautions

PACTO's submitted `fund` evidence includes simulations with `--send=no`, not broadcast funding transactions. The public demo is read-only and the MVP is on Stellar Testnet. These facts must be visible when evidence is labeled or shared.

SEP-12 anchor responses are subject to human review before an on-chain decision; preserve the original response separately from the human decision and the resulting contract action. SEP-10 demonstrates account control, not legal identity.

RPC event history may be subject to provider retention limits. Record the provider and retrieval time, and do not describe a limited RPC query as a permanent archival source.

## 7. Access, privacy, and retention

Use least-privilege access and a documented purpose for each evidence collection. Public blockchain data may still be linkable to individuals. Off-chain identity documents and verifier notes may be highly sensitive and should not be placed in public repositories or unrestricted audit bundles.

Retention periods must be approved by the responsible institution under applicable legal and operational requirements. This document does not prescribe a jurisdiction-specific retention period.

## 8. Transfer and review

When evidence moves between custodians, record sender, recipient role, date, purpose, transfer method, integrity check, and any access restrictions. Reviewers should be able to distinguish original source material from derived summaries and analyst annotations.

## 9. Adoption checklist

- [ ] Define evidence classes and sensitivity levels.
- [ ] Identify authoritative sources for each financial claim.
- [ ] Establish an evidence register and stable identifiers.
- [ ] Preserve originals and record acquisition metadata.
- [ ] Define access, transfer, retention, and disposal controls.
- [ ] Separate network evidence from accounting and allocation evidence.
- [ ] Label simulations, submissions, confirmations, and unknown outcomes distinctly.
- [ ] Test integrity and retrieval procedures.

## 10. Status

This framework is proposed. It does not assert the existence of a formal chain-of-custody system, independent financial assurance, or complete historical archive.
