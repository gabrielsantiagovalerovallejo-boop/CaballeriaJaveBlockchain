# KYC/KYB registry walkthrough on testnet

Run the [offline SEP-12 demo](kyc-kyb.md) first. For this walkthrough use a funded testnet
identity named `kyc-verifier` and public Stellar addresses controlled by the team for the
demo donor and organisation. Use fictional profiles. A verifier should link the checked profile
to its address off the ledger before recording a real decision.

## Deploy with the primary verifier

```bash
stellar contract build --package kyc-registry --locked
VERIFIER=$(stellar keys address kyc-verifier)
REGISTRY_ID=$(stellar contract deploy \
  --network testnet --source-account kyc-verifier \
  --wasm target/wasm32v1-none/release/kyc_registry.wasm -- --verifier "$VERIFIER")
```

## Approve the fictional donor and organisation

Set `DONOR_ADDRESS` and `ORG_ADDRESS` to the team's testnet addresses. Set `EXPIRY_LEDGER` to
an upcoming **ledger sequence number**, greater than the latest testnet ledger.

```bash
stellar contract invoke --id "$REGISTRY_ID" --network testnet --source-account kyc-verifier --send=yes -- \
  set_status --caller "$VERIFIER" --subject "$DONOR_ADDRESS" --kind Kyc \
  --status Approved --expires_at_ledger "$EXPIRY_LEDGER"
stellar contract invoke --id "$REGISTRY_ID" --network testnet --source-account kyc-verifier --send=yes -- \
  set_status --caller "$VERIFIER" --subject "$ORG_ADDRESS" --kind Kyb \
  --status Approved --expires_at_ledger "$EXPIRY_LEDGER"
```

Query the donor with `--kind Kyc` and the organisation with `--kind Kyb`. Both should
return `true` while their approvals are active. Use the public address of the verifier for
the CLI's source-account argument when simulating.

```bash
stellar contract invoke --id "$REGISTRY_ID" --network testnet --source-account "$VERIFIER" --send=no -- \
  is_verified --subject "$DONOR_ADDRESS" --kind Kyc
stellar contract invoke --id "$REGISTRY_ID" --network testnet --source-account "$VERIFIER" --send=no -- \
  is_verified --subject "$ORG_ADDRESS" --kind Kyb
```

## Revoke and check the outcome

```bash
stellar contract invoke --id "$REGISTRY_ID" --network testnet --source-account kyc-verifier --send=yes -- \
  set_status --caller "$VERIFIER" --subject "$DONOR_ADDRESS" --kind Kyc \
  --status Revoked --expires_at_ledger 0
```

Repeat both read-only queries. The donor now returns `false`, and the organisation still
returns `true` if its approval has not expired. The registry also returns `false` at the
expiry ledger and afterwards. For the demo, retain the contract ID and the public testnet
transaction hashes for the approval and revocation.
