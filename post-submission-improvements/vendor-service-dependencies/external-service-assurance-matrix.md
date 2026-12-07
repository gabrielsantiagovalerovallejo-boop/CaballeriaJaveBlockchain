# External Service Assurance Matrix

> Post-submission reference. Documentation only; no software or operational behavior is changed.

## Purpose
Compare assurance evidence and gaps across external services without equating marketing claims with independent assurance.

## Proposed scope
Record assurance claim, report type, scope, period, exceptions, assessor, evidence freshness, and remediation.

## Suggested artifacts
Assurance matrix; renewal calendar.

## PACTO-specific boundaries
- PACTO remains an MVP/demo on Stellar Testnet; the demo is read-only and not a production service.
- SEP-10 proves control of an account, not legal identity. SEP-12 responses in the documented flow require human review.
- The documented `fund` checks were simulations (`--send=no`); direct token transfers may bypass the `fund` gate.
- Record the evidence source and verification date. Distinguish active dependencies from candidates and implemented controls from proposals.

## Review criteria
Never infer certification, audit coverage, or an SLA from general vendor statements.

## Status
This is a proposed reference, not a vendor certification, legal opinion, procurement policy, completed due-diligence review, or institutional approval. Adoption requires a named owner and evidence-based review.
