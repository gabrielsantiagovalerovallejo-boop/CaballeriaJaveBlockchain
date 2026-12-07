# Credential lifecycle reference

## Conceptual lifecycle

1. **Initiation:** a subject begins an identity workflow with an external provider.
2. **Authentication:** SEP-10 can establish control of a Stellar account for an authenticated session.
3. **Submission:** SEP-12 can carry customer information and supporting materials to an anchor.
4. **Provider review:** the provider processes the customer record and returns a workflow status.
5. **Human binding review:** an authorized verifier checks that the external case corresponds to the intended Stellar subject.
6. **Registry decision:** the verifier records KYC or KYB status, expiry and attribution in Soroban.
7. **Renewal or expiry:** a decision may cease to satisfy the current-status check when its expiry ledger is reached.
8. **Revocation:** an authorized decision changes the active status; historical events remain publicly inspectable.

## Important distinctions

- An anchor customer record is not itself a Soroban registry record.
- SEP-10 proves account control, not legal identity.
- Expiry and revocation affect whether a record currently satisfies the pair check; they do not erase historical evidence.
- PACTO does not store customer IDs, JWTs, names or identity documents on-chain.

This lifecycle is explanatory. It does not claim that all stages are automated or that the historical demonstration used automatic SEP-12-to-contract synchronization.
