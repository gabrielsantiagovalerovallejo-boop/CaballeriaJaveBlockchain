# Institutional Compliance Mapping

> Post-submission reference. Documentation only; no software or operational behavior is changed.

## Purpose
Map institutional requirements to controls, evidence, accountable roles, gaps, and remediation status.

## Proposed scope
For each requirement record source, applicability, control objective, evidence, owner, status, gap, due date, and review. Distinguish planned controls from implemented and tested controls.

## Suggested artifacts
Obligation-to-evidence matrix.

## PACTO-specific boundaries
- PACTO remains an MVP/demo on Stellar Testnet; the demo is read-only and not a production service.
- SEP-10 proves control of an account, not legal identity. SEP-12 responses in the documented flow require human review.
- The documented `fund` checks were simulations (`--send=no`); direct token transfers may bypass the `fund` gate.
- Record the evidence source and verification date. Distinguish active dependencies from candidates and implemented controls from proposals.

## Review criteria
Do not mark requirements compliant based only on a planned or documented control.

## Status
This is a proposed reference, not a vendor certification, legal opinion, procurement policy, completed due-diligence review, or institutional approval. Adoption requires a named owner and evidence-based review.
