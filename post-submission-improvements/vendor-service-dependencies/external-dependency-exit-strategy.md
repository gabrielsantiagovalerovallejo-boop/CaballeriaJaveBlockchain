# External Dependency Exit Strategy

> Post-submission reference. Documentation only; no software or operational behavior is changed.

## Purpose
Plan replacement or discontinuation of a critical provider while protecting data, credentials, continuity, and evidence.

## Proposed scope
Define exit triggers, portability, export formats, key rotation, transition steps, deletion evidence, validation, and residual dependencies.

## Suggested artifacts
Exit plan; portability checklist; residual dependency log.

## PACTO-specific boundaries
- PACTO is an MVP/demo on Stellar Testnet, not a production or Mainnet service; the demo is read-only.
- SEP-10 proves account control, not legal identity. SEP-12 responses in the documented flow require human review and are not automatically synchronized on-chain.
- Documented `fund` checks were simulations (`--send=no`), not broadcast transfers; direct token transfers may bypass the `fund` gate.
- A transaction record does not by itself prove off-chain expenditure, beneficiary receipt, or social outcome. Keep evidence provenance and privacy safeguards explicit.

## Review criteria
Do not claim portability until tested with actual data and provider interfaces.

## Status
This framework is proposed. It does not establish an implemented reporting pipeline, beneficiary process, verified outcome, completed impact evaluation, certification, or institutional approval. Adoption requires stakeholder input, a named owner, and evidence-based review.
