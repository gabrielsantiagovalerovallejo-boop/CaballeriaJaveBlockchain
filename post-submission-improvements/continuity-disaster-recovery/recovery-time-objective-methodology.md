# Recovery Time Objective Methodology

> Post-submission reference. Documentation only; no software or operational behavior is changed.

## Purpose
Provide a method to set defensible restoration-time targets based on impact and dependency constraints.

## Proposed scope
Define service tier, impact curve, dependency lead time, staffing assumptions, recovery steps, measurement start/end, and test conditions.

## Suggested artifacts
RTO worksheet; assumptions log.

## PACTO-specific boundaries
- PACTO remains an MVP/demo on Stellar Testnet; the demo is read-only and is not a production or Mainnet service.
- SEP-10 proves account control, not legal identity. SEP-12 responses in the documented flow require human review and are not automatically synchronized on-chain.
- Documented `fund` checks were simulations (`--send=no`), not broadcast transfers; direct token transfers may bypass the `fund` gate.
- Separate implemented behavior, documented evidence, assumptions, and proposals. Record network, date, source, owner, and verification method.

## Review criteria
Do not publish an RTO until a timed exercise or defensible measurement supports it.

## Status
This is a proposed reference, not evidence of an implemented integration, continuity capability, recovery test, control, or institutional approval. Adoption requires an accountable owner, evidence, review, and explicit approval.
