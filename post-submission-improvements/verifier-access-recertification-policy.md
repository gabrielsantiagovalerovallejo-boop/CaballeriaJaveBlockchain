# Verifier Access Recertification Policy

## 1. Purpose

This policy proposes periodic review of people and accounts that hold verifier, administrator, or other privileged authority in a future PACTO operating environment. Its goal is to ensure that authority remains necessary, assigned, and understood.

This is a proposed policy. It does not claim that PACTO currently has a production verifier directory, automated access reviews, or an institutional recertification process.

## 2. Scope

The policy should cover:

- KYC and KYB decision-makers.
- Accounts authorized to change registry status.
- Contract administration or upgrade authorities, if present.
- Deployment operators.
- Wallet custodians and transaction approvers.
- Off-chain systems with access to identity evidence.
- Service accounts and integration credentials.

The actual authority inventory must be derived from deployed contract configuration and operational systems, not assumed from role names in documentation.

## 3. Core principles

- Least privilege: grant only the authority needed for a defined role.
- Named accountability: every privileged identity has an accountable owner.
- Time-bounded access: temporary authority has an expiry or review date.
- Separation of duties: avoid unilateral control over sensitive end-to-end processes where feasible.
- Prompt revocation: remove access when role, employment, or need ends.
- Evidence: preserve review decisions and changes without exposing secrets.

## 4. Recertification procedure

1. Produce an inventory of privileged identities and permissions.
2. Identify the business owner and technical authority for each entry.
3. Confirm the person or service still requires the access.
4. Verify role assignment and approval evidence.
5. Check for excessive, dormant, duplicated, or conflicting privileges.
6. Confirm recovery and incident contacts.
7. Approve, modify, suspend, or revoke access.
8. Record the decision and completion date.
9. Verify that changes took effect in the relevant system.
10. Track unresolved exceptions to closure.

## 5. Review triggers

In addition to scheduled reviews, trigger a review after staff departure, role change, suspected credential compromise, institutional restructuring, contract deployment, verifier incident, or material change to authorization logic.

## 6. Evidence register

Record identity or service identifier, role, permission scope, system or contract, approving owner, grant date, last review date, decision, exceptions, revocation evidence, and next review date. Never include private keys, seeds, passwords, or recovery phrases.

## 7. PACTO-specific considerations

The KYC/KYB registry and treasury authorization boundary should be assessed separately. The treasury `fund` path checks pair verification, while direct token transfers may bypass that path. Recertification should therefore inventory actual contract authorities and off-chain access rather than assume the `fund` check is a complete access-control system.

SEP-10 account control is not proof of legal identity or institutional employment. A wallet address should not be treated as a verified staff identity without an appropriate separate process.

## 8. Exceptions and escalation

Any access that cannot be justified should be reduced or suspended pending review, subject to safe operational continuity. Emergency access should be time-bounded, logged, and reviewed after use.

## 9. Adoption checklist

- [ ] Inventory all privileged identities and service accounts.
- [ ] Map actual on-chain and off-chain permissions.
- [ ] Assign an accountable owner to each privilege.
- [ ] Define review frequency and trigger events.
- [ ] Establish approval and revocation evidence.
- [ ] Track temporary and emergency access.
- [ ] Verify completed changes.
- [ ] Review exceptions and residual risk.

## 10. Status

This policy is a proposal. It does not assert that recertification, automated access governance, or privileged-access management is currently implemented.
