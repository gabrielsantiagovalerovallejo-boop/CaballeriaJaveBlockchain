# KYC/KYB Reviewer Decision Governance

## 1. Purpose

This document proposes governance controls for human decisions that determine whether donor KYC or foundation KYB evidence is accepted, rejected, or requires further review. It focuses on decision quality, accountability, consistency, and separation between external evidence and on-chain status.

It does not claim that PACTO currently operates a formal review board, automated identity verification, or a legally accredited identity service.

## 2. Decision principles

A reviewer decision should be:

- Based on defined evidence and documented criteria.
- Attributable to an authorized reviewer.
- Limited to the purpose and scope of the verification.
- Reproducible from preserved evidence and decision rationale.
- Subject to conflict-of-interest and escalation controls.
- Correctable when material evidence changes.
- Clearly distinguished from legal identity certification.

## 3. Roles

A future institutional process may distinguish:

| Role | Responsibility |
|---|---|
| Applicant or submitting party | Supplies required evidence |
| Intake operator | Checks completeness without deciding the outcome |
| Reviewer | Evaluates evidence against approved criteria |
| Approver | Reviews higher-risk or exceptional decisions |
| On-chain operator | Executes an authorized status action |
| Auditor or independent reviewer | Samples decisions and evaluates control operation |

Small teams may need combined roles, but should document the limitation and use compensating review for sensitive decisions.

## 4. Evidence review

Reviewers should record the evidence source, date received, relevant identifiers, completeness, validity period if applicable, discrepancies, and limitations. Avoid retaining more personal information than necessary for the stated verification purpose.

An external SEP-12 response is an input to human review, not an automatic attestation in the documented PACTO workflow. A positive response must not be described as an on-chain approval unless the corresponding authorized contract action is separately evidenced.

## 5. Decision outcomes

Use a controlled vocabulary defined by the institution, such as:

- Approved.
- Rejected.
- Pending additional evidence.
- Escalated.
- Expired or requires renewal.
- Suspended pending review.

The exact values and transitions must match the actual contract implementation before this vocabulary is presented as an on-chain state model.

## 6. Decision record

A decision record should include:

- Case identifier.
- Subject reference using the minimum necessary identifier.
- Verification type: KYC or KYB.
- Evidence references and sources.
- Criteria applied and review date.
- Reviewer and approver roles.
- Decision and rationale.
- Conditions, expiry, or reassessment trigger.
- Related contract transaction, if one occurred.
- Any dissent, exception, or escalation.

Do not store secret wallet material or unnecessary copies of identity documents in public records.

## 7. On-chain execution boundary

The current project description distinguishes human review from on-chain state changes. Historical registry approvals were written using `set_status`; SEP-12 responses were not automatically synchronized through `kyc_attest`. Preserve this distinction in audit records.

The treasury's `fund` path checks `is_pair_verified` for the required approved/current donor KYC and foundation KYB states. This does not establish that direct token transfers are universally gated.

## 8. Quality assurance

A future quality program may sample decisions for completeness, consistency, timeliness, conflict handling, and evidence sufficiency. Sampling results should identify the population, period, sample method, exceptions, and limitations.

## 9. Appeals and corrections

Define how an applicant can submit corrected evidence, request reconsideration, or report an error. Preserve the prior decision and create a linked subsequent decision rather than silently overwriting the history.

## 10. Adoption checklist

- [ ] Define reviewer eligibility and authority.
- [ ] Publish decision criteria and evidence requirements.
- [ ] Separate intake, review, approval, and execution where feasible.
- [ ] Record rationale and evidence references.
- [ ] Define escalation, expiry, and reconsideration.
- [ ] Sample decisions for consistency.
- [ ] Keep external anchor responses distinct from on-chain decisions.
- [ ] Validate terminology against actual contract states.

## 11. Status

This is a proposed governance model. It does not establish institutional accreditation, legal identity assurance, or an implemented reviewer workflow.
