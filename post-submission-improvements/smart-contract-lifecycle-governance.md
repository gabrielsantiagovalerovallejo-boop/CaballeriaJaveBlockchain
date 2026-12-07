# Smart Contract Lifecycle Governance

## 1. Purpose

This document proposes a governance framework for the lifecycle of PACTO smart contracts, from design and review through deployment, operation, change, and eventual retirement. It is intended to make authorization, evidence, and accountability explicit.

It is a documentation framework, not evidence that a formal release board, upgrade mechanism, independent audit, continuous monitoring service, or production change process currently exists.

## 2. Scope and current system context

PACTO's MVP uses Soroban contracts including:

- **KYC Registry:** records KYC/KYB verification states and related authorization data.
- **Budget Treasury:** includes a `fund` path that checks `is_pair_verified` so that donor KYC and foundation KYB states must be approved and current before that contract path proceeds.

The submitted deployment targets Stellar Testnet. The public demo is read-only. The deployment manifest records active builds with `build_verified: false`; therefore, documentation must not describe those build records as independently verified artifacts. Existing `fund` evidence includes simulations, not broadcast funding transactions. Direct token transfers may bypass the `fund` gate. These boundaries must remain visible in lifecycle decisions and external descriptions.

## 3. Lifecycle stages and decision gates

### 3.1 Proposal and requirements

Before changing a contract, create a change proposal that states:

- The problem and intended outcome.
- Affected contract, entrypoints, storage, events, and integrations.
- Whether the change affects authorization, funds, identity states, or historical interpretation.
- Compatibility and migration implications.
- Test and evidence requirements.
- Known limitations and rollback or containment options.

A proposal must distinguish a bug fix, security remediation, interface change, storage migration, configuration change, and new capability.

### 3.2 Design and threat review

The design review should examine:

- Authorization checks and privileged roles.
- State-transition invariants and invalid transitions.
- Reentrancy or cross-contract interaction assumptions, where relevant.
- Integer bounds, asset handling, and failure behavior.
- Storage layout, TTL, and historical data implications.
- Event completeness and off-chain interpretation.
- Trust assumptions involving wallets, verifiers, anchors, RPC providers, and clients.
- Paths that may bypass an intended business rule.

For PACTO, reviewers should explicitly assess the distinction between the guarded `fund` entrypoint and direct token transfers. A contract-level control must not be described as a universal restriction on every way assets can move.

### 3.3 Implementation and verification

A release candidate should be accompanied by reproducible build instructions and evidence appropriate to the change. Verification may include:

- Unit and integration tests.
- Authorization and negative-path tests.
- State-transition and invariant tests.
- Simulation of representative transactions.
- Static analysis or other tooling, where available.
- Review of generated WASM and build metadata.
- Comparison of expected and deployed interfaces.

A passing simulation is not a broadcast transaction. A successful build is not an independent security audit. Test coverage is not proof that all possible behaviors are safe.

### 3.4 Approval and release authorization

Before deployment, record:

- The exact source commit and artifact digest.
- Contract identifier and target network.
- Build toolchain and relevant dependency versions.
- Test and review evidence.
- Known unresolved findings and accepted residual risks.
- Approver, deployer, date, and authorization reference.
- Post-deployment validation steps.

For high-impact changes, require at least one reviewer independent of the implementation author where feasible. The person who proposes a change should not unilaterally approve and deploy it when separation of duties is practicable.

### 3.5 Deployment and post-deployment validation

Deployment records should identify the network and contract address unambiguously. Post-deployment checks should verify the deployed contract identity, expected interfaces, initialization state, relevant authorization configuration, and representative read-only behavior.

Do not mark an artifact as verified unless the documented verification procedure was actually completed and its evidence is retained. A deployment manifest field such as `build_verified: false` must not be overridden by narrative language.

### 3.6 Operation and monitoring

An operational owner should define how contract events, transaction failures, authorization changes, storage behavior, and relevant RPC limitations are reviewed. Where event history is obtained from an RPC provider, document retention limits and avoid implying that provider history is a permanent, complete audit archive.

### 3.7 Change, migration, and upgrade assessment

Every proposed change must first establish whether the deployed contract is immutable, whether an upgrade mechanism exists, and what authority controls it. Do not assume that a Soroban contract can be upgraded merely because a new version can be built or deployed.

