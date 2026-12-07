# Financial reconciliation framework

## Scope

PACTO integrates a KYC/KYB gate with the Proof of Spend reference treasury. Reconciliation must distinguish blockchain records from bank statements, cash records and off-chain supporting documents.

## Reconciliation layers

| Layer | What can be compared | Evidence source |
|---|---|---|
| Funding authorization | Whether `fund` passed the KYC/KYB gate | Contract result and transaction |
| Treasury accounting | Project, funding source and recorded amount | Treasury state and events |
| Payment execution | Whether an on-ledger payment operation executed | Transaction and contract events |
| Off-chain expense | Whether an expense was proposed and approved | Contract records plus external evidence |
| Real-world settlement | Whether a bank transfer/cash payment actually settled | Bank/provider records outside PACTO |

## Suggested procedure

1. Identify the active treasury contract and network.
2. Select a project, funding source and period.
3. Extract the corresponding on-chain records and transaction references.
4. Compare amounts and identifiers with independently maintained financial records.
5. Classify differences: timing, missing evidence, duplicate reference, amount mismatch or unverified off-chain settlement.
6. Record unresolved differences and responsible reviewer.

## Important boundary

An on-chain expense approval or document hash does not prove that an off-chain payment occurred. A payment event can support the claim that the contract executed an on-chain transfer, but it does not independently validate the recipient's real-world identity or final use of funds.

This is a proposed review methodology. It does not represent a reconciliation already performed or add accounting functionality to the contracts.
