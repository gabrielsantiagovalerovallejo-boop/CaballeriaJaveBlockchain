# Recovery Point Objective Methodology

> Post-submission reference. Documentation only; no software or operational behavior is changed.

## Purpose
Define acceptable data-loss windows by data class and test whether available sources could meet them.

## Proposed scope
For each source record write frequency, replication, backup interval, ledger recoverability, source of truth, and reconciliation procedure. Treat RPC retention, ledger history, and off-chain backups as distinct recovery sources.

## Suggested artifacts
RPO worksheet; source-of-truth matrix.

## PACTO-specific boundaries
- PACTO is an MVP/demo on Stellar Testnet, not a Mainnet or production service; the demo is read-only.
- SEP-10 demonstrates control of a Stellar account, not legal identity. SEP-12 responses require human review in the documented flow.
- Documented `fund` checks were simulations (`--send=no`), not broadcast transfers; direct token transfers may bypass the `fund` gate.
- Identify what is implemented, merely documented, proposed, or unknown. Do not claim compliance, tested recovery, or operational capability based on documentation alone.

## Review criteria
Do not promise a recovery point unsupported by verified backups and restoration tests.

## Status and approval
This is a proposed methodology. It does not establish a legal conclusion, policy, implemented control, completed test, certification, or institutional approval. Adoption requires qualified review, a named owner, evidence, and explicit approval.
