# Financial Discrepancy Investigation Protocol

## 1. Purpose

This protocol proposes a controlled process for investigating differences among donor intent, wallet activity, Stellar transaction records, treasury receipts, and institutional accounting. It is designed to preserve evidence and prevent premature conclusions.

It is a future operational reference, not a claim that PACTO currently handles real donations or operates a financial investigation team.

## 2. When to open an investigation

Open a case when there is:

- An expected transaction with no confirmed network result.
- A confirmed transaction with an unexpected destination or asset.
- A mismatch between on-chain quantity and accounting entry.
- A duplicate or unexplained receipt.
- An unexpected direct token transfer.
- A discrepancy between contract events and queried state.
- A suspected unauthorized or incorrectly authorized operation.
- A missing or inconsistent evidence record.

A pending RPC response alone should be recorded as unresolved, not automatically classified as loss or fraud.

## 3. Case intake

Assign a unique case ID and record:

- Reporter and date.
- Description of the discrepancy.
- Network and environment.
- Relevant accounts and contract identifiers.
- Transaction hash or other available reference.
- Asset identifier and amount, if known.
- Expected and observed outcomes.
- Data sources already consulted.
- Sensitivity classification and access restrictions.

Do not request or collect wallet seeds, private keys, passwords, or recovery phrases.

## 4. Investigation workflow

1. **Preserve:** retain original records and acquisition metadata.
2. **Scope:** identify the exact claim and relevant time window.
3. **Verify source:** confirm network, transaction, account, asset, and contract.
4. **Reconstruct:** compare transaction operations, contract execution, events, and current state.
5. **Reconcile:** compare network evidence with institutional accounting records.
6. **Classify:** assign a discrepancy category and confidence level.
7. **Review:** obtain independent review for material or sensitive cases.
8. **Resolve:** document correction, explanation, escalation, or unresolved status.
9. **Close:** record rationale, evidence, approver, and follow-up actions.

Do not edit original evidence during normalization. Maintain a separate analysis copy.

## 5. Discrepancy categories

| Category | Description |
|---|---|
| Data delay | Sources have not yet converged or updated |
| Provider limitation | RPC or indexer history is incomplete or unavailable |
| Transaction failure | Network result confirms failure |
| Pending/unknown | Final result is not established |
| Duplicate record | Same event represented multiple times |
| Wrong network | Record belongs to a different environment |
| Asset mismatch | Issuer, contract, or asset identifier differs |
| Amount mismatch | Quantity or precision differs |
| Destination mismatch | Funds reached an unexpected account |
| Process bypass | Transfer did not use the expected business flow |
| Accounting mismatch | Internal ledger does not agree with verified network evidence |
| Suspected compromise | Evidence indicates unauthorized key or account use |

Classification should describe observed evidence, not assign intent without support.

## 6. PACTO-specific controls and limitations

The current MVP is deployed on Stellar Testnet. The demo is read-only. The submitted treasury `fund` evidence includes `--send=no` simulations, not broadcast funding transactions.

The `fund` path checks `is_pair_verified`, but direct token transfers may bypass that path. An investigation must inspect the actual operation and not assume that every token movement passed through the contract's verification gate.

RPC event history may have retention limits. Preserve provider identity, retrieval time, and query scope, and seek corroborating sources where necessary.

## 7. Escalation

Escalate when the case involves potential key compromise, material asset loss, unauthorized privileged action, exposure of identity evidence, unresolved legal obligations, or conflicting evidence that cannot be reconciled.

Emergency containment and investigation should be coordinated, but preservation of evidence must not delay necessary protective action.

## 8. Resolution outcomes

Permitted outcomes include:

- Explained by timing or data-source differences.
- Confirmed transaction failure.
- Corrected accounting classification with an auditable adjustment.
- Confirmed operational error with remediation.
- Escalated to security, institutional, or legal review.
- Unresolved due to insufficient evidence.

Do not close a case as "resolved" solely because a UI now displays an expected value.

## 9. Case closure record

Record the question, evidence reviewed, methods used, findings, confidence, limitations, actions taken, approving reviewer, and any remaining risk. Corrections should preserve the original record and link to the adjustment.

## 10. Adoption checklist

- [ ] Define intake ownership and severity thresholds.
- [ ] Create a privacy-aware case register.
- [ ] Establish evidence preservation procedures.
- [ ] Define source verification and reconciliation steps.
- [ ] Assign independent review for material discrepancies.
- [ ] Define escalation and closure criteria.
- [ ] Test the protocol with synthetic or Testnet cases.
