# Release Rollback and Recovery Decision Framework

## 1. Purpose

This framework proposes how a future PACTO release process should decide whether to pause, roll back, replace, or recover after a deployment or configuration change causes unexpected behavior.

It is not a claim that current Soroban contracts can be rolled back, that an automated rollback mechanism exists, or that production releases are being performed.

## 2. Rollback is not always possible

For ordinary application code, a prior version may sometimes be redeployed. For on-chain contracts, state changes and transactions are not erased by restoring a frontend. A contract upgrade may not be available, and deploying a replacement creates a new contract instance rather than automatically reverting the old one.

Therefore, classify recovery actions accurately:

- Revert an off-chain code or configuration change.
- Disable or redirect a client workflow.
- Apply a corrective transaction if authorized and technically valid.
- Deploy a replacement contract.
- Migrate state if a separately designed migration is possible.
- Preserve the current state and communicate limitations.

Never describe an irreversible on-chain action as rolled back merely because a user interface was changed.

## 3. Decision inputs

Assess:

- Severity and scope of impact.
- Whether the issue affects off-chain or on-chain state.
- Whether funds, permissions, or identity statuses may be affected.
- Current contract authority and available operations.
- Evidence quality and uncertainty.
- Compatibility with prior versions.
- Consequences of pausing versus continuing.
- User and institutional obligations.

## 4. Decision workflow

1. Declare the release issue and preserve evidence.
2. Identify affected version, artifact, network, and contract identifiers.
3. Determine whether the issue is reproducible.
4. Separate client, configuration, infrastructure, and on-chain causes.
5. Identify reversible and irreversible effects.
6. Compare pause, revert, corrective action, replacement, and migration.
7. Obtain approval from the appropriate authority.
8. Execute the chosen action with a recorded change plan.
9. Validate resulting state and user-facing behavior.
10. Reconcile affected transactions and decisions.
11. Communicate residual risks and close follow-up actions.

## 5. Release evidence

Record source commit, artifact digest, deployment transaction, network, contract identifier, configuration version, test results, approval, observed issue, selected recovery action, and post-action validation.

PACTO's deployment manifest currently records active builds with `build_verified: false`; this verification limitation must not be obscured in release decisions.

## 6. Contract-specific cautions

Before any recovery action, inspect actual contract code, storage, authority, and deployed configuration. Do not assume that `kyc-registry` or `budget-treasury` supports upgrade, pause, migration, or rollback operations without evidence.

A replacement contract may have a different identifier and state. Client references and institutional records must distinguish old and new instances.

## 7. Communication

Communicate the affected release, network, observed impact, current status, actions taken, known limitations, and next review point. Avoid promising reversal of on-chain state unless the operation is technically demonstrated.

## 8. Adoption checklist

- [ ] Define release and incident decision authority.
- [ ] Classify reversible versus irreversible effects.
- [ ] Inventory actual contract recovery capabilities.
- [ ] Preserve source, artifact, and deployment evidence.
- [ ] Define pause, revert, replacement, and migration options.
- [ ] Require approval for corrective on-chain actions.
- [ ] Validate and reconcile after recovery.
- [ ] Document limitations and stakeholder communication.

## 9. Status

This is a proposed decision framework. It does not implement rollback tooling, change deployed contracts, or establish that any current PACTO contract is upgradeable.
