# Engineering quality scorecard

## Review template

Use this scorecard during a future review. No scores are pre-filled because this document does not execute tests or audits.

| Dimension | Review question | Evidence to attach |
|---|---|---|
| Correctness | Do contract behaviors match documented requirements? | Test output and source revision |
| Security | Are authorization and privileged operations reviewed? | Internal/independent review reports |
| Reliability | Are external RPC and provider failures understood? | Failure scenarios and operational records |
| Maintainability | Can a new contributor navigate modules and decisions? | Architecture map and ADRs |
| Reproducibility | Can deployed artifacts be tied to source and build inputs? | Build logs, hashes and attestations |
| Privacy | Are personal data and secrets kept outside public records? | Data-flow and privacy review |
| Observability | Can a reviewer trace a decision to transaction evidence? | Event, ledger and explorer references |
| Documentation | Are claims consistent with code and deployment? | Documentation review checklist |

## Rating guidance

If the team chooses a rating scale, define it before scoring and attach evidence for every rating. Mark unavailable evidence as **Not assessed**, not as a passing score.

## Current caution

The repository records active Testnet builds as not build-verified and internal reviews as non-independent. These limitations must remain visible in any scorecard.
