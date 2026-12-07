# KYC/KYB registry walkthrough on testnet

Run the [offline SEP-12 demo](kyc-kyb.md) first. For this walkthrough use a funded testnet
identity named `kyc-verifier` and public Stellar addresses controlled by the team for the
demo donor and organisation. Use fictional profiles. A verifier should link the checked profile
to its address off the ledger before recording a real decision.

## Build, verify and deploy with the primary verifier

Create a version tag after CI passes. The release workflow now builds and
attests **both** `budget-treasury` and `kyc-registry`. It checks that the
registry WASM declares `event_schema: kyc-registry/1`, publishes a named WASM
asset and a SHA-256 manifest, and attaches GitHub build provenance.

Download the registry asset and fetch its tag locally:

```bash
RELEASE_TAG="vX.Y.Z"
mkdir -p dist
gh release download "$RELEASE_TAG" --repo santimaxx/CaballeriaJaveBlockchain \
  --pattern "kyc_registry_${RELEASE_TAG}.wasm" --dir dist
gh release download "$RELEASE_TAG" --repo santimaxx/CaballeriaJaveBlockchain \
  --pattern "budget_treasury_${RELEASE_TAG}.wasm" --dir dist
git fetch --tags origin "$RELEASE_TAG"
```

Deploy the exact release asset (the helper verifies its signed provenance came
from this repository's release workflow and is bound to the exact version tag):

```bash
VERIFIER="$(stellar keys address kyc-verifier)"
make deploy-kyc NETWORK=testnet DEPLOY_ARGS="--source kyc-verifier --verifier $VERIFIER --wasm dist/kyc_registry_${RELEASE_TAG}.wasm --release $RELEASE_TAG"
REGISTRY_ID="$(python -c 'import json; print(json.load(open("deployments/testnet.json"))["contracts"]["kyc-registry"]["contract_id"])')"
```

The helper requires a clean working tree, verifies the artifact with
`gh attestation verify` including the exact `refs/tags/$RELEASE_TAG` source ref, checks the expected
event-schema and source-repository metadata, confirms that the source identity
resolves to the primary verifier address, and records the contract ID, WASM
hash, release tag, source commit, event schema and verifier in
`deployments/testnet.json` with `build_verified: true`. Review and commit the
updated deployment manifest.

For an explicitly local development build, omit both `--wasm` and
`--release`. The helper builds the registry itself and correctly records
`build_verified: false`; that mode is not a SEP-55-verified deployment.

## Deploy a treasury that enforces the KYC/KYB pair

Deploy the registry first. Then deploy the treasury from the same reviewed
release and bind it to the foundation's SEP-10 account. The registry contract
ID is read from `deployments/testnet.json`; the deploy helper refuses to create
a treasury if that entry is missing. For local-only testnet work with an
unattested registry, set `ALLOW_UNVERIFIED_KYC_REGISTRY=yes` explicitly. Never
use that override on mainnet.

```bash
FOUNDATION_ADDRESS="<foundation SEP-10 G... account>"
TOKEN_CONTRACT="<testnet asset C... contract>"
make deploy NETWORK=testnet DEPLOY_ARGS="--source treasury-deployer --admin <ADMIN_1> --admin <ADMIN_2> --token $TOKEN_CONTRACT --symbol USDC --foundation $FOUNDATION_ADDRESS --wasm dist/budget_treasury_${RELEASE_TAG}.wasm --release $RELEASE_TAG"
```

The new treasury stores the registry and foundation subject at construction.
Its `fund` entrypoint calls `is_pair_verified(donor, foundation)` and rejects
the transfer unless both the donor's KYC and the foundation's KYB are active
at the same ledger snapshot. The active Testnet manifest now records the integrated budget-treasury v0.5.0 deployment with this gate enabled. Check deployments/testnet.json before using any older treasury: retired and legacy instances must not be presented as KYC-gated. Deploy a new instance only when intentionally creating a replacement or a separate test environment.

## Contract-only smoke test (bypasses SEP-12)

This section isolates the Soroban contract. For the rubric's end-to-end SEP-10/SEP-12 flow, use the `kyc_attest` workflow in the demo checklist below.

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

## Demo checklist

- Install `requirements-kyc.txt`, obtain a SEP-10 JWT from the trusted anchor with
  `python -m examples.sep10_auth`, and show that the token is used as the SEP-12 Bearer credential.
- Submit fictional donor and foundation fields with `python -m examples.sep12_submit donor --home-domain <ANCHOR_HOME_DOMAIN> --data-file private-kyc/donor.json` and the equivalent `organization` command; retain the returned customer IDs off-chain. The helper discovers `KYC_SERVER` from SEP-1 and falls back to `TRANSFER_SERVER`.
- Poll each returned ID with `python -m examples.sep12_status` and show the provider's actual status for both KYC and KYB.
- Run `python -m examples.sep12_demo` as a separate offline fallback, showing `ACCEPTED` alongside one non-accepted result.
- Run `python -m examples.sep12_demo --unavailable` and show the separate provider error.
- Show that querying a new address returns `false`, then approve both demo profiles.
- Confirm the donor and organisation queries return `true` for their respective roles.
- Preview the donor KYC decision before broadcasting:
  ```bash
  python -m examples.kyc_attest donor --home-domain "$ANCHOR_HOME_DOMAIN" \
    --customer-id "$DONOR_CUSTOMER_ID" --registry "$REGISTRY_ID" \
    --subject "$DONOR_ADDRESS" --verifier "$VERIFIER" \
    --source-account kyc-verifier --network testnet \
    --expires-at-ledger "$DONOR_EXPIRY_LEDGER" \
    --confirm-binding --confirm-review
  ```
  If the donor status is `ACCEPTED`, repeat the command with `--submit` and
  the same expiry. For `REJECTED`, `PROCESSING`, `NEEDS_INFO` or `UNKNOWN`,
  omit `--expires-at-ledger` and submit after review; those states are stored
  with expiry `0`.
- Repeat the preview and submission for the foundation KYB record:
  ```bash
  python -m examples.kyc_attest organization --home-domain "$ANCHOR_HOME_DOMAIN" \
    --customer-id "$ORG_CUSTOMER_ID" --registry "$REGISTRY_ID" \
    --subject "$ORG_ADDRESS" --verifier "$VERIFIER" \
    --source-account kyc-verifier --network testnet \
    --expires-at-ledger "$ORG_EXPIRY_LEDGER" \
    --confirm-binding --confirm-review
  ```
  For an `ACCEPTED` KYB case, repeat with `--submit` and the same expiry.
  For any non-approved status, omit the expiry flag and use `--submit`.
- Query the public registry audit events and verify the subject kind, verifier address,
  status and expiry associated with each transaction:
  ```bash
  npm --prefix examples run kyc:events -- --network testnet \
    --contract-id "$REGISTRY_ID" --decode
  ```
  By default, the CLI queries the most recent 17,280 ledgers. For a full demo
  history, add `--start-ledger "$DEPLOYMENT_LEDGER"` using the deployment ledger
  or an earlier ledger.
- Revoke the donor through the reviewed helper and confirm that KYB remains independent:
  ```bash
  python -m examples.kyc_revoke donor --registry "$REGISTRY_ID" \
    --subject "$DONOR_ADDRESS" --verifier "$VERIFIER" \
    --source-account kyc-verifier --network testnet \
    --confirm-binding --confirm-revocation
  ```
- Run `python -m examples.registry_status "$REGISTRY_ID" "$DONOR_ADDRESS" donor` to query without a signer. The `kyc_attest --submit` command verifies the exact status/expiry with `has_record` and additionally checks `is_verified` for an active approval.
- Keep any real identity information and credentials out of the demo recording. The local
  SEP-10 signing helper is for a dedicated testnet key only; production wallets must sign
  challenges client-side and must never send their secret seed to the application.
