# Corrective Action and Remediation Verification Framework

## Purpose and status

This framework proposes how findings, defects, control gaps, and incidents should be converted into tracked corrective actions and verified closure. It does not claim that all PACTO findings have been remediated or independently retested.

## Lifecycle

1. Register the finding with a stable identifier.
2. Describe the observed condition and supporting evidence.
3. Identify the affected requirement, component, or risk.
4. Determine root cause where evidence permits.
5. Assign severity, owner, and target date.
6. Define corrective and preventive actions.
7. Implement the approved change through normal review.
8. Test the correction against explicit acceptance criteria.
9. Obtain independent or separate review where appropriate.
10. Record residual risk and close or reopen the finding.

## Closure evidence

A finding should not be closed solely because a code change or documentation update was committed. Closure requires evidence that the stated acceptance condition was met, the relevant scope was retested, and remaining limitations were recorded.

## Root-cause discipline

Distinguish root cause from contributing factors and symptoms. If evidence is insufficient, label the cause as unknown or provisional rather than inventing certainty.

## PACTO-specific application

Internal audit identifiers and documented findings should retain their original references. A new document should not imply that BT-07 through BT-09 or KR-01/KR-02 have been independently resolved. Any remediation claim must link to the change and verification evidence.

## Metrics

Useful measures may include open findings by severity, age, overdue actions, reopened findings, verified closures, and residual risks. Report the population and period; do not optimize for closing counts at the expense of evidence quality.

## Adoption checklist

- [ ] Assign stable finding identifiers.
- [ ] Link each finding to evidence and risk.
- [ ] Assign accountable owners and dates.
- [ ] Define testable closure criteria.
- [ ] Verify corrective actions after implementation.
- [ ] Record residual risk and reopen failures.
- [ ] Preserve an auditable history.

## Status note

This framework is proposed. It does not certify remediation or replace an independent audit.