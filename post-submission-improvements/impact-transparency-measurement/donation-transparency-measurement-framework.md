# Donation Transparency Measurement Framework

> Post-submission reference. Documentation only; no software or operational behavior is changed.

## Purpose
Define measurable dimensions for completeness, timeliness, accessibility, and verifiability of donation disclosures.

## Proposed scope
Define disclosure coverage, evidence linkage, update delay, exceptions, accessibility, privacy safeguards, numerator/denominator, and reporting cadence.

## Suggested artifacts
Indicator dictionary; transparency scorecard.

## PACTO-specific boundaries
- PACTO is an MVP/demo on Stellar Testnet, not a production or Mainnet service; the demo is read-only.
- SEP-10 proves account control, not legal identity. SEP-12 responses in the documented flow require human review and are not automatically synchronized on-chain.
- Documented `fund` checks were simulations (`--send=no`), not broadcast transfers; direct token transfers may bypass the `fund` gate.
- A transaction record does not by itself prove off-chain expenditure, beneficiary receipt, or social outcome. Keep evidence provenance and privacy safeguards explicit.

## Review criteria
Public ledger visibility alone does not establish complete financial or beneficiary transparency.

## Status
This framework is proposed. It does not establish an implemented reporting pipeline, beneficiary process, verified outcome, completed impact evaluation, certification, or institutional approval. Adoption requires stakeholder input, a named owner, and evidence-based review.
