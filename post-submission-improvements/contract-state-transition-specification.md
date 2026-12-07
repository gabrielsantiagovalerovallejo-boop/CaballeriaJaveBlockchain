# Contract State Transition Specification

## 1. Purpose

This document defines a method for describing and reviewing state transitions in PACTO's Soroban contracts. Its goal is to make preconditions, authorized actors, state changes, emitted evidence, and failure behavior explicit.

It is a specification template and review aid. It does not replace the deployed contract interface, source code, tests, or a formal verification result.

## 2. Scope

The primary state domains considered are:

- KYC status associated with a donor or account.
- KYB status associated with a foundation or organization.
- The pair-verification decision used by the treasury's `fund` path.
- Treasury funding operations and their observable outcomes.

The exact enum values, storage keys, authorization requirements, and event payloads must be confirmed against the current contract source before this document is used as an implementation-level specification.

## 3. State model principles

Every state transition should define:

1. Current state and requested next state.
2. Actor or authority allowed to request the transition.
3. Preconditions and authorization checks.
4. Whether the transition is valid, idempotent, or rejected.
5. Persistent storage changes.
6. Events emitted and their meaning.
7. Failure behavior and whether any partial state can remain.
8. How clients and auditors can observe the result.

A UI label is not authoritative state. A cached value or external anchor response must not be confused with the state stored by a contract.

## 4. Identity status transitions

For each KYC and KYB status, maintain an implementation-derived transition table. The table should be completed only after inspecting the contract's actual status type and transition function.

| Dimension | Required specification |
|---|---|
| Subject | Account, donor, or organization |
| Current status | Exact stored value |
| Requested status | Exact proposed value |
| Authorized caller | Role or account checked by contract |
| Preconditions | Required fields and policy conditions |
| Result | Persisted state or rejected call |
| Event | Exact event name and attributes |
| Evidence | Transaction and source references |
| Reversal | Whether and how a later status change is possible |

Do not assume that an approval can be reversed, that all status values are reachable, or that transitions are monotonic without verifying code.

## 5. Pair verification and treasury gate

The current design description states that the treasury's `fund` path calls `is_pair_verified` to check that donor KYC and foundation KYB are approved and current. A state-transition specification should record the precise behavior of that check, including how missing, expired, revoked, or otherwise non-approved records are handled.

This gate applies to the documented `fund` path. It must not be represented as a universal token-transfer restriction because direct token transfers may bypass that path.

## 6. Funding operation state

For every funding attempt, distinguish at least:

- Constructed: transaction data prepared locally.
- Simulated: execution evaluated without broadcast.
- Submitted: transaction sent to the network.
- Confirmed success: network result establishes successful execution.
- Confirmed failure: network result establishes failed execution.
- Unknown or pending: outcome is not yet reliably established.

These are evidence/reporting categories, not a claim that the current contract stores a lifecycle state machine with these labels.

The submitted test evidence includes `--send=no` simulations. Those must remain classified as simulations rather than successful on-chain funding events.

## 7. Event and history requirements

For each transition, document event names and attributes from the source code. Record whether the event is sufficient to reconstruct the relevant decision or whether current contract storage must also be queried.

RPC event history may have provider-specific retention limits. A consumer should not assume that an RPC endpoint provides a permanent, complete archive. If long-term evidence is required, define a separately governed archival process and validate its completeness.

## 8. Negative and boundary cases

A test plan should include:

- Unauthorized transition attempt.
- Unknown subject or missing state.
- Repeated request for the current state.
- Unsupported next state.
- Expired or revoked verification.
- Donor approved but foundation not approved.
- Foundation approved but donor not approved.
- Missing or inconsistent configuration.
- Funding simulation versus broadcast behavior.
- Direct token transfer path, clearly separated from the `fund` gate.

Test outcomes must be recorded as actual results, not inferred from this proposed list.

## 9. Change control

Changes to status values, authorization, storage, events, or pair-verification semantics should require:

- Updated transition specification.
- Compatibility analysis for clients and indexers.
- Updated tests and negative-path evidence.
- Review of historical event interpretation.
- Explicit release and deployment records.

## 10. Status and limitations

This document does not assert that a formal state machine, model checker, exhaustive transition test suite, or event archive currently exists. Exact behavior must be verified against the repository's source and the deployed Testnet contracts before this reference is treated as normative.
