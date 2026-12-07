# Vendor Risk Assessment Framework

> Post-submission reference. Documentation only; no software or operational behavior is changed.

## Purpose
Evaluate provider risks across security, privacy, availability, concentration, jurisdiction, and substitutability.

## Proposed scope
Assess inherent risk, control evidence, residual risk, data processing, outage history, concentration, and switching costs.

## Suggested artifacts
Risk questionnaire; scoring rationale; approval record.

## PACTO-specific boundaries
- PACTO remains an MVP/demo on Stellar Testnet; the demo is read-only and not a production service.
- SEP-10 proves control of an account, not legal identity. SEP-12 responses in the documented flow require human review.
- The documented `fund` checks were simulations (`--send=no`); direct token transfers may bypass the `fund` gate.
- Record the evidence source and verification date. Distinguish active dependencies from candidates and implemented controls from proposals.

## Review criteria
Scores remain qualitative until evidence and scoring are calibrated.

## Status
This is a proposed reference, not a vendor certification, legal opinion, procurement policy, completed due-diligence review, or institutional approval. Adoption requires a named owner and evidence-based review.
