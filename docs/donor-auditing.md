# Donor & External Auditor Playbook

This playbook describes how a grant agency, institutional donor, or external auditor can
independently verify an organization's spending under [`proof-of-spend/1`](proof-of-spend.md)
using only read-only CLI tools (Node.js 20+, zero external dependencies, no Stellar account or
private key required).

## 1. Prerequisites

- Node.js 20 or later (`node -v`).
- The deployed `budget-treasury` contract ID and RPC URL from
  [`deployments/testnet.json`](../deployments/testnet.json) (or `mainnet.json`), or an exported
  event stream (`events.json` / `events.jsonl`) and the folder of supporting invoices (`receipts/`).

## 2. Verify the counterparty before auditing funds

Before relying on a foundation's financial report, independently query its KYB record in the KYC registry. If the relationship requires bilateral verification, check the donor's KYC and the foundation's KYB together:

```bash
python -m examples.kyc_trust_check "$KYC_REGISTRY_ID" \
  --donor "$DONOR_STELLAR_ADDRESS" \
  --foundation "$FOUNDATION_STELLAR_ADDRESS" \
  --network testnet
```

The command is read-only and calls the registry's `is_pair_verified` method once, so donor KYC and foundation KYB are evaluated against the same ledger snapshot. It returns `BOTH ACTIVE` only when both records are currently approved and unexpired. An inactive result is not proof of rejection; it may also mean missing, expired, revoked or unverified. Confirm that the public addresses are correctly bound to the parties through the approved off-chain review process. This check does not establish civil identity, legal standing or the quality of the review. It complements, but does not replace, the financial audit below.

## 3. Step-by-Step Financial Verification Workflow

### Step 1 — Confirm RPC health and index events (optional if auditing an offline bundle)

```bash
node examples/check-network.mjs --network testnet
node examples/index-events.mjs --out events.jsonl --network testnet
```

### Step 2 — Validate event schema and Stellar StrKey checksums

Before aggregating amounts or trusting signer addresses, verify every event conforms to
[`docs/schemas/proof-of-spend-v1.schema.json`](schemas/proof-of-spend-v1.schema.json) and that
all Stellar `G...` / `C...` addresses pass CRC-16/XMODEM StrKey checksum validation:

```bash
node examples/validate-events.mjs events.jsonl
```

### Step 3 — Generate an isolated Donor Statement

Produce a standalone grant execution statement for one funding `source` (and optionally one
`project`) in Markdown for review or RFC 4180 CSV for spreadsheet import:

```bash
node examples/donor-statement.mjs events.jsonl \
  --source corporate-donor-b --format markdown

node examples/donor-statement.mjs events.jsonl \
  --source corporate-donor-b --format csv > donor-b-expenditures.csv
```

What this checks automatically:
- Exact fixed-7 `BigInt` budget, spent, remaining, and utilization percentage per currency.
- On-ledger custody reconciliation (`funded - paidOnLedger == remainingFunds`).
- Dual-signer separation (`proposer !== approver`) and non-zero unique `receipt_hash` per spend.

### Step 4 — Verify 100% receipt evidence coverage and detect orphan or duplicate files

Match every `expense_recorded` and `payment_executed` event to its supporting file on disk by
SHA-256:

```bash
node examples/evidence-matrix.mjs events.jsonl \
  --receipts-dir receipts/ --format markdown
```

Review the matrix for:
- **Missing receipts:** spend events without a matching file in `receipts/`.
- **Orphan files:** files in `receipts/` not referenced by any on-chain event.
- **Duplicate-content files:** distinct filenames sharing the same SHA-256 digest.

### Step 5 — Check full treasury invariants, governance, and double-entry trial balance

```bash
node examples/audit-report.mjs events.jsonl --format markdown
node examples/trial-balance.mjs events.jsonl --format markdown
```

The compliance verdict also fails when an event references an account chart that is not in
the registered chart-of-accounts list. If you know the treasury's initial administrators,
supply each distinct address with `--admin`; the governance audit validates that the
starting snapshot already has an administrator and at least two members able to decide:

```bash
node examples/audit-report.mjs events.jsonl --format markdown \
  --admin G... --admin G...
```

Without `--admin`, the tool can replay governance events but cannot independently establish
the initial quorum from the event stream alone.

### Step 6 — Seal the audit archive or compare against a prior snapshot

Create a tamper-evident manifest so any post-audit edit to events or invoices is detected
immediately:

```bash
node examples/seal-bundle.mjs seal events.jsonl \
  --receipts-dir receipts/ --out audit-manifest.json
node examples/seal-bundle.mjs verify audit-manifest.json
```

When auditing a later period, diff the new export against the previous baseline to ensure no
historical events were altered or removed:

```bash
node examples/diff-events.mjs baseline-q1.jsonl current-q2.jsonl --format markdown
```

## 4. Sharing Audits Publicly Without Exposing Sensitive Labels

If a public transparency portal should display verifiable financial totals without revealing
human-readable project, budget line, or donor names, hash those identifiers deterministically
before publishing:

```bash
node examples/redact-events.mjs events.jsonl \
  --salt "public-report-2026:" --mapping-out private-mapping.json \
  --format jsonl --out public-events.jsonl
```

The redacted stream continues to pass `validate-events.mjs`, `audit-report.mjs`, and
`trial-balance.mjs` with identical currency totals.

## Related Documents

- [Proof of Spend standard](proof-of-spend.md)
- [Verification specification](verification-spec.md)
- [CLI tools reference](cli-tools.md)
- [Examples guide](../examples/README.md)
