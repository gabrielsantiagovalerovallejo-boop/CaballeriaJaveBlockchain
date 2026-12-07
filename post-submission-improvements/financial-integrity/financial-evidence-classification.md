# Financial evidence classification

## Classification

| Evidence class | Example | What it supports | Limitation |
|---|---|---|---|
| Authorization evidence | Successful `fund` transaction | The contract accepted the accounting funding operation | Does not prove subsequent real-world use |
| Accounting evidence | Project/source allocation and treasury events | Contract-recorded accounting state | Depends on correct inputs and contract rules |
| Approval evidence | Proposal and second-member approval events | Recorded authorization under treasury roles | Does not prove off-chain work occurred |
| Document-integrity evidence | Supporting document hash | A supplied document can be checked for byte-level match | Hash does not prove authenticity or truth |
| Settlement evidence | On-chain token transfer event | Contract-executed transfer on Stellar | Does not prove recipient's real-world identity |
| External financial evidence | Bank statement or payment-provider receipt | External settlement information | Outside Soroban and requires independent validation |

## Recommended reporting

For each claim, state the evidence class, source, date, transaction/ledger reference and limitation. Do not combine multiple evidence classes into a stronger conclusion than any source supports.

## PACTO boundary

Proof of Spend records structured budgets, expenses, payments and supporting-document references. The KYC/KYB gate protects the treasury's `fund` entrypoint. Neither capability alone certifies the real-world purpose or impact of a donation.
