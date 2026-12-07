# Contract Deployment Authorization Policy

## 1. Purpose

This policy proposes minimum governance controls for authorizing deployments of PACTO Soroban contracts. It is intended to ensure that the source, build artifact, target network, deployment authority, and post-deployment evidence are connected by a traceable approval record.

This document does not assert that a formal deployment approval board or production deployment process currently exists.

## 2. Scope

The policy applies to new contract deployments, replacement instances, upgrades where supported, initialization, and material changes to deployment configuration. It also applies to test deployments when their results are used as project evidence, with controls proportionate to their impact.

## 3. Required deployment package

Before authorization, assemble:

- Change request and rationale.
- Affected contract names and interfaces.
- Source repository and immutable commit identifier.
- Build instructions, toolchain, and dependency versions.
- Artifact digest and verification status.
- Target network and intended contract identifier, if already known.
- Deployment and initialization parameters.
- Required authorization identities.
- Test, simulation, and review evidence.
- Known limitations, open findings, and residual risks.
- Post-deployment validation plan.

Do not include private keys, secret seeds, passwords, or recovery phrases in the package.

## 4. Approval principles

- The target network must be explicit.
- The artifact must be traceable to reviewed source.
- Security-sensitive changes should receive independent review where feasible.
- The deployer must have the required authority.
- Unresolved findings must be disclosed and accepted by an accountable decision-maker.
- Approval must be recorded before deployment, except under a documented emergency procedure.
- Approval of a Testnet deployment must not be represented as approval for Mainnet.

## 5. Deployment execution record

After deployment, record:

- Actual deployment date and operator.
- Network and transaction reference.
- Contract identifier.
- Source commit and artifact digest.
- Initialization result.
- Relevant admin or upgrade authority, if applicable.
- Validation performed and outcome.
- Differences from the approved package.
- Outstanding issues and follow-up owner.

A deployment record is not proof that the artifact was independently audited or that every build is reproducible.

## 6. Verification status

Use precise labels:

- **Built:** artifact compilation completed.
- **Simulated:** transaction execution was simulated without broadcast.
- **Submitted:** transaction was sent to the network.
- **Confirmed:** network result establishes the outcome.
- **Artifact verified:** a documented process linked the artifact to the expected source and digest.
- **Independently reviewed:** a reviewer outside the implementation author completed a defined review.
- **Externally audited:** an independent audit engagement was completed and its scope is documented.

These labels must not be used interchangeably.

## 7. PACTO-specific evidence boundary

The current project is a Stellar Testnet MVP. The deployment manifest records active builds with `build_verified: false`. The submitted `fund` evidence includes simulations with `--send=no`, not broadcast funding transactions. Any deployment or verification statement must preserve these limitations.

## 8. Emergency deployment

Emergency deployment should require a documented incident, reason for urgency, affected contracts, decision-maker, operator, available verification evidence, and retrospective review deadline. Emergency status does not remove the obligation to preserve source and deployment provenance.

## 9. Denial and deferral criteria

Defer or deny deployment when the target network is ambiguous, source-to-artifact provenance is missing, required authority is unclear, initialization parameters are unreviewed, critical tests are absent, or material risks have no accountable acceptance.

## 10. Adoption checklist

- [ ] Define deployment roles and approval authority.
- [ ] Standardize the deployment evidence package.
- [ ] Verify source, artifact, and target network.
- [ ] Separate approval from execution where feasible.
- [ ] Record deployment transaction and contract identifier.
- [ ] Perform and document post-deployment validation.
- [ ] Preserve unresolved findings and residual risks.
- [ ] Review this policy before any production deployment.

## 11. Status

This is a proposed policy. It does not claim that PACTO currently has formal deployment gates, production deployment authorization, independent artifact verification, or an external audit.
