# Smart Contract Retirement Procedures

## 1. Purpose

This document proposes a controlled process for retiring, superseding, or ceasing operational use of a PACTO smart contract. It addresses the fact that stopping a frontend or deploying a replacement does not necessarily remove an existing contract from the blockchain.

This is a future governance procedure, not a statement that any PACTO contract has been retired.

## 2. Retirement is not deletion

On-chain contracts and their historical transactions may remain publicly observable after an application stops using them. Retirement may therefore mean one or more of the following:

- Stop directing new users to the contract.
- Disable or restrict functionality, if the contract provides a supported mechanism.
- Deploy a replacement and migrate clients.
- Preserve the old instance for historical queries.
- Communicate that the old instance is no longer supported.

Do not claim that a contract has been deleted or made unusable unless the network and contract semantics establish that result.

## 3. Retirement triggers

Potential triggers include:

- Security vulnerability or unacceptable residual risk.
- Superseded architecture or contract interface.
- End of a test or institutional pilot.
- Loss of required operational dependencies.
- Governance decision to discontinue a capability.
- Migration to a different network or contract instance.
- Legal, privacy, or institutional requirements.

The trigger and decision authority must be documented.

## 4. Pre-retirement assessment

Assess:

- Contract identifier and network.
- Current authority and available administrative operations.
- Outstanding balances or obligations.
- Active integrations, clients, and institutional processes.
- Storage and event history needed for future interpretation.
- User and stakeholder communication requirements.
- Replacement and migration options.
- Security risks of continued operation.
- Whether any technical shutdown mechanism exists and its consequences.

If the contract has no supported shutdown mechanism, retirement may only be operational and communicative.

## 5. Retirement plan

A retirement plan should specify:

1. Decision rationale and approving authority.
2. Scope: contract, network, functions, and dependent systems.
3. Effective date and transition period.
4. Whether new interactions will be discouraged or restricted.
5. Handling of outstanding balances and obligations.
6. Client and integration changes.
7. Historical evidence preservation.
8. User and institutional notifications.
9. Support and escalation arrangements.
10. Residual risks and accountable owners.

Never assume funds can be recovered or state can be migrated without examining the actual contract and authority model.

## 6. Replacement and migration

If a new contract is deployed, publish the new contract identifier and network clearly. Explain whether the replacement begins with empty state, receives migrated state, or relies on off-chain references.

Migration must be separately designed and tested. A new deployment does not inherit old contract storage automatically. Preserve a mapping between old and new identifiers where appropriate, and clearly distinguish original on-chain facts from migration records.

## 7. Evidence preservation

Retain source commit, build artifact digest, deployment transaction, contract identifier, relevant configuration, audit findings, event references, and the retirement decision. Document RPC event-history limitations and any independent archive used.

Preserve evidence without exposing secrets or unnecessary personal data.

## 8. PACTO-specific caution

PACTO is a Stellar Testnet MVP with contracts including `kyc-registry` and `budget-treasury`. This document does not state that these contracts are upgradeable, that a shutdown mechanism exists, or that any contract retirement or migration has occurred.

## 9. Post-retirement review

After the effective date, verify that maintained interfaces no longer imply active support, replacement references are correct, stakeholders received the intended notice, and historical evidence remains interpretable. Record unexpected interactions and unresolved obligations.

## 10. Adoption checklist

- [ ] Identify the contract and actual authority model.
- [ ] Confirm whether a technical shutdown mechanism exists.
- [ ] Inventory balances, obligations, clients, and integrations.
- [ ] Assess migration and historical-data implications.
- [ ] Approve and publish a retirement plan.
- [ ] Preserve source, deployment, and decision evidence.
- [ ] Communicate residual risks and support status.
- [ ] Complete a post-retirement review.

## 11. Status

This is a proposed procedure. It does not retire, disable, upgrade, or migrate any deployed contract.
