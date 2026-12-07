# Credential Assurance Framework

## Purpose
Offer a conceptual framework for evaluating credential quality and validity.

## Project context
PACTO is an MVP demonstration on Stellar Testnet. It includes Soroban contracts kyc-registry and budget-treasury; its web demo is read-only. This is complementary planning documentation, not a change to implementation.

## Scope
Define issuer, evidence, validation, scope, expiration, and revocation as design elements; do not claim PACTO manages standardized credentials.

## Assessment structure
- **Current evidence:** cite exact repository artifacts, interfaces, tests, simulations, or documents.
- **Proposed practice:** label recommendations as proposals.
- **Open question:** record facts requiring confirmation by the team or an institution.
- **Accountability:** leave owners unassigned until formally designated.

## PACTO-specific limitations
- SEP-10 proves account control, not legal identity.
- SEP-12 anchor responses require human review; ACCEPTED did not automatically invoke kyc_attest.
- Documented fund checks are simulations with --send=no, not broadcast transactions.
- Direct token transfers may bypass the fund gate.
- The demo is read-only; active deployment manifest builds are marked build_verified: false.
- RPC event-history retention is limited.

## Status
**Proposed framework only.** This document does not establish an approved policy, implemented control, completed assessment, certification, or audit. Do not invent owners, thresholds, approvals, scores, or operational outcomes.
