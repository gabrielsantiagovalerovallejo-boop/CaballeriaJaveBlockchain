# Impact Verification Evidence Framework

> Post-submission reference. Documentation only; no software or operational behavior is changed.

## Purpose
Define evidence standards for claims about outputs and outcomes, including provenance, independence, sufficiency, and limitations.

## Proposed scope
For each claim record indicator, evidence source, chain of custody, corroboration, evaluator independence, confidence, and limitations.

## Suggested artifacts
Claim-evidence matrix; verification record.

## PACTO-specific boundaries
- PACTO remains an MVP/demo on Stellar Testnet, not a Mainnet or production service; the demo is read-only.
- SEP-10 proves control of a Stellar account, not legal identity. SEP-12 responses in the documented flow require human review.
- Documented `fund` checks were simulations (`--send=no`), not broadcast transfers; direct token transfers may bypass the `fund` gate.
- Blockchain traceability does not prove the truth of off-chain records, delivery to a beneficiary, or social impact. Preserve privacy and state evidence limitations.

## Review criteria
On-chain records can support transaction claims but cannot independently establish real-world impact.

## Status
This is a proposed methodology, not evidence of a live public-reporting process, verified impact, independent assurance, or institutional approval. Adoption requires evidence, stakeholder review, a named owner, and explicit approval.
