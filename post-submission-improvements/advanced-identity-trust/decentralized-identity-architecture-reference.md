# Decentralized Identity Architecture Reference

## Purpose
Situate PACTO against decentralized identity concepts without overstating its scope.

## Project context
PACTO is an MVP demonstration on Stellar Testnet. It includes Soroban contracts kyc-registry and budget-treasury; its web demo is read-only. This is complementary planning documentation, not a change to implementation.

## Scope
Clarify SEP-10 proves account control, not legal identity; do not claim issuance or verification of verifiable credentials.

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
