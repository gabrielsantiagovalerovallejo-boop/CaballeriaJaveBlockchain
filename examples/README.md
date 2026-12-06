# Examples

## KYC / KYB verification (SEP-12 and `kyc-registry`)

[`sep12_discovery.py`](sep12_discovery.py) discovers `KYC_SERVER` (or `TRANSFER_SERVER`) from SEP-1 `stellar.toml`, [`sep12_submit.py`](sep12_submit.py) submits anchor-required customer fields through SEP-12 `PUT /customer`, [`sep12_files.py`](sep12_files.py) uploads and links binary identity evidence through `POST /customer/files`, [`sep12_files_list.py`](sep12_files_list.py) reconciles uploaded evidence metadata through `GET /customer/files`, [`sep12_delete.py`](sep12_delete.py) requests authenticated customer-data deletion, [`sep12_status.py`](sep12_status.py) reads a donor or organisation's verification status from an
anchor using SEP-12, [`sep12_requirements.py`](sep12_requirements.py) exposes the provider's missing-field schema for `NEEDS_INFO` without returning customer-provided values, [`sep10_auth.py`](sep10_auth.py) performs the SEP-10 challenge/signature/JWT flow for a controlled testnet signer, [`sep10_token.py`](sep10_token.py) validates SEP-10 JWT subject, issuer and time claims used for wallet-to-case binding, [`kyc_revoke.py`](kyc_revoke.py) revokes a reviewed KYC/KYB approval after signer and permission checks, [`kyc_attest.py`](kyc_attest.py) synchronizes reviewed `ACCEPTED`, `REJECTED`, `PROCESSING` and `NEEDS_INFO` outcomes and confirms the on-chain read-back, [`registry_status.py`](registry_status.py) queries one deployed registry record, and [`kyc_trust_check.py`](kyc_trust_check.py) independently checks that a donor's KYC and a foundation's KYB are both currently active without signing or exposing identity data. See the [KYC/KYB guide](../docs/kyc-kyb.md), [trust controls](../docs/kyc-kyb-trust-controls.md) and [donor audit playbook](../docs/donor-auditing.md) for the bilateral verification and financial transparency workflow. See the [KYC/KYB guide](../docs/kyc-kyb.md) and
[testnet walkthrough](../docs/kyc-testnet.md) for a test with fictional data.

### Check donor/foundation trust records independently

Before a case can be attested, `kyc_attest.py` requires an unexpired SEP-10 JWT whose `sub` exactly matches `--subject`. The anchor validates the token signature when the SEP-12 request is made; local parsing only enforces the subject/expiry binding and is not a signature verifier.

The bilateral check is read-only. The contract evaluates the donor's `Kyc` and the foundation's `Kyb` in one invocation and one ledger snapshot; it returns success only when both are active:

```bash
python -m examples.kyc_trust_check "$KYC_REGISTRY_ID" \
  --donor "$DONOR_STELLAR_ADDRESS" \
  --foundation "$FOUNDATION_STELLAR_ADDRESS" \
  --network testnet
```

An `INCOMPLETE` result means at least one record is not currently verified; it does not distinguish missing, expired, rejected, revoked or unverified records. For detailed status/expiry, query each address with `registry_status.py --details`. The command does not prove civil identity or the quality of off-chain review. After the identity check, use the donor statement and audit playbook below to verify how the funding source was budgeted and spent.

## Proof of Spend read-only verification (`budget-treasury`)

Read-only scripts that show how anyone can check a `budget-treasury` record without an account or
private key. Requires Node.js 20+ (no external packages needed).

By default the scripts read the contract ID and RPC URL from
[`../deployments/testnet.json`](../deployments/testnet.json). Override them with environment
variables (`STELLAR_NETWORK`, `STELLAR_RPC_URL`, `BUDGET_TREASURY_CONTRACT_ID`; see
[`../.env.example`](../.env.example)).

### Verify a supporting document (`receipt_hash`)

Compute the SHA-256 hash of a local document and print the Stellar CLI command to confirm single
use on chain:

```bash
node examples/verify-receipt.mjs path/to/invoice.pdf
```

Compare a local document directly against a `receipt_hash` from an event:

```bash
node examples/verify-receipt.mjs path/to/invoice.pdf --expected <64-char-sha256>
```

### List Proof of Spend events

Query `expense_recorded`, `payment_executed`, `budget_set` or `project_funded` events from Soroban
RPC. If no starting ledger is supplied, the helper first reads the latest ledger and searches the
previous 17,280 ledgers (about one day); pass `--start-ledger` to choose an explicit starting point.
The read-only helper validates the lookback window and rejects incomplete RPC responses:

```bash
node examples/list-events.mjs --event expense_recorded --limit 10 --decode
node examples/list-events.mjs --event payment_executed --start-ledger <LEDGER>
```

Pass `--decode` to decode raw base64 Soroban XDR topics and payloads directly into readable Proof
of Spend JSON objects (zero external dependencies).

### Check Soroban RPC health and ledger retention window

```bash
node examples/check-network.mjs --network testnet
npm --prefix examples run check:network
```

### Rebuild a budget execution and general ledger report

Aggregate exported Proof of Spend events into per-line execution totals, per-funder balances and
journal entries (see [Proof of Spend](../docs/proof-of-spend.md), section 7). Supports `json`
(default), `markdown` and `csv` output formats, and ships with an offline fictional fixture:

