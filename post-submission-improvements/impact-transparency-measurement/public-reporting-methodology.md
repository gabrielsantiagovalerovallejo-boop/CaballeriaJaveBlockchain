# Public Reporting Methodology — Evidence and Reconciliation Standard

> Post-submission reference. Documentation only; no software or operational behavior is changed.

## Purpose
Specify a repeatable process for producing public reports from reconciled source records, with explicit uncertainty and correction handling.

## Proposed scope
Define cutoff date, source hierarchy, reconciliation, units and currency policy, exceptions, review, versioning, correction log, and publication approval.

## Suggested artifacts
Report-production checklist; reconciliation appendix; correction log.

## PACTO-specific boundaries
- PACTO remains an MVP/demo on Stellar Testnet, not a Mainnet or production service; the demo is read-only.
- SEP-10 proves control of a Stellar account, not legal identity. SEP-12 responses in the documented flow require human review.
- Documented `fund` checks were simulations (`--send=no`), not broadcast transfers; direct token transfers may bypass the `fund` gate.
- Blockchain traceability does not prove the truth of off-chain records, delivery to a beneficiary, or social impact. Preserve privacy and state evidence limitations.

## Review criteria
Complements existing reporting documents; it does not mean automated public reporting exists.

## Status
This is a proposed methodology, not evidence of a live public-reporting process, verified impact, independent assurance, or institutional approval. Adoption requires evidence, stakeholder review, a named owner, and explicit approval.
