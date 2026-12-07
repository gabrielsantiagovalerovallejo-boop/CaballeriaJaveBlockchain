# Identity assurance level framework

## Purpose

This conceptual framework separates evidence of account control, provider workflow status and a human-reviewed identity decision. It is not a formal certification scheme and does not assign assurance levels to current users.

## Evidence dimensions

| Dimension | What it can support | What it cannot establish alone |
|---|---|---|
| SEP-10 authentication | Control of a Stellar account during an authenticated session | Legal identity or beneficial ownership |
| SEP-12 customer record | A provider-side customer workflow and its reported status | Correct binding to a Stellar address without review |
| Human review | A documented decision linking the external case to a subject address | Absolute correctness of submitted documents |
| Soroban registry record | Which authorized verifier recorded a KYC/KYB status and expiry | Truth of the off-chain evidence itself |

## Suggested descriptive levels

- **A0 — No reviewed evidence:** no verified identity decision recorded.
- **A1 — Account control observed:** SEP-10 control was demonstrated; no legal identity conclusion follows.
- **A2 — Provider workflow reviewed:** a SEP-12 case and provider response were inspected.
- **A3 — Human-attested registry decision:** an authorized verifier recorded a decision after reviewing the off-chain subject binding.

These labels are proposed vocabulary for future documentation only. They are not current on-chain fields, product states, regulatory assurance levels or claims of compliance.

## PACTO boundary

The registry stores KYC/KYB type, status, expiry and verifier attribution. It does not store customer IDs, JWTs, names or identity documents. The historical approvals documented in the repository used `set_status`; they were not automatically synchronized from SEP-12 through `kyc_attest`.
