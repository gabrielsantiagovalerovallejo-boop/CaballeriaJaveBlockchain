# Test Evidence Reproducibility Standard

## Purpose and status

This standard proposes how test evidence should be recorded so another reviewer can understand what was executed, under which conditions, and what the result proves. It does not claim that all PACTO tests are reproducible or that a formal test laboratory exists.

## Minimum evidence record

For each material test, preserve:

- Test identifier and objective.
- Repository commit and relevant file or contract version.
- Environment and network.
- Toolchain and relevant dependency versions.
- Preconditions and test data classification.
- Exact command or procedure, with secrets removed.
- Expected result and observed result.
- Exit status, logs, and relevant output.
- Reviewer and execution date.
- Known limitations and follow-up actions.

## Reproducibility principles

A test is reproducible only when its prerequisites and execution procedure are sufficiently specified. Avoid relying on undocumented local state, mutable external services, or credentials that another reviewer cannot safely access.

Separate deterministic unit tests, integration tests, simulations, manual checks, and live network transactions. They provide different kinds of evidence.

## PACTO-specific distinctions

A simulation using send disabled is not a broadcast transaction. A successful build is not proof that the deployed artifact matches the source. Testnet evidence is not Mainnet evidence. A read-only demo does not prove that users can execute a live donation workflow through the interface.

## Evidence integrity

Preserve original outputs where appropriate, identify generated summaries as derived material, and record any redaction or transformation. Do not include private keys, seeds, personal identity documents, or access tokens in test artifacts.

## Failure handling

Record failed and flaky tests rather than omitting them. Distinguish environment failure, test defect, product defect, and inconclusive result. A rerun should reference the original attempt rather than replace its history.

## Adoption checklist

- [ ] Define a stable test identifier.
- [ ] Capture commit, environment, and tool versions.
- [ ] Preserve command, expected result, and observed result.
- [ ] Label simulations, manual tests, and broadcasts accurately.
- [ ] Record failures and reruns.
- [ ] Redact secrets and unnecessary personal data.
- [ ] Link test evidence to the requirement it supports.

## Status note

This standard is proposed. It does not assert that PACTO has achieved complete test reproducibility or independent verification.