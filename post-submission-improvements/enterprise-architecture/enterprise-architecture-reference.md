# Enterprise Architecture Reference

## Purpose
Ofrecer una vista empresarial de capacidades, actores, procesos y componentes relacionados con PACTO.

## Project context
PACTO (Caballería Javeriana Blockchain) is documented as an MVP demonstration on Stellar Testnet. Its Soroban components include kyc-registry and budget-treasury. The web demo is read-only. This document is a complementary planning and reference artifact; it does not modify or extend the implementation.

## Scope
Separar capacidades actuales del MVP de capacidades institucionales hipotéticas; mapear UI demo, contratos Soroban y dependencias externas sin atribuirles operación productiva.

## Assessment structure
- **Current evidence:** identify the exact repository artifact, contract interface, test, simulation, configuration, or documentation supporting each statement.
- **Proposed practice:** describe a control, process, role, metric, or decision that could be adopted in a future iteration.
- **Open question:** record information that requires confirmation by the project team or an institution.
- **Evidence owner:** leave the responsible role or person unassigned until formally designated.

## PACTO-specific considerations
- KYC/KYB registry states are recorded through explicit contract operations; do not imply automatic identity verification.
- SEP-10 demonstrates control of a Stellar account, not legal identity.
- SEP-12 anchor responses require human review before an on-chain decision; an ACCEPTED response did not automatically invoke kyc_attest.
- The documented fund checks are simulations with --send=no, not broadcast funding transactions.
- Direct token transfers may bypass the fund gate; do not describe the gate as universal token-transfer enforcement.
- The demo is read-only, deployment evidence is limited to Stellar Testnet, and active deployment manifest builds are marked build_verified: false.
- RPC event-history retention is limited; historical reconstruction should state its data-source and retention limitations.

## Suggested deliverable
Use this document as a framework or checklist. For each future adoption, record the decision, scope, accountable role, implementation reference, evidence, review date, exceptions, and unresolved limitations. Do not mark a recommendation as operational until it is approved, implemented, and verified.

## Status and limitations
**Status: proposed documentation framework.** This file does not establish an approved institutional policy, completed assessment, production control, external certification, independent audit, or implemented product capability. Any score, threshold, owner, approval, or operational result must be supplied from verifiable evidence rather than assumed.

## Relationship to future iterations
Changes arising from this framework should be evaluated separately, documented through an explicit decision, and tested before being described as implemented. Any future repository change must preserve the distinction between implemented, documented, and proposed capabilities.
