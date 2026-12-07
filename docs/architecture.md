# PACTO — Arquitectura técnica

**PACTO**, la solución de Juanda y Santi al reto KYC/KYB de Legacy Ledger, utiliza esta arquitectura para registrar y consumir decisiones de confianza sobre Stellar. El núcleo del reto es el registro Soroban `kyc-registry`: mantiene separadas la verificación KYC del donante y la KYB de la organización receptora, con estado, vigencia, revocación y atribución del verificador. La tesorería `budget-treasury` integra esa confianza como condición de autorización de su operación contable `fund`.

El repositorio también incorpora **Proof of Spend** como modelo de trazabilidad presupuestal: vincula fuentes de financiación, presupuestos por proyecto/rubro, gastos, pagos, soportes y aprobaciones. Por tanto, PACTO responde al track KYC/KYB y se integra con la tesorería de Proof of Spend; no debe describirse como si el producto principal del reto fuera únicamente el sistema contable de Truway. La plataforma prepara y presenta transacciones, mientras Soroban aplica las reglas del contrato y publica el registro auditable.

Consulta la [visión integral de PACTO](pacto-project-overview.md) para el contexto funcional y el [pitch](pitch-kyc-kyb.md) para la explicación breve.

The design decisions are recorded in [ADR 0003](adr/0003-members-sign-proof-of-spend.md) and [ADR 0004](adr/0004-kyc-kyb-verification-registry.md).

## System overview

```text
Donors / funders
  | fund(project, source, amount)
  v
budget-treasury ---- checks donor KYC + configured foundation KYB
  |                  in one kyc-registry ledger snapshot
  +-- budgets, proposals, expenses and payments
  |     one member proposes; another member approves
  +-- Proof of Spend events --> funders, auditors, oversight bodies,
                                indexers and public explorers

Organisation members -- sign their own actions --> Truway platform
                                                   prepares transactions,
                                                   stores documents and
                                                   indexes/presents records
```

## Components

| Component | Responsibility |
|---|---|
| [`budget-treasury`](../contracts/budget-treasury) | Proof of Spend reference contract. Stores members and roles, budgets per project/line/funding source, funds per project/source, proposals and single-use supporting-document references. Enforces role checks, two-person approval, accounting constraints and the KYC/KYB funding gate. |
| [`kyc-registry`](../contracts/kyc-registry) | Stores independent donor `Kyc` and organisation `Kyb` decisions by Stellar subject address, with status and expiry ledger. Supports a primary verifier, authorised delegates, revocation, verifier rotation and public decision events. |
| [`truway-common`](../packages/common) | Shared storage TTL policy and `KycRegistryInterface` used by contracts. |
| Truway platform | Prepares transactions for members to sign, stores supporting documents off-chain, computes SHA-256 hashes, maps hashed identifiers to business context and indexes/presents events. It is not a treasury member. |
| Readers | Funders, auditors, oversight bodies and the public can inspect contract state and events without being treasury members. |
| Legacy contracts | `fund-tracker`, `expense-anchor` and `sbt-badge` are superseded by the current model. They receive no new deployments and remain only for compatibility until no longer used. |

## KYC/KYB funding gate

At construction, `budget-treasury` is bound to a registry contract and a foundation subject address. Its accounting `fund(from, project, source, amount)` entrypoint calls `is_pair_verified(donor, foundation)` in the registry. The registry checks donor `Kyc` and configured-foundation `Kyb` at the same ledger snapshot.

Funding through this entrypoint is accepted only when both records are `Approved` and their expiry ledger is strictly greater than the current ledger. A revoked, rejected, unverified or expired record causes `CounterpartyNotVerified` (error 18). The registry stores no SEP-12 customer IDs, JWTs, names or identity documents.

This is an entrypoint-level control, not a universal token-transfer firewall. Soroban cannot intercept arbitrary direct token transfers sent to the treasury address. Such a transfer does not create the treasury's project/source accounting allocation or its `project_funded` event and is not recognised as funding by the accounting model.

The registry decision is distinct from the anchor's customer-verification result. SEP-10 authenticates control of a Stellar account; it does not prove legal identity. SEP-12 returns an off-chain provider status. An authorised verifier must review the case and confirm the off-chain binding between the provider customer and Stellar subject before writing the on-chain decision. The repository includes a reviewed `kyc_attest` helper, but the historical demo approvals were written directly through `set_status`.

## Proof of Spend trust model

**Who signs.** Organisation members sign their own proposals and approvals. The platform prepares transactions but is not a member. In the current Testnet demonstration, demo signer keys are held by the platform while per-person signing is being built; those keys are Testnet-only.

**What a record proves.**
- A proposal was created by an authorised member and approved by a different member.
- The recorded expense or payment fits the budget and funding-source constraints enforced by the contract.
- The record identifies the project, line, funding source and accounting code.
- Its supporting document hash matches `receipt_hash`, and that hash is single-use within that treasury.

**What it does not prove.**
- That a Stellar address belongs to a particular real person or organisation.
- That a supporting document is genuine or that an off-ledger bank transfer/cash expense actually occurred.
- That a funding-eligibility banner or simulated `fund` call represents a completed payment.

## What each party can do

| Party | Can | Cannot |
|---|---|---|
| Admin | Propose any action; approve another member's proposal | Approve their own proposal |
| Approver | Approve or reject budgets, expenses and payments | Propose; approve membership or code changes |
| Operator | Propose expenses and payments | Approve proposals |
| Truway platform | Deploy a treasury, prepare transactions, store off-chain documents and present records | Act as a treasury member or independently approve/move funds |
| Anyone | Read public records; call permissionless funding subject to the KYC/KYB gate | Change treasury records without required authorisation |

## Expense and payment lifecycle

An off-ledger expense is proposed by an operator with its line, funding source, amount, account code and supporting-document hash. The contract checks the role, budget and single-use document constraints. A second member approves; the contract rechecks, updates accounting state and emits public events. This proves the recorded approval and document-hash association, not that an off-ledger payment settled.

For an on-ledger payment, a funder first calls `fund`; the KYC/KYB pair check runs before the allocation is recorded. A member then proposes `Pay` with the destination, line, source and supporting document. A second member approves, and the contract transfers the amount, updates balances and emits payment/proposal events.

## Upgrades and governance

An admin proposes `Upgrade(wasm_hash)` and another admin approves it. The contract emits `contract_upgraded` and then replaces its code. Storage-key compatibility must be preserved or migrated deliberately.

## Current Testnet deployment and limitations

The source of truth is [`deployments/testnet.json`](../deployments/testnet.json). As recorded on 2026-12-06, it identifies `budget-treasury` v0.5.0 and `kyc-registry` as current contracts. Both entries have `build_verified: false`: these are local Testnet builds, not SEP-55-attested release artifacts.

- Treasury membership is capped at 32 (`MAX_MEMBERS`).
- Membership and code changes require one admin approver besides the proposer; multi-admin approval, a timelock, proposal expiry and pause controls remain planned.
- The KYC/KYB gate protects `fund` only; it cannot block arbitrary direct token transfers.
- Binding a provider's SEP-12 customer to a real-world identity and Stellar address remains an off-chain, human-reviewed responsibility.
- Revocation changes active state but does not erase prior events or public metadata.
- RPC event-retention limits mean production readers need an indexer for durable history.

Internal reviews are not independent security audits.