If an upgrade mechanism is absent or not established, a replacement deployment may require a new contract identifier, explicit migration planning, user communication, and a decision about the status of historical state. Migration must never be represented as automatic.

### 3.8 Retirement and decommissioning

Retirement planning should address:

- Whether new interactions should be discouraged or technically disabled.
- Remaining balances and outstanding obligations.
- External integrations and clients that depend on the contract.
- Preservation and interpretation of historical events and state.
- Communication to users and institutional stakeholders.
- Retention of source, build, deployment, and decision evidence.
- Residual risks if the contract remains callable on-chain.

Retiring a user interface does not retire an on-chain contract. A contract may remain deployed and callable even after an application stops using it.

## 4. Versioning and provenance

Each release should have a traceable relationship among:

1. Source repository and immutable commit identifier.
2. Build environment and toolchain.
3. Compiled artifact and cryptographic digest.
4. Deployment transaction and target network.
5. Deployed contract identifier.
6. Review, approval, and verification evidence.

Version labels alone are insufficient to establish artifact provenance. A release record should not claim reproducibility unless another maintainer can follow the recorded process and obtain the expected artifact or explain any deterministic-build limitations.

## 5. Change classification

| Change class | Typical examples | Minimum governance focus |
|---|---|---|
| Documentation-only | Clarify behavior or limitations | Accuracy review; no claim of code change |
| Non-functional source change | Refactoring without intended behavior change | Regression tests and diff review |
| Interface change | Entry point, argument, event, or return changes | Client compatibility and migration analysis |
| Authorization change | Role, verifier, or access-control changes | Threat review and explicit approval |
| State/storage change | New fields, altered state transitions, TTL changes | Migration, compatibility, and recovery analysis |
| Financial behavior change | Funding, asset, allocation, or transfer logic | Strongest review, negative tests, and transaction evidence |
| Deployment/configuration change | New instance, network, or initialization values | Provenance, authorization, and post-deployment validation |

## 6. Emergency changes

An emergency process may shorten ordinary timelines but must not eliminate accountability. Record the incident, reason for urgency, affected contracts, decision-maker, deployer, evidence available at the time, and retrospective review deadline. After stabilization, conduct a post-incident review and document any unverified assumptions or follow-up work.

## 7. Governance records

Maintain a decision record for each material lifecycle event. A useful record includes:

- Decision ID and date.
- Contract and network.
- Source commit and artifact digest, when applicable.
- Change classification and rationale.
- Options considered and compatibility analysis.
- Security and financial impact.
- Reviewers and approvers.
- Deployment or migration evidence.
- Known limitations and residual risks.
- Follow-up actions and review date.

Do not include private keys, secret seeds, credentials, or personal identity evidence in lifecycle records.

## 8. Relationship to identity and treasury controls

The lifecycle review must preserve the actual trust model. SEP-10 establishes control of a Stellar account for authentication; it does not prove legal identity. SEP-12 anchor responses require human review before an on-chain decision and must not be described as automatically synchronized attestations. The treasury's `fund` verification check applies to that contract path and does not establish that every token transfer is subject to the same gate.

Any change to these assumptions should trigger an explicit architecture and threat-model review.

## 9. Current implementation versus proposed governance

The current project is a Testnet MVP, not a production financial service. This document does not assert that:

- Contracts are upgradeable or have an implemented upgrade path.
- A formal contract release board or independent approval process exists.
- All deployed artifacts have verified build provenance.
- Funding transactions have been broadcast as part of the submitted evidence.
- An independent external security audit has been completed.
- A permanent event archive or production monitoring system exists.

The framework should be adopted incrementally only after maintainers verify the actual repository and deployment configuration.

## 10. Adoption checklist

- [ ] Inventory deployed contracts, networks, identifiers, and administrative authorities.
- [ ] Document contract invariants and authorization boundaries.
- [ ] Define change classes and review requirements.
- [ ] Require source-to-artifact-to-deployment provenance records.
- [ ] Define deployment approval and post-deployment validation.
- [ ] Assess upgradeability explicitly rather than assuming it.
- [ ] Document migration and retirement constraints.
- [ ] Preserve test, simulation, broadcast, and audit evidence as distinct categories.
- [ ] Review lifecycle governance after material architectural or institutional changes.

## 11. Review triggers

Review this framework when a contract changes, a new contract is introduced, deployment authority changes, a migration or upgrade is proposed, a security finding affects contract behavior, or the project begins a production-readiness assessment.
