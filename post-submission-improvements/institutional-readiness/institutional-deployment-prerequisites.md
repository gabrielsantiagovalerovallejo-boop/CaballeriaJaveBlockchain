# Institutional Deployment Prerequisites

## Purpose
List conditions to resolve before an institutional deployment.

## Project context
PACTO (Caballería Javeriana Blockchain) is an MVP demonstration on Stellar Testnet with Soroban contracts kyc-registry and budget-treasury. Its web demo is read-only. This document is complementary planning material and does not modify the implementation.

## Scope
Include security, governance, custody, privacy, audit, support, legal, and operations; do not claim they are satisfied.

## Assessment structure
- **Evidence:** cite the exact repository artifact, test, simulation, configuration, or document supporting each claim.
- **Proposed practice:** label recommendations as proposals rather than existing processes.
- **Gap:** record missing evidence, dependencies, and decisions requiring confirmation.
- **Accountability:** leave owners and approval authorities unassigned until formally designated.

## PACTO-specific limitations
- PACTO is an MVP demonstration on Stellar Testnet; the web demo is read-only.
- SEP-10 proves account control, not legal identity.
- SEP-12 responses require human review; ACCEPTED did not automatically invoke kyc_attest.
- Documented fund checks are simulations with --send=no, not broadcast transactions.
- Direct token transfers may bypass the fund gate.
- Active deployment manifest builds are marked build_verified: false.
- RPC event-history retention is limited.

## Status
**Proposed framework only.** This document does not establish an approved policy, completed evaluation, operational control, production readiness, certification, or independent audit.

## Future iteration
Any adoption should record the decision, accountable role, implementation reference, evidence, review date, exceptions, and verification. Preserve the distinction between implemented, documented, and proposed capabilities.
