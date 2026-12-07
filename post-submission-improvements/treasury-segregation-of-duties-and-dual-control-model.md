# Treasury Segregation of Duties and Dual Control Model

## Purpose and status
This model proposes separation of responsibilities for sensitive treasury activities. It does not claim that PACTO currently uses multisignature custody, dual authorization, or institutional treasury operations.

## Role separation
Where organizational capacity permits, separate:
- Requester: initiates a proposed action.
- Reviewer: checks purpose, evidence, and policy.
- Approver: authorizes the action.
- Executor: submits the transaction.
- Reconciler: independently matches the result to records.

Avoid allowing one person to initiate, approve, execute, and reconcile the same material transaction.

## Dual control
For high-impact actions, require two authorized approvals through a technically supported mechanism. Define thresholds, emergency exceptions, signer changes, and evidence of approval. A written policy alone does not create cryptographic enforcement.

## Reconciliation
Compare approved intent, submitted transaction, ledger outcome, and accounting record. Investigate mismatches and preserve the original evidence.

## PACTO boundary
The existence of a treasury contract does not prove organizational segregation of duties or multi-party wallet control. Do not claim dual control unless the deployed architecture and operational process demonstrate it.

## Adoption checklist
- [ ] Define roles and incompatible duties.
- [ ] Identify high-impact actions.
- [ ] Select enforceable approval mechanisms.
- [ ] Govern signer lifecycle and emergency access.
- [ ] Reconcile actions independently.
- [ ] Test the process before operational use.

## Status note
This is a proposed operating model, not an implemented custody control.