# Storage and TTL

## Policy

Defined once in [`packages/common/src/ttl.rs`](../packages/common/src/ttl.rs) and applied by every
contract:

| Constant | Value |
|---|---|
| `BUMP_THRESHOLD` | 30 days (518,400 ledgers) |
| `BUMP_TO` | 120 days (2,073,600 ledgers) |

Every write extends the entry it touches and the contract instance, which also extends the
contract code. All `budget-treasury` read endpoints refresh the instance TTL; reads of existing
persistent proposals, lines, funds and receipt records also refresh those entries.
`kyc-registry::get_verification` refreshes the contract instance on every call, including when no
record exists; it refreshes the persistent record only when one exists.
`fund-tracker::get_allocation` and `expense-anchor::get_expense` refresh both the persistent
record and contract instance only when the requested record exists.

## Layout of `budget-treasury`

Keys are the variants of `DataKey` in
[`storage.rs`](../contracts/budget-treasury/src/storage.rs).

| Key | Storage | Value | Why there |
|---|---|---|---|
| `Token`, `TokenSymbol` | instance | Treasury asset and its code | Read by every payment |
| `Members` | instance | `Map<Address, Role>`, at most 32 entries | Read by every call; the cap keeps the instance small |
| `NextId` | instance | Next proposal id | Read by every proposal |
| `Proposal(id)` | persistent | `Proposal` | One entry per proposal, kept as the approval record |
| `Line(LineKey)` | persistent | `BudgetLine` | One entry per project, line and funding source |
| `Funds(FundKey)` | persistent | `i128` | One entry per project and funding source |
| `Receipt(hash)` | persistent | Proposal id that used the document | Enforces single use of each supporting document |
| `KycGate` | instance | `(registry contract Address, foundation account Address)` | Fixed at deployment; every funding call checks donor KYC and foundation KYB in that registry |

## Layout of `kyc-registry`

Keys are the variants of `DataKey` in
[`contracts/kyc-registry/src/lib.rs`](../contracts/kyc-registry/src/lib.rs).

| Key | Storage | Value | Why there |
|---|---|---|---|
| `Verifier` | instance | Primary verifier `Address` | Read on every authorization check |
| `PendingVerifier` | instance | Proposed successor `Address` (only during a transfer) | Removed on acceptance or primary-authorized cancellation |
| `DelegatedVerifier(address)` | persistent | `bool` (`true` while active) | One entry per delegate, avoiding unbounded instance growth |
| `Record(subject, kind)` | persistent | `VerificationRecord { status, expires_at_ledger }` | Independent `Kyc` (donor) and `Kyb` (organisation) records per address; approved expiry must be strictly inside the 120-day `BUMP_TO` storage horizon |

Note: all four KYC registry read endpoints keep the contract instance live when invoked.
`get_verification` and `has_record` refresh a persistent record only when it exists; `has_record`
returns false for a missing record rather than treating the default `Unverified` view as a stored
record. `is_verified` uses `get_verification`, and `is_verifier` refreshes an active delegate.
Persistent record TTLs are renewed only for existing records.

## Entries that are not written again

Persistent entries that nobody writes for 120 days are archived, not deleted. Since protocol 23
an archived entry is restored automatically when a transaction needs it: simulation adds the
restore to the footprint and the caller pays the rent. An archived persistent entry is never
read as absent, so a used supporting document cannot be reused after its `Receipt` entry is
archived. To keep entries live without
writing, extend them with `stellar contract extend --key-xdr <KEY> --durability persistent`.

Events are not storage: RPC providers keep them for about 7 days. History lives in the indexer,
and current state can always be read from the contract.

## Changing storage keys

Variant names and their field types are part of the on-ledger encoding. In a deployed contract,
never rename, reorder the fields of, or remove a `DataKey` variant without a migration that runs
in the upgraded code. Add new variants instead.
