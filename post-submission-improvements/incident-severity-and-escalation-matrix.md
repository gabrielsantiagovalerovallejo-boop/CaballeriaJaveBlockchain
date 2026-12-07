# Incident Severity and Escalation Matrix

## 1. Purpose

This matrix proposes a consistent way to classify and escalate operational, security, privacy, and financial incidents affecting a future PACTO service. It is intended to support timely decisions and clear ownership.

It is a proposed framework, not a claim that PACTO currently operates a staffed incident-response function or service-level commitments.

## 2. Severity dimensions

Assess incidents using:

- Impact on assets or transaction integrity.
- Exposure of personal or confidential information.
- Compromise of privileged authority.
- Availability of critical user or institutional workflows.
- Scope of affected users, organizations, contracts, or networks.
- Duration and ability to contain the issue.
- Confidence in the available evidence.

Severity should reflect plausible impact, not merely the number of alerts.

## 3. Proposed severity levels

| Level | Description | Example |
|---|---|---|
| SEV-1 Critical | Active or credible threat to privileged authority, material assets, or highly sensitive data | Suspected compromised privileged key |
| SEV-2 High | Significant integrity, privacy, or availability impact requiring coordinated response | Incorrect verification state affecting critical operations |
| SEV-3 Moderate | Limited impact with a defined workaround and no evidence of systemic compromise | RPC provider outage affecting a read-only view |
| SEV-4 Low | Minor defect, documentation issue, or non-urgent degradation | Incorrect explanatory label with no state impact |

These levels are proposed and must be adapted to the institution's actual risk appetite and operating capacity.

## 4. Escalation ownership

A future response model should identify:

- Incident coordinator.
- Technical responder.
- Contract or wallet authority owner.
- Privacy or data-protection contact.
- Institutional decision-maker.
- Communications owner.
- Evidence custodian.

One person may hold multiple roles in a small team, but conflicts and capacity limits should be recorded.

## 5. Initial response

1. Record time detected and reporter.
2. Preserve relevant evidence and avoid destructive troubleshooting.
3. Assess immediate exposure and affected components.
4. Assign provisional severity.
5. Notify the responsible owner.
6. Apply authorized containment measures.
7. Reassess severity as evidence changes.
8. Record decisions and communications.
9. Track recovery and corrective actions.
10. Complete a post-incident review for material events.

## 6. PACTO-specific scenarios

Potential scenarios include compromised verifier or administrative authority, incorrect KYC/KYB state, misleading anchor response, RPC outage or incomplete event history, unexpected token transfer outside the `fund` path, deployment mismatch, and exposure of off-chain identity evidence.

The `fund` verification gate must not be assumed to cover direct token transfers. A simulated transaction must not be classified as a confirmed on-chain incident without supporting network evidence.

## 7. Communication principles

Communications should state what is known, what remains uncertain, what systems or users may be affected, what actions are underway, and when the next update is expected. Avoid speculation, premature attribution, and unsupported claims of data loss or recovery.

External notifications must follow the institution's approved legal and contractual obligations. This matrix does not define jurisdiction-specific notification deadlines.

## 8. Closure criteria

Close only when containment is verified, service or process status is understood, evidence is preserved, affected decisions are reviewed, and corrective actions have owners. A closed incident may still have residual risk or follow-up work.

## 9. Adoption checklist

- [ ] Approve severity definitions and examples.
- [ ] Assign incident roles and backups.
- [ ] Define notification paths.
- [ ] Establish evidence preservation steps.
- [ ] Document containment authority.
- [ ] Define communication approval.
- [ ] Track corrective actions.
- [ ] Exercise scenarios and revise the matrix.

## 10. Status

This is a proposed escalation model. It does not establish an active on-call rotation, guaranteed response times, or a functioning incident-response team.
