# Wallet Security Threat Model

## 1. Purpose and status

This document describes a threat-modeling method for wallet interactions in PACTO. It identifies assets, trust boundaries, threats, and candidate mitigations. It is a design and review reference, not a claim that the controls below are implemented or that the application has undergone an independent security assessment.

PACTO is a Stellar Testnet MVP. The public demo is read-only. Any future transaction-capable interface or production deployment would require a fresh threat review.

## 2. Assets to protect

- Secret seeds, private keys, and recovery phrases held by users or authorized operators.
- User control of Stellar accounts and the integrity of transaction approvals.
- Contract administrative authority and verifier permissions.
- Correctness of KYC/KYB status checks used by the treasury contract.
- Donation amount, asset, destination, and transaction intent.
- Public keys, contract identifiers, network identifiers, and deployment metadata.
- User privacy and off-chain identity evidence.
- Availability and integrity of RPC, wallet, anchor, and frontend dependencies.

Public blockchain data is not confidential merely because it is difficult to interpret. Off-chain identity records and secret signing material require separate protection.

## 3. Trust boundaries

A future transaction flow may cross these boundaries:

1. User device and browser.
2. Wallet extension or external wallet application.
3. PACTO frontend and any backend services.
4. Stellar RPC provider and network.
5. Soroban contracts and token contracts.
6. KYC/KYB verifier and external SEP-12 anchor.
7. Institutional operators and administrative workstations.

Each boundary has different authority. A frontend can prepare a transaction but should not be trusted to protect a user's secret key. An RPC provider can supply transaction and event data, but its retention and completeness must be understood. An anchor response is evidence for human review, not an automatic on-chain attestation in the current described workflow.

## 4. Threat scenarios

| Threat | Potential impact | Candidate control |
|---|---|---|
| Malicious frontend or injected script | Transaction manipulation or credential theft | Minimize third-party scripts; review dependencies; use wallet confirmation |
| Phishing wallet prompt | User signs an unintended transaction | Human-readable intent and independent transaction review |
| Compromised operator key | Unauthorized privileged actions | Least privilege, key custody controls, rotation and incident process |
| Wrong network or contract | Funds or calls sent to unintended destination | Explicit network and contract verification |
| RPC response manipulation or outage | Incorrect display or unavailable service | Cross-check critical data and communicate provider limitations |
| Replay or stale transaction intent | Duplicate or unintended action | Nonce/sequence and expiry semantics appropriate to protocol |
| Malicious or erroneous verifier decision | Incorrect KYC/KYB state | Separation of duties, evidence review, decision audit trail |
| Anchor account compromise | False or misleading identity evidence | Independent review and verifier accountability |
| Secret leakage in repository or logs | Account compromise | Secret scanning, restricted logs, repository hygiene |
| Direct token transfer bypassing business flow | Incomplete policy enforcement | Clearly disclose the scope of contract-level controls |

## 5. Security assumptions and non-assumptions

The threat model must state assumptions explicitly. For the current MVP:

- SEP-10 proves control of a Stellar account in the authentication flow; it does not prove legal identity.
- SEP-12 anchor responses require human review before an on-chain decision.
- The treasury `fund` path checks `is_pair_verified`; this does not establish that all token transfers are gated.
- The demo is read-only and should not be represented as a production signing interface.
- RPC event history may be subject to provider retention limits.
- A successful simulation is not proof of a broadcast transaction.

Do not infer that a wallet connection, public key, or account signature establishes a donor's legal identity.

## 6. Risk assessment method

For each scenario, record likelihood, impact, affected assets, existing evidence, proposed controls, residual risk, owner, and review date. Use qualitative ratings consistently and avoid false precision where there is no incident or test data.

Prioritize threats that can cause irreversible asset movement, compromise privileged authority, expose identity information, or produce misleading claims about verification.

## 7. Review and validation

A future validation plan should include:

- Wallet connection and disconnection behavior.
- Transaction intent versus wallet-displayed transaction contents.
- Wrong-network and wrong-contract handling.
- Unauthorized privileged calls and negative authorization cases.
- Dependency and frontend integrity review.
- Secret exposure checks across source, history, and logs.
- RPC outage, stale data, and incomplete event-history scenarios.
- Human review controls for identity evidence.

Record test results separately from proposed controls. A checklist is not evidence that a control has passed.

## 8. Adoption checklist

- [ ] Map actual wallet and signing flows.
- [ ] Inventory administrative and verifier authorities.
- [ ] Document frontend, wallet, RPC, anchor, and contract trust boundaries.
- [ ] Classify secrets and personal data separately.
- [ ] Prioritize high-impact threat scenarios.
- [ ] Assign owners to mitigations and residual risks.
- [ ] Test negative and failure paths before enabling transaction-capable UX.
- [ ] Reassess after every material wallet, contract, or integration change.

## 9. Limitations

This document does not certify the current frontend, wallet integrations, contract code, RPC provider, anchor, or operational practices as secure. It is a framework for a future evidence-based review.
