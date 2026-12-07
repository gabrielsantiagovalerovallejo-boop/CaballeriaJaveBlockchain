# Supplier Lifecycle Governance

> Post-submission reference. Documentation only; no software or operational behavior is changed.

## Purpose
Specify onboarding, due diligence, approval, monitoring, renewal, change management, and offboarding for suppliers.

## Proposed scope
Define intake, tiering, review, contract, access provisioning, monitoring, renewal, and exit gates with accountable roles.

## Suggested artifacts
Supplier lifecycle checklist; approval trail.

## PACTO-specific boundaries
- PACTO is an MVP/demo on Stellar Testnet, not a production or Mainnet service; the demo is read-only.
- SEP-10 proves account control, not legal identity. SEP-12 responses in the documented flow require human review and are not automatically synchronized on-chain.
- Documented `fund` checks were simulations (`--send=no`), not broadcast transfers; direct token transfers may bypass the `fund` gate.
- A transaction record does not by itself prove off-chain expenditure, beneficiary receipt, or social outcome. Keep evidence provenance and privacy safeguards explicit.

## Review criteria
This is a proposed process and does not imply existing procurement controls.

## Status
This framework is proposed. It does not establish an implemented reporting pipeline, beneficiary process, verified outcome, completed impact evaluation, certification, or institutional approval. Adoption requires stakeholder input, a named owner, and evidence-based review.
