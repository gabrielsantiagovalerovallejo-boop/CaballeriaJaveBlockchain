# Donation Reconciliation Methodology

## 1. Purpose

This methodology proposes how an institution could reconcile donation intentions, on-chain transactions, treasury records, and off-chain accounting evidence. Its purpose is to prevent a transaction hash or a user-interface message from being treated as sufficient proof of every downstream financial event.

This is a proposed control framework. It does not claim that PACTO currently performs automated accounting reconciliation or that donations have been broadcast on-chain as part of the submitted evidence.

## 2. Reconciliation layers

Keep the following records distinct:

1. **Donation intention:** what the donor intended to contribute, including asset, amount, destination, and purpose.
2. **Wallet authorization:** what the donor approved in the wallet.
3. **Network transaction:** what was submitted and confirmed on Stellar.
4. **Contract execution:** whether the relevant contract operation succeeded and emitted expected evidence.
5. **Treasury receipt:** whether the intended treasury account actually received the asset.
6. **Accounting recognition:** how the institution records the receipt in its books.
7. **Allocation and use:** how funds are later assigned, disbursed, or spent.

A record at one layer does not automatically prove the next. For example, a prepared transaction is not a confirmed transaction, and a confirmed transfer does not prove how funds were later used.

## 3. Canonical reconciliation fields

A future reconciliation record should include, where available:

| Field | Purpose |
|---|---|
| Reconciliation ID | Stable internal reference |
| Network | Distinguishes Testnet from Mainnet |
| Transaction hash | Identifies the network transaction |
| Ledger or close time | Supports ordering and cutoff |
| Source and destination | Identifies account endpoints |
| Asset identifier | Avoids ambiguous token symbols |
| Amount and precision | Preserves exact on-chain quantity |
| Operation or contract call | Distinguishes transfer paths |
| Contract identifier | Identifies relevant Soroban execution |
| Result status | Separates success, failure, pending, and unknown |
| Accounting reference | Links to institution's ledger |
| Evidence references | Points to source records without copying secrets |
| Reviewer and date | Establishes accountability |

Never rely on a ticker symbol alone to identify an asset. Preserve the issuer or canonical asset identifier and network context.

## 4. Reconciliation procedure

1. Define the period, network, asset scope, and accounts included.
2. Obtain source records from the relevant wallet, network, contract, and institutional ledger.
3. Preserve the original records and record retrieval time and source.
4. Normalize identifiers and numeric precision without discarding original values.
5. Match records using transaction hash and corroborating fields.
6. Identify unmatched, duplicated, reversed, failed, or ambiguous entries.
7. Investigate exceptions before marking a period reconciled.
8. Obtain independent review for material exceptions.
9. Record the reconciliation result, limitations, and unresolved items.
10. Retain evidence according to the institution's approved retention policy.

## 5. Matching and exception categories

Suggested categories include:

- Exact match: all required identifiers and amounts agree.
- Timing difference: records refer to the same event but appear in different reporting periods.
- Pending or unconfirmed: submission exists but final network outcome is not established.
- Failed transaction: transaction did not produce the intended state change.
- Duplicate representation: one event appears more than once in an imported dataset.
- Unmatched network receipt: on-chain receipt has no corresponding internal record.
- Unmatched accounting entry: ledger entry lacks sufficient network evidence.
- Asset mismatch: asset issuer, contract, or network differs.
- Amount mismatch: quantities or precision do not agree.
- Path mismatch: transfer occurred through a path other than the expected contract function.
- Insufficient evidence: available records cannot support a reliable conclusion.

## 6. PACTO-specific interpretation

The current treasury `fund` path checks `is_pair_verified` before proceeding. This gate must not be generalized to direct token transfers, which may bypass the `fund` path. Reconciliation therefore needs to inspect actual network operations and destinations rather than infer that every receipt passed through the verification gate.

The submitted `fund` test evidence includes simulations using `--send=no`; those simulations must not be counted as broadcast donations. The demo is read-only. The current project is on Stellar Testnet and should not be described as processing real donations.

## 7. Controls and segregation of duties

The person importing source records should not be the sole approver of the final reconciliation. A reviewer should inspect exceptions, confirm source completeness, and approve closure. Corrections should be additive and traceable; do not silently overwrite original evidence.

## 8. Reporting

A reconciliation report should disclose:

- Period and cutoff.
- Network and assets included.
- Accounts and data sources.
- Number and value of matched records.
- Exceptions by category.
- Unresolved differences and their owners.
- Data-retention or provider limitations.
- Reviewer and approval status.

Do not publish personal data, secret wallet material, or unnecessary identity evidence in public reports.

## 9. Adoption checklist

- [ ] Define institutional accounting rules and cutoff policy.
- [ ] Establish canonical asset and network identifiers.
- [ ] Identify authoritative data sources and their limitations.
- [ ] Define matching and exception rules.
- [ ] Separate preparation from review and approval.
- [ ] Preserve original evidence and correction history.
- [ ] Test the procedure using clearly labeled synthetic or Testnet examples.
- [ ] Avoid treating simulations as confirmed financial events.

## 10. Status

This document describes a proposed methodology. It does not assert that a reconciliation engine, accounting integration, financial audit, or institutional approval process is currently implemented.
