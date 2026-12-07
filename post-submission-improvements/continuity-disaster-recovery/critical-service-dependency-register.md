# Critical Service Dependency Register

> Post-submission reference. Documentation only; no software or operational behavior is changed.

## Purpose
Map services and resources whose failure could affect a future institutional operation.

## Proposed scope
For each dependency record function, criticality, upstream/downstream relationships, owner, failure effect, substitute, recovery assumptions, and evidence source.

## Suggested artifacts
Dependency register; single-point-of-failure review.

## PACTO-specific boundaries
- PACTO is an MVP/demo on Stellar Testnet, not a Mainnet or production service; the demo is read-only.
- SEP-10 demonstrates control of a Stellar account, not legal identity. SEP-12 responses require human review in the documented flow.
- Documented `fund` checks were simulations (`--send=no`), not broadcast transfers; direct token transfers may bypass the `fund` gate.
- Identify what is implemented, merely documented, proposed, or unknown. Do not claim compliance, tested recovery, or operational capability based on documentation alone.

## Review criteria
Use verified dependencies only; label proposed services and assumptions.

## Status and approval
This is a proposed methodology. It does not establish a legal conclusion, policy, implemented control, completed test, certification, or institutional approval. Adoption requires qualified review, a named owner, evidence, and explicit approval.
