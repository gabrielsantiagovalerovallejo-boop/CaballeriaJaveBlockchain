# External Dependency Governance Model

> Post-submission reference. Documentation only; no software or operational behavior is changed.

## Purpose
Set selection and review principles for RPC providers, anchors, hosting, libraries, and data services.

## Proposed scope
Assess criticality, owner, security posture, data exposure, change notices, contingency, contractual terms, and review cadence.

## Suggested artifacts
Dependency register; due-diligence checklist.

## PACTO-specific boundaries
- PACTO remains an MVP/demo on Stellar Testnet; the demo is read-only and is not a production or Mainnet service.
- SEP-10 proves account control, not legal identity. SEP-12 responses in the documented flow require human review and are not automatically synchronized on-chain.
- Documented `fund` checks were simulations (`--send=no`), not broadcast transfers; direct token transfers may bypass the `fund` gate.
- Separate implemented behavior, documented evidence, assumptions, and proposals. Record network, date, source, owner, and verification method.

## Review criteria
No vendor is certified and no contractual commitment is implied.

## Status
This is a proposed reference, not evidence of an implemented integration, continuity capability, recovery test, control, or institutional approval. Adoption requires an accountable owner, evidence, review, and explicit approval.
