# KYC/KYB Implementation Proposal

**Status:** Proposed

## Objective

Introduce identity verification for individuals (KYC)
and organizations (KYB) within the Stellar ecosystem.

The implementation should evaluate SEP-12 integration
while preserving the security and privacy guarantees
of the existing Soroban contracts.

This document describes planned work, not implemented
functionality or regulatory compliance certification.

## Stellar protocol requirements

| Standard | Responsibility |
| --- | --- |
| SEP-1 | Service discovery |
| SEP-9 | Standard KYC and KYB fields |
| SEP-10 | Stellar account authentication |
| SEP-12 | Customer information management |
| SEP-45 | Contract account authentication |

SEP-12 operates as an off-chain REST API rather than
a Soroban smart contract.

Reference:
https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0012.md

## Proposed architecture

Separate identity verification into three components:

- Off-chain verification: customer information,
  authentication and SEP-12 interactions.
- On-chain attestations: authorization, verification
  validity, expiration and revocation.
- Integration: typed interfaces and synchronization
  between verification services and contracts.

Evaluate the existing sbt-badge contract before
introducing a dedicated identity registry.

Record the final architectural decision in an ADR.

## Security and privacy

- Keep personally identifiable information off-chain.
- Restrict attestations to authorized issuers.
- Prevent unauthorized verification state changes.
- Define explicit expiration and revocation policies.
- Isolate customer records.
- Minimize publicly accessible verification metadata.
- Evaluate Soroban storage TTL independently of
  verification expiration.

An attestation represents a trusted issuer's claim,
not independent proof of identity authenticity.

## Test-driven development

Follow the Red-Green-Refactor cycle.

Required test scenarios:

- Authorized and unauthorized attestation issuance.
- Independent KYC and KYB verification.
- Unknown, expired and revoked attestations.
- Unauthorized revocation attempts.
- Verification lifecycle events.
- Customer record isolation.
- Idempotent synchronization.
- Regression tests for existing contracts.

Each functional commit should include relevant tests
and preserve a passing test suite.

Review Soroban snapshots and maintain the existing
formatting, linting and testing conventions.

## Implementation roadmap

### Proposed team responsibilities

| Component | Responsibility |
| --- | --- |
| Smart contracts | Attestations, authorization and lifecycle |
| Off-chain verification | SEP-12, authentication and customer data |
| Integration | Bindings, synchronization and end-to-end tests |

Each contributor owns the tests and documentation
associated with their component.

### Acceptance criteria

- [ ] Architecture and interfaces reviewed.
- [ ] Applicable Stellar standards identified.
- [ ] Sensitive identity data remains off-chain.
- [ ] Verification lifecycle and authorization tested.
- [ ] Existing contract behavior preserved.
- [ ] Conventional Commits and peer review followed.
- [ ] Integrated workflow validated on testnet.

### Open decisions

- Dedicated registry versus existing sbt-badge.
- Ownership of the SEP-12 service.
- Verification provider selection.
- Trusted issuer governance.
- Credential expiration and renewal policies.
- Integration requirements for existing contracts.

All architectural decisions remain subject to team review.
