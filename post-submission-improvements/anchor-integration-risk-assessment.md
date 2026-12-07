# Anchor Integration Risk Assessment

## 1. Purpose

This document provides a structured assessment of risks introduced by external Stellar anchors and SEP-12 identity-data exchange. It focuses on trust boundaries, response interpretation, service availability, data protection, and the human decision that precedes any on-chain status change.

It is a proposed assessment framework, not a claim that an anchor is continuously integrated or that identity decisions are automated.

## 2. Integration context

An anchor may provide an external identity-verification interface or response. That response is evidence from an external party. It is not itself equivalent to a PACTO registry state, a legal determination by PACTO, or an on-chain attestation.

The documented workflow requires human review before an on-chain decision. Historical SEP-12 responses marked `ACCEPTED` were not automatically synchronized through `kyc_attest`.

## 3. Risk categories

| Risk | Example concern | Candidate control |
|---|---|---|
| Identity mismatch | Response relates to a different subject | Verify subject and correlation identifiers |
| Stale response | Decision based on outdated information | Record response time and validity |
| Anchor compromise | Malicious or altered response | Independent source assurance and escalation |
| Service outage | Verification cannot be completed | Pending state and documented fallback |
| Schema drift | Fields or semantics change | Versioned integration specification |
| Privacy leakage | Excess identity data is shared | Data minimization and access controls |
| Replay or duplication | Old response reused as new evidence | Correlation, timestamps, and case linkage |
| Ambiguous status | External status misunderstood | Human review and controlled mapping |
| Vendor dependency | Service terms or availability change | Exit and continuity planning |

## 4. Trust and evidence requirements

For each response, a future process should record the anchor identity, protocol/version context, correlation reference, receipt time, subject reference, response status, relevant fields, reviewer, and decision rationale. Preserve the response according to privacy and retention requirements.

Do not treat a successful transport exchange as proof that the content is accurate or that the subject's legal identity has been independently established.

## 5. Human review controls

Reviewers should confirm that the response belongs to the correct case, understand the meaning of the status, identify missing or contradictory information, apply approved criteria, and record the decision. Higher-risk cases may require a second reviewer.

The on-chain status change must be separately authorized and evidenced. Keep the anchor response, human decision, and contract transaction as three distinct records.

## 6. Availability and failure handling

Define outcomes for timeout, unavailable service, malformed response, unsupported status, duplicate response, and uncertain subject match. Failure to obtain a response should not be interpreted as rejection or approval unless an approved policy explicitly defines that result.

Avoid automatic retries that could create duplicate case activity without correlation and idempotency controls.

## 7. PACTO-specific boundaries

SEP-10 proves control of a Stellar account, not legal identity. SEP-12 is an external evidence exchange and should not be described as a trustless identity oracle. The current MVP does not demonstrate automatic anchor-to-registry synchronization.

## 8. Adoption checklist

- [ ] Identify anchor and protocol version.
- [ ] Document data fields and processing purpose.
- [ ] Assess anchor assurance and dependency risks.
- [ ] Define correlation and replay protections.
- [ ] Establish human review and escalation.
- [ ] Separate response, decision, and on-chain execution evidence.
- [ ] Define outage and schema-change procedures.
- [ ] Reassess privacy and vendor risk after changes.

## 9. Status

This document proposes an assessment method. It does not certify any anchor, prove an active production integration, or claim automated identity verification.
