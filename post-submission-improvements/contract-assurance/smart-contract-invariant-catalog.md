# Smart contract invariant catalog

## Purpose

This catalog identifies important properties to review in the current contract design. It is a documentation aid, not a formal proof that every property has been verified.

## KYC/KYB registry

| Invariant to review | Meaning |
|---|---|
| Subject separation | Donor KYC and organization KYB are distinct subject kinds. |
| Verifier authorization | Only the configured primary verifier or authorized delegates can record permitted decisions. |
| Expiry enforcement | An approval is usable only while its expiry ledger is strictly greater than the current ledger. |
| Revocation effect | A revoked record must not satisfy the approved-and-current pair check. |
| Pair consistency | Donor KYC and configured foundation KYB are evaluated in one registry ledger snapshot. |
| Attribution | A decision records the verifier responsible for the update. |

## Treasury

| Invariant to review | Meaning |
|---|---|
| Funding gate | The accounting `fund` entrypoint checks the donor/foundation pair before recording allocation. |
| Role checks | Operations require the corresponding treasury role. |
| Two-person approval | A proposer cannot approve their own proposal. |
| Budget constraints | Expense/payment records must respect configured budget and funding-source constraints. |
| Receipt uniqueness | A supporting-document hash is single-use within the treasury, as documented by the implementation. |

## Review notes

The funding gate is entrypoint-level and does not intercept arbitrary direct token transfers. Contract invariants should be verified against the exact source revision and deployed instance. This document does not replace tests, independent review or formal verification.