```bash
node examples/build-report.mjs examples/fixtures/sample-events.json --format markdown
node examples/build-report.mjs examples/fixtures/sample-events.json --format csv
npm --prefix examples run demo:report
```

CSV export follows RFC 4180 quoting and prefixes formula-like untrusted text cells with an
apostrophe before spreadsheet use. Numeric amounts remain numeric, including negative values.
The report flags zero or negative budgets and ledger movements as `invalid_amount` discrepancies
and excludes those events from reconstructed balances and journal entries.

### Audit an offline bundle of events and supporting documents

Verify that every `expense_recorded` and `payment_executed` event matches a supporting file by
SHA-256 and satisfies all [Proof of Spend](../docs/proof-of-spend.md) invariants (exits `0` when
valid, `2` when audit findings are detected):

```bash
node examples/verify-bundle.mjs path/to/events.json --receipts-dir path/to/receipts/
```

### Audit treasury governance and contract upgrades

Replay `member_added`, `member_removed`, `proposal_*` and `contract_upgraded` events to verify
quorum, proposal lifecycles and post-upgrade activity:

```bash
node examples/audit-governance.mjs path/to/events.json --admin <G...> --admin <G...>
```

### Run the resumable JSONL reference indexer

Persist decoded Proof of Spend events to NDJSON/JSONL with cursor-based pagination and an atomic
checkpoint so large result sets are not silently truncated at the RPC page limit. The checkpoint is
bound to a hash of the RPC endpoint, contract ID and event filter, so changing the query cannot silently
skip events. Its resume ledger advances only to the lowest RPC ledger watermark observed across every
requested event filter and page, preventing a newer snapshot for one filter from skipping events in another. When the starting ledger is inferred from the network, the first filter's lookback start is reused for every filter in that run. JSONL appends and checkpoint temporary files are flushed with `fsync` before the checkpoint advances, preserving the intended output-before-checkpoint write order.
Legacy checkpoints and unscoped JSONL files require a fresh output file and an explicit `--start-ledger`. Locks on both canonical output and checkpoint paths prevent concurrent runs from racing on either file. After abrupt termination, the lock remains in place intentionally: the indexer never guesses
whether a process is dead, avoiding races that could let two writers proceed. Verify that no
indexer is running before manually removing an abandoned lock:

```bash
node examples/index-events.mjs --out events.jsonl --network testnet
```

All reporting and audit CLIs (`build-report.mjs`, `verify-bundle.mjs`, `audit-governance.mjs` and
`audit-report.mjs`) accept both JSON files and `.jsonl` streams written by `index-events.mjs`.

### Generate an executive compliance audit report

Combine budget utilization by currency, section 6 invariants and governance checks into one JSON
or Markdown audit summary:

```bash
node examples/audit-report.mjs examples/fixtures/sample-events.json --format markdown
npm --prefix examples run demo:audit
```

### Generate a double-entry general ledger trial balance

Aggregate journal entries per currency, chart and account and verify `debits == credits`:

```bash
node examples/trial-balance.mjs examples/fixtures/sample-events.json --format markdown
npm --prefix examples run demo:trial-balance
```

### Diff two event snapshots and detect retroactive tampering

```bash
node examples/diff-events.mjs baseline.jsonl current.jsonl
```

### Seal and verify a tamper-evident audit package

```bash
node examples/seal-bundle.mjs seal events.jsonl --receipts-dir receipts/ --out bundle-manifest.json
node examples/seal-bundle.mjs verify bundle-manifest.json
```

### Query and filter Proof of Spend event streams

Filter JSON or `.jsonl` streams by event type, project, source, line, currency, chart, signer,
ledger range, or exact BigInt amount bounds:

```bash
node examples/query-events.mjs examples/fixtures/sample-events.json --currency USDC --format jsonl
```

### Redact human-readable identifiers for privacy-preserving sharing

Replace human-readable `project`, `line`, and `source` values with deterministic SHA-256 hex
digests (matching on-chain `BytesN<32>` format) while keeping invariants and trial balances valid:

```bash
node examples/redact-events.mjs examples/fixtures/sample-events.json \
  --salt "public-audit:" --mapping-out private-mapping.json --format jsonl
```

### Benchmark the offline audit pipeline on synthetic datasets

```bash
node examples/bench-pipeline.mjs --projects 10 --lines 4 --expenses 15 --payments 10
npm --prefix examples run bench:pipeline
```

### Validate event schema and Stellar StrKey checksums

```bash
node examples/validate-events.mjs examples/fixtures/sample-events.json
```

### Generate an isolated Donor Statement

Produce a per-funder grant execution statement in JSON, Markdown, or RFC 4180 CSV:

```bash
node examples/donor-statement.mjs examples/fixtures/sample-events.json \
  --source corporate-donor-b --format markdown
npm --prefix examples run demo:donor
```

### Build a receipt evidence coverage matrix and detect orphan files

```bash
node examples/evidence-matrix.mjs path/to/events.json \
  --receipts-dir path/to/receipts/ --format markdown
```

### Run the tests

```bash
npm --prefix examples test
```

For the full CLI reference and composable audit pipelines see [`../docs/cli-tools.md`](../docs/cli-tools.md),
and for a step-by-step grant auditor walkthrough see [`../docs/donor-auditing.md`](../docs/donor-auditing.md).
For full contract reads via the generated TypeScript client see [`../bindings`](../bindings), and
for manual CLI/RPC verification steps see
[`../docs/verification-spec.md`](../docs/verification-spec.md).
