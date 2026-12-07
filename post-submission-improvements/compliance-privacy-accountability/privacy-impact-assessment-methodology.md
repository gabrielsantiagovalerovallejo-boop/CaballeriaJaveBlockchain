# Privacy Impact Assessment Methodology

> Post-submission reference. Documentation only; no software or operational behavior is changed.

## Purpose
Provide a repeatable assessment for new processing, integrations, public reporting, and identity-data changes.

## Proposed scope
Describe purpose, necessity, data subjects, data flows, risks, safeguards, residual risk, consultation, approval, and reassessment triggers.

## Suggested artifacts
PIA worksheet; data-flow diagram; action plan.

## PACTO-specific boundaries
- PACTO is an MVP/demo on Stellar Testnet, not a Mainnet or production service; the demo is read-only.
- SEP-10 demonstrates control of a Stellar account, not legal identity. SEP-12 responses require human review in the documented flow.
- Documented `fund` checks were simulations (`--send=no`), not broadcast transfers; direct token transfers may bypass the `fund` gate.
- Identify what is implemented, merely documented, proposed, or unknown. Do not claim compliance, tested recovery, or operational capability based on documentation alone.

## Review criteria
No completed privacy assessment or compliance status is claimed.

## Status and approval
This is a proposed methodology. It does not establish a legal conclusion, policy, implemented control, completed test, certification, or institutional approval. Adoption requires qualified review, a named owner, evidence, and explicit approval.
