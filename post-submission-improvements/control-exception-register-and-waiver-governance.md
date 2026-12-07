# Control Exception Register and Waiver Governance

## Purpose and status

This document proposes a controlled method for recording deviations from approved requirements, policies, or control expectations. It prevents temporary exceptions from becoming invisible permanent practice.

It does not claim that PACTO currently operates a formal exception committee or waiver process.

## What qualifies as an exception

Examples include an unavailable control, incomplete evidence, temporary access expansion, unsupported integration behavior, unresolved test failure, or a deviation from an approved procedure.

A documented limitation of the MVP is not automatically an approved waiver. Record it accurately and identify who has authority to accept the associated risk.

## Required register fields

| Field | Description |
|---|---|
| Exception ID | Stable reference |
| Requirement or control | Affected expectation |
| Description | What differs and why |
| Scope | Components, users, data, or environment |
| Risk | Potential impact and likelihood |
| Compensating measure | Temporary alternative, if any |
| Owner | Person or role responsible |
| Approver | Authorized risk decision-maker |
| Start and expiry | Validity period |
| Remediation plan | Steps and target date |
| Closure evidence | Proof that the exception ended |

## Approval principles

Exceptions should be explicit, time-bounded, proportionate, and approved by an accountable authority. High-impact exceptions may require independent review. No exception should authorize exposure of private keys or concealment of a material limitation.

## Review and expiry

Review open exceptions at a defined cadence and before expiry. Renewals require a fresh rationale and approval. Expired exceptions should be escalated rather than treated as implicitly extended.

## PACTO-specific application

Examples that should remain visible include the read-only nature of the demo, Testnet-only scope, build verification limitations, limited RPC event retention, and the fact that direct token transfers may bypass the fund verification path. These are scope and assurance facts, not defects that documentation can waive away.

## Adoption checklist

- [ ] Define who may approve exceptions.
- [ ] Create stable exception identifiers.
- [ ] Record risk, scope, and compensating measures.
- [ ] Set expiry and review dates.
- [ ] Track remediation to closure.
- [ ] Escalate expired or high-risk exceptions.
- [ ] Preserve closure evidence.

## Status note

This is a proposed governance process, not an active waiver register or approval.