# budget-treasury TypeScript client

This package is an invocation client for the Soroban `budget-treasury`
contract. It exposes the public read/write methods and the contract's stable
error-code mapping.

## Deployment is intentionally separate

The generated `Client.deploy` method is a deliberate guard that always throws.
Treasury v0.5.0 requires a deployed KYC registry contract and a foundation
SEP-10 account at construction. Generic SDK deployment would bypass the
repository's provenance, manifest and registry checks, so deployment must use
the audited CLI helper.

Use the repository deployment helper instead:

```bash
./scripts/deploy.sh testnet \
  --source <cli-identity> \
  --admin <ADMIN_1_G...> --admin <ADMIN_2_G...> \
  --token <TOKEN_CONTRACT_C...> --symbol USDC \
  --foundation <FOUNDATION_G...>
```

The helper reads the KYC registry from `deployments/testnet.json`, validates
its schema and provenance state, and binds the registry and foundation
identity into the treasury constructor. See
[the deployment walkthrough](../../../docs/kyc-testnet.md).

## Regenerating and checking the client

Run `scripts/generate-bindings.sh` after changing the contract. The script
generates the invocation client and replaces the generic deployment helper
with a guard that directs callers to the audited CLI path. CI compares the generated public method signatures and error codes
with the committed client; it intentionally does not compare the constructor
XDR spec because deployment is performed through the audited CLI helper.
