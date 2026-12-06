# Donor and organisation verification

The [status example](../examples/sep12_status.py) reads the [SEP-12] status of an existing
customer at a Stellar anchor. Use the donor role to check a KYC profile, or the organisation
role to check a KYB profile if the anchor offers one. Each role uses its own anchor-defined
verification type. An anchor can return different results for the same customer ID depending
on the requested type.

## Run the offline demonstration

From the repository root, run:

```bash
python -m examples.sep12_demo
python -m examples.sep12_demo --unavailable
python -m unittest discover -s tests -p 'test_sep12_*.py'
```

The first command prints four fictional results per role. Only `ACCEPTED` gives `verified: true`.
`PROCESSING`, `NEEDS_INFO` and `REJECTED` give `verified: false`. The second command simulates
an outage. It returns exit status 1 and prints an error instead of a verification result.
These commands run without a network connection, provider account or real identity data.

## Check an existing test customer

Use Python 3.10 or newer and a trusted provider's HTTPS SEP-12 base URL. Check the provider's
documentation for its donor and business verification types. Set `SEP12_DONOR_TYPE` and
`SEP12_ORGANIZATION_TYPE` to those values, and supply the customer's SEP-10 bearer token in
`SEP12_TOKEN` through your local environment or secret manager. Use a test account and a
test customer ID issued by that provider.

```bash
python examples/sep12_status.py donor --server https://anchor.example.test/kyc --customer-id donor-demo-id
python examples/sep12_status.py organization --server https://anchor.example.test/kyc --customer-id org-demo-id
```

Replace the placeholder URL and IDs before running the commands against a provider. An accepted
organisation produces `{"role": "organization", "status": "ACCEPTED", "verified": true}`.
If the provider identifies the customer from the SEP-10 token, use `--by-token` instead of
`--customer-id`. A missing configuration or a provider error returns exit status 1.
The example does not upload identity documents, echo provider details or write to Stellar.
The result reflects the anchor's verification at the time of the request.

The shared [Soroban registry interface](../packages/common/src/kyc.rs) checks an on-chain
approval for a Stellar address and subject kind. The SEP-12 example reads a provider's status
by customer ID. Connecting the two requires an authorised verifier to link the customer to
the correct Stellar address and attest the result through the registry.

See the [testnet walkthrough](kyc-testnet.md) for the contract side of that demonstration.
Use `make test-kyc` to run both the Rust registry and Python example tests.

[SEP-12]: https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0012.md

## Operational controls

The implementation walkthrough is intentionally small. For real operations,
use the [verifier operations runbook](kyc-kyb-operations.md) for intake,
reviewer separation, donor KYC and organisation KYB decisions, expiry,
revocation, delegate/key management, privacy and reconciliation.

Before production use, review the [registry threat model](kyc-kyb-threat-model.md).
It documents the trust boundaries between the anchor, case-management system,
verifier signers and Soroban registry, plus abuse cases and deployment gates.
Neither guide is an independent security audit or a statement of legal
compliance.
