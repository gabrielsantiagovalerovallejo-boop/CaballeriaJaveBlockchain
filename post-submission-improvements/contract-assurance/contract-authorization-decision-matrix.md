# Contract authorization decision matrix

## Treasury roles

| Actor | Documented capability | Boundary |
|---|---|---|
| Admin | Propose actions and approve another member's proposal | Cannot approve own proposal |
| Approver | Approve or reject budgets, expenses and payments | Cannot propose or approve membership/code changes |
| Operator | Propose expenses and payments | Cannot approve proposals |
| Platform | Prepare transactions, store off-chain documents and present records | Is not a treasury member and cannot independently approve or move funds |
| Public reader | Inspect public records | Cannot modify protected records without required authorization |

## Registry roles

The registry uses a primary verifier and authorized delegates for permitted status updates. Verifier rotation and revocation are documented contract capabilities; the exact function-level authorization should be checked against the contract interface and source revision before operational use.

## Funding authorization

The treasury's accounting `fund` operation queries `is_pair_verified` for the donor and configured foundation. Both KYC and KYB must be approved and unexpired at the same registry snapshot.

This matrix summarizes the architecture documentation. It is not a substitute for the exact contract interface, authorization checks in source, or a security review.
