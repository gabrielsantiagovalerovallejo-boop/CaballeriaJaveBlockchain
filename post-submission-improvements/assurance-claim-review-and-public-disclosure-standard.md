# Assurance Claim Review and Public Disclosure Standard

## Purpose and status

This standard proposes a review process for statements made about PACTO's security, identity verification, financial traceability, deployment, testing, and institutional readiness. Its purpose is to keep public claims proportional to verifiable evidence.

It does not assert that PACTO has received a certification, external audit, or production approval.

## Claim categories

Classify each material statement as one of:

- Capability: what the system is designed to do.
- Implementation: what exists in the source or deployed configuration.
- Test result: what a defined test demonstrated.
- Operational observation: what occurred in a real execution.
- Independent assurance: what an independent reviewer examined.
- Roadmap or proposal: what may be developed later.

Do not present a proposal as an implemented capability or a simulation as an operational event.

## Claim review questions

Before publication, ask:

1. What exactly is being claimed?
2. Which version, network, and component does it concern?
3. What evidence directly supports it?
4. What does the evidence not prove?
5. Is the wording likely to imply broader assurance?
6. Are important exclusions disclosed?
7. Who approved the statement and when should it be reviewed again?

## PACTO wording safeguards

Prefer precise statements such as “the fund entry point checks the required KYC/KYB pair” over broad claims that “all transfers are verified.” State that SEP-10 proves account control, not legal identity. Describe SEP-12 as an external evidence exchange requiring human review in the documented workflow. Identify the MVP as deployed on Stellar Testnet and the demo as read-only.

Do not claim that funds were transferred based solely on simulations. Do not describe the deployment manifest's build verification status as verified when it is marked false.

## Public disclosure record

For each material claim, preserve wording, publication location, supporting evidence, owner, review date, and correction history. If a claim becomes inaccurate after a change, update it promptly and preserve the correction record.

## Adoption checklist

- [ ] Inventory material public claims.
- [ ] Classify each claim by evidence type.
- [ ] Link claims to exact source and version.
- [ ] Review implied scope and exclusions.
- [ ] Approve wording through an accountable role.
- [ ] Reassess claims after material changes.
- [ ] Correct inaccurate statements transparently.

## Status note

This standard is proposed. It does not validate any existing public claim or confer independent assurance.