# External Dependency Exit and Portability Plan

## 1. Purpose

This plan proposes how PACTO could reduce operational lock-in and prepare for the loss, replacement, or material change of an external service. Relevant dependencies may include RPC providers, SEP-12 anchors, hosting, wallet tooling, build infrastructure, and monitoring services.

This is a planning reference, not a claim that the project currently has a multi-provider architecture or tested provider migration.

## 2. Dependency inventory

For each dependency, record its function, provider, data handled, credentials required, criticality, failure impact, contract or protocol coupling, replacement candidates, export options, and accountable owner.

Do not publish credentials or secret configuration values.

## 3. Portability dimensions

Evaluate whether the project can move:

- Network queries and event retrieval to another RPC provider.
- Identity-evidence exchange to another compatible anchor.
- Frontend hosting to another platform.
- Build and release processes to another environment.
- Operational records and archives to institution-controlled storage.

Portability is not guaranteed by protocol compatibility alone. Provider-specific APIs, retention behavior, authentication, rate limits, data formats, and contractual restrictions may create migration work.

## 4. Exit triggers

Potential triggers include sustained outage, security incident, unacceptable privacy terms, service discontinuation, material price or policy change, loss of required data access, or institutional decision.

Define who can authorize exit and how urgency is assessed.

## 5. Exit procedure

1. Confirm the trigger and decision authority.
2. Identify affected workflows and data.
3. Preserve required records and evidence.
4. Review export completeness and format.
5. Select and assess the replacement.
6. Test compatibility in a non-production environment.
7. Validate network, contract, and identity semantics.
8. Update operational references and user communications.
9. Switch dependencies under an approved change plan.
10. Monitor and reconcile after migration.
11. Revoke obsolete credentials and access.
12. Record residual risks and lessons learned.

## 6. Anchor-specific considerations

A replacement anchor may have different evidence fields, status semantics, response timing, and assurance practices. Do not map statuses mechanically without reviewing meaning and preserving human decision authority.

The documented PACTO workflow requires human review of SEP-12 responses before an on-chain decision. A provider exit must preserve that distinction.

## 7. RPC-specific considerations

A new RPC provider may have different event-history retention, pagination, indexing delay, and rate limits. Validate historical coverage and transaction interpretation before relying on it for audit or reporting.

A provider change does not automatically create a complete historical archive.

## 8. Exit readiness evidence

Maintain a dependency register, data export procedure, configuration inventory without secrets, replacement assessment, test evidence, rollback or fallback decision, stakeholder communication, and credential revocation record.

## 9. Adoption checklist

- [ ] Inventory critical external services.
- [ ] Identify data and credentials tied to each service.
- [ ] Assess portability and exit constraints.
- [ ] Define triggers and decision authority.
- [ ] Document export and replacement procedures.
- [ ] Test compatibility and historical-data coverage.
- [ ] Revoke obsolete access after migration.
- [ ] Review residual dependency concentration.

## 10. Status

This plan does not assert that PACTO has provider redundancy, tested migration, or a vendor-neutral abstraction layer.
