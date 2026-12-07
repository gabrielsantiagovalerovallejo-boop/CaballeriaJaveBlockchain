# Transaction Authorization Assurance Framework

## 1. Purpose

This framework proposes a consistent method for establishing that a transaction is authorized, understood, and appropriately reviewed before it is signed or submitted. It focuses on the relationship between user intent, wallet confirmation, contract permissions, and institutional approval.

It does not claim that PACTO currently implements a transaction policy engine, multisignature workflow, or production transaction approval service.

## 2. Authorization layers

Transaction assurance should distinguish:

1. **User intent:** the action the user believes they are requesting.
2. **Application preparation:** the transaction parameters assembled by the client.
3. **Wallet authorization:** the account holder's signature or approval.
4. **Contract authorization:** the permissions and preconditions enforced by the contract.
5. **Institutional authorization:** any off-chain approval required by the organization.
6. **Network execution:** the final result recorded by Stellar.

These layers are complementary, not interchangeable. A wallet signature does not bypass contract authorization, and a contract's successful execution does not prove that an institution followed its off-chain approval policy.

## 3. Transaction intent record

For a material transaction, a future interface or operating procedure should present:

- Network and account.
- Destination account or contract.
- Asset identifier, including issuer or contract where applicable.
- Exact amount and decimal precision.
- Operation type and relevant arguments.
- Expected fee and relevant resource limits.
- Expiration or time constraints where applicable.
- Expected effect and known limitations.
- Whether the operation is reversible.

The information shown to the user should be derived from the transaction actually being signed, not from a separate descriptive label that could diverge from it.

## 4. Authorization policy

A future policy should classify actions by impact. For example:

| Action class | Candidate assurance |
|---|---|
| Read-only query | No signing; disclose data source |
| User-initiated transfer | Clear wallet confirmation and destination/asset review |
| Privileged identity status change | Authorized verifier, evidence review, decision record |
| Contract deployment | Release approval, artifact provenance, target-network verification |
| Treasury operation | Strong transaction review, independent approval where feasible, post-execution reconciliation |
| Emergency action | Time-bounded authority, incident reference, retrospective review |

The exact roles and approval thresholds must be established by the responsible institution rather than invented by the application documentation.

## 5. PACTO control boundaries

The treasury's `fund` path checks `is_pair_verified` for the required donor KYC and foundation KYB states. That is a contract-level precondition for this path. It does not prove that every direct token transfer is subject to the same verification gate.

The current public demo is read-only. Submitted funding evidence includes simulations with `--send=no`, not broadcast transactions. Do not present this framework as an existing live donation authorization workflow.

## 6. Separation of duties

For high-impact operations, separate request, review, approval, and execution roles where organizational capacity permits. If one person must perform multiple roles in a small team, record the constraint and introduce compensating review.

No approval process should require users to disclose wallet secret material to the application or an operator.

## 7. Failure and exception handling

Define explicit outcomes for rejected, expired, duplicated, pending, failed, and unknown transactions. A timeout or missing RPC response must not be treated as proof of failure or success without further evidence.

When an exception occurs:

- Preserve the original transaction intent.
- Record the wallet and network response.
- Determine whether a transaction hash exists.
- Check the network result using a reliable source.
- Avoid resubmitting blindly where duplicate execution is possible.
- Escalate ambiguous or high-impact cases for human review.

## 8. Assurance evidence

A transaction authorization record should link the request, approval, signed transaction reference where safe, network result, contract event, and reconciliation outcome. Never store private keys, seeds, recovery phrases, or raw credentials in the record.

## 9. Adoption checklist

- [ ] Classify transaction types by impact.
- [ ] Define the minimum intent fields for each type.
- [ ] Verify that wallet-displayed details match the prepared transaction.
- [ ] Document contract-level authorization separately from institutional policy.
- [ ] Define approval roles and emergency exceptions.
- [ ] Establish a process for pending and unknown outcomes.
- [ ] Preserve evidence without retaining secret signing material.
- [ ] Reconcile material operations after execution.

## 10. Status

This is a proposed assurance framework. It does not assert that PACTO has production transaction signing, institutional approval workflows, multisignature authorization, or automated post-transaction reconciliation.
