# Privacy Impact Assessment Methodology

## 1. Purpose and status

This methodology describes how a future PACTO operator could assess privacy risks before introducing a new data collection, identity-verification flow, integration, or reporting capability. It is a proposed governance method, not a legal opinion, certification, or evidence that a privacy impact assessment has been completed.

PACTO is a Stellar Testnet MVP. The methodology must not be interpreted as confirmation that production personal-data processing is occurring.

## 2. When to assess

Perform a documented assessment before a material change involving:

- Collection or processing of identity or organizational evidence.
- New KYC/KYB fields, status categories, or verifier roles.
- New SEP-12 anchor or other third-party integration.
- Linking wallet addresses to identifiable people or organizations.
- New analytics, monitoring, or public reporting.
- Data sharing, retention, deletion, or cross-border access changes.
- A suspected privacy incident or newly identified re-identification risk.

Reassess when purpose, data categories, recipients, or technical architecture materially change.

## 3. Assessment stages

1. Describe the proposed processing and its purpose.
2. Identify data subjects and categories of information.
3. Map collection, transmission, storage, access, disclosure, and deletion.
4. Identify controllers, processors, service providers, and decision-makers as applicable.
5. Assess necessity and proportionality.
6. Identify threats, misuse scenarios, and foreseeable harms.
7. Evaluate safeguards and residual risk.
8. Obtain review from the accountable institutional role.
9. Record the decision and conditions for proceeding.
10. Reassess after implementation or material change.

## 4. Data-flow inventory

For each data element, record:

| Field | Assessment question |
|---|---|
| Data category | What information is handled? |
| Purpose | Why is it necessary? |
| Source | Who or what supplies it? |
| Destination | Which systems or roles receive it? |
| Storage | Where and in what form is it retained? |
| Access | Who can view or change it? |
| Sharing | Is it disclosed to an external party? |
| Retention | How long is it needed and why? |
| Deletion | How is disposal handled and evidenced? |
| Sensitivity | What harm could disclosure cause? |

Distinguish public blockchain data from off-chain identity evidence. Public visibility does not eliminate privacy risk: wallet activity may be linkable to people through external information.

## 5. Risk analysis

Consider unauthorized access, accidental disclosure, excessive collection, purpose expansion, re-identification, inaccurate records, inappropriate retention, compromised third parties, and misleading verification claims.

Assess severity and likelihood using a consistent qualitative scale. Explain assumptions and uncertainty rather than presenting unsupported numerical precision.

## 6. PACTO-specific boundaries

- SEP-10 establishes control of a Stellar account; it does not establish legal identity.
- SEP-12 anchor responses require human review before an on-chain decision in the documented workflow.
- Do not place identity documents, private keys, seeds, or sensitive verifier notes in public repositories.
- On-chain status records and wallet addresses may create linkability risks even when direct identity attributes are absent.
- RPC event retention is provider-dependent; do not promise permanent deletion or complete erasure of public ledger records.

## 7. Safeguard options

Depending on the actual architecture and legal requirements, consider data minimization, purpose limitation, role-based access, encryption in transit and at rest, separation of identity evidence from public identifiers, limited retention, access logging, human review, correction procedures, and vendor oversight.

A safeguard should be described as implemented only when its operation has been verified.

## 8. Decision record

The assessment should record scope, data flows, risks, safeguards, residual risks, reviewer, decision, conditions, and reassessment trigger. Possible outcomes include proceed, proceed with conditions, redesign, defer, or reject.

## 9. Adoption checklist

- [ ] Define processing purpose and scope.
- [ ] Map personal and potentially linkable data.
- [ ] Identify all recipients and service providers.
- [ ] Evaluate necessity and proportionality.
- [ ] Assess privacy threats and likely harms.
- [ ] Document safeguards and residual risks.
- [ ] Obtain accountable review before material rollout.
- [ ] Reassess when processing changes.

## 10. Limitations

This methodology does not establish legal compliance in any jurisdiction, replace counsel, or prove that PACTO has completed a privacy impact assessment.
