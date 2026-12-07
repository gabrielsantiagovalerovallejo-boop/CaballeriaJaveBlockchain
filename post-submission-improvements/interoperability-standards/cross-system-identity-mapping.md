# Cross-System Identity Mapping

> Post-submission reference. Documentation only; no software or operational behavior is changed.

## Purpose
Specify safe correlation of wallet, SEP-10, SEP-12, organization, and external identifiers.

## Proposed scope
Define namespaces, issuer, subject, assurance level, consent, mapping lifecycle, unlinking, collision handling, and data minimization. Explicitly separate wallet control from legal identity.

## Suggested artifacts
Mapping schema; correlation rules; privacy review.

## PACTO-specific boundaries
- PACTO remains an MVP/demo on Stellar Testnet; the demo is read-only and is not a production or Mainnet service.
- SEP-10 proves account control, not legal identity. SEP-12 responses in the documented flow require human review and are not automatically synchronized on-chain.
- Documented `fund` checks were simulations (`--send=no`), not broadcast transfers; direct token transfers may bypass the `fund` gate.
- Separate implemented behavior, documented evidence, assumptions, and proposals. Record network, date, source, owner, and verification method.

## Review criteria
SEP-10 proves account control, not legal identity; SEP-12 responses require human review in the documented flow.

## Status
This is a proposed reference, not evidence of an implemented integration, continuity capability, recovery test, control, or institutional approval. Adoption requires an accountable owner, evidence, review, and explicit approval.
