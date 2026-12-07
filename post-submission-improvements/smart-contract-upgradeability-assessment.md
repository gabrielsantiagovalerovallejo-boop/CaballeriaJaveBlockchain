# Smart Contract Upgradeability Assessment

## 1. Purpose

This document provides a structured method for determining whether a deployed Soroban contract can be changed, replaced, or migrated safely. It is intended to prevent teams from assuming that a new build can automatically replace an existing on-chain contract.

This is an assessment framework, not a statement that PACTO's current contracts are upgradeable.

## 2. Core questions

For each deployed contract, establish:

- Is the deployed Wasm immutable, or is an explicit upgrade mechanism available?
- Which account or governance process controls any upgrade authority?
- Is the authority configured on the deployed instance or elsewhere?
- Can the relevant authority be changed or revoked?
- What happens to persistent and instance storage after a code update?
- Are clients and integrations compatible with the new interface?
- Can the prior version be restored, or is rollback impossible?
- What evidence proves the code and configuration currently deployed?

Do not infer upgradeability from the fact that a contract can be rebuilt or redeployed.

## 3. Upgrade, replacement, and migration are different

- **Upgrade:** change code associated with an existing contract instance through a supported mechanism.
- **Replacement:** deploy a new contract instance, potentially with a new contract identifier.
- **Migration:** move or transform state and dependent integrations from one version or instance to another.
- **Configuration change:** alter permitted settings or authorities without necessarily changing contract code.

Each has different risks. A replacement deployment does not automatically inherit the old contract's state, identity, permissions, or user relationships.

## 4. Assessment evidence

Collect and preserve:

| Evidence | Assessment purpose |
|---|---|
| Contract source and commit | Establish intended implementation |
| Build artifact and digest | Identify compiled code |
| Deployment transaction | Establish deployment event |
| Contract identifier and network | Identify deployed instance |
| Admin and upgrade authority | Determine who can change behavior |
| Storage schema | Assess state compatibility |
| Entry points and events | Assess client and indexer compatibility |
| Tests and simulations | Evaluate expected behavior |
| Review and audit records | Understand assurance scope |
| Operational dependencies | Identify migration impact |

A manifest field that says `build_verified: false` must remain an explicit verification limitation until a separate procedure establishes otherwise.

## 5. Risk assessment

Evaluate at least:

- Unauthorized upgrade authority.
- Loss or corruption of contract state.
- Incompatible storage layout.
- Changed authorization semantics.
- Event schema changes that break indexers.
- Client incompatibility.
- Interrupted operations during migration.
- Inability to roll back.
- Confusion between old and new contract identifiers.
- Incomplete communication to users and institutions.

A high-impact change to KYC/KYB or treasury authorization should receive heightened review because it can alter the trust and financial-control model.

## 6. Decision outcomes

An assessment should conclude with one of the following, supported by evidence:

- Upgrade mechanism confirmed and authority understood.
- Upgrade mechanism exists but operational controls are insufficient.
- No upgrade mechanism identified; replacement or migration would be required.
- Evidence is insufficient to determine upgradeability.
- Assessment deferred pending source or deployment inspection.

Avoid using "upgradeable" as a generic synonym for "maintainable."

## 7. PACTO-specific caution

PACTO is currently documented as a Stellar Testnet MVP with contracts including `kyc-registry` and `budget-treasury`. This document does not claim that either contract has an upgrade mechanism, that a migration has been tested, or that a production deployment exists.

Before making a claim about upgradeability, inspect the actual contract source, deployment configuration, and deployed instance authority on the relevant network.

## 8. Approval and execution controls

If a future upgrade or migration is approved, require:

1. A written change proposal and impact analysis.
2. Independent review of security-sensitive changes where feasible.
3. Reproducible build and artifact provenance.
4. Explicit authorization from the correct authority.
5. A tested migration or replacement plan.
6. User and institutional communication.
7. Post-change validation and evidence preservation.
8. A record of residual risks and recovery constraints.

## 9. Adoption checklist

- [ ] Inventory each deployed contract and network.
- [ ] Verify actual upgrade and admin authority.
- [ ] Document storage and interface compatibility.
- [ ] Determine whether rollback is technically possible.
- [ ] Evaluate replacement and migration alternatives.
- [ ] Define approval and evidence requirements.
- [ ] Record the result without overstating certainty.

## 10. Status

This document is a proposed assessment method. It does not establish upgradeability, deploy a new version, change contract authority, or implement migration tooling.
