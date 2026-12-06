# CLI Tools Reference

This guide summarizes the offline audit CLIs under [`examples/`](../examples/README.md),
the SEP-10/SEP-12 and Soroban KYC/KYB helpers, and repository integrity verifiers under
`scripts/`. Proof-of-Spend offline tools use Node.js 20+ or Python 3.12+; KYC helpers have
their own dependencies and signer requirements described below. Never use a production
secret seed with the local SEP-10 helper.

## 1. Proof of Spend Node.js CLIs (`examples/`)

All offline auditing CLIs accept JSON arrays (`[...]`), event bundles (`{ "events": [...] }`),
or newline-delimited JSON (`.jsonl` written by `index-events.mjs`).

| Tool | Purpose | Key flags | Exit codes |
|---|---|---|---|
| `examples/verify-receipt.mjs` | Hash a local document (SHA-256) and compare against an expected `receipt_hash` | `<file> [--expected <hex>]` | `0` match/hashed, `1` mismatch, `2` usage/IO error |
| `examples/check-network.mjs` | Check Soroban RPC health, protocol version, and ledger retention window | `[--network testnet\|mainnet] [--rpc-url <url>]` | `0` healthy, `1` unhealthy, `2` error |
| `examples/list-events.mjs` | Query Proof of Spend events from Soroban RPC with optional XDR decoding | `--event <name> [--start-ledger N] [--limit N] [--decode]` | `0` ok, `2` error |
| `examples/index-events.mjs` | Resumable cursor-paginated JSONL indexer with atomic checkpointing | `--out <file.jsonl> [--checkpoint <file>] [--event <name>]` | `0` ok, `2` error |
| `examples/query-events.mjs` | Filter event streams by type, project, source, line, currency, chart, actual signer (not payment recipients or membership subjects), ledger, and BigInt amount; ledger bounds must be safe integers and amount bounds use exact integer arithmetic | `<events> [--type ...] [--project ...] [--min-amount N] [--format json\|jsonl]` | `0` ok, `1` usage/input error |
| `examples/redact-events.mjs` | Deterministically hash `project`, `line`, and `source` to 64-char SHA-256 hex for privacy-preserving sharing | `<events> [--salt <str>] [--mapping-out <map.json>] [--format json\|jsonl] [--out <file>]` | `0` ok, `2` error |
| `examples/build-report.mjs` | Rebuild per-line budget execution, on-ledger source balances, and GL journal | `<events> [--format json\|markdown\|csv]` | `0` ok, `2` error |
| `examples/trial-balance.mjs` | Aggregate journal entries into a double-entry trial balance per currency/chart/account | `<events> [--format json\|markdown] [--treasury-currency USDC]` | `0` balanced, `1` usage/input error, `2` unbalanced |
| `examples/verify-bundle.mjs` | Verify section 6 invariants and match every expense/payment `receipt_hash` to files on disk; receipt hashing uses bounded-memory reads and rejects symlinks | `<events> --receipts-dir <dir>` | `0` clean, `2` findings/error |
| `examples/audit-governance.mjs` | Replay member changes, quorum, proposal lifecycles, and contract upgrades | `<events> [--admin <G...> ...]` | `0` clean, `1` usage/input error, `2` findings |
| `examples/audit-report.mjs` | Produce a combined executive compliance report (budget utilization + invariants + governance + report discrepancies, duplicate receipts, and unregistered charts) | `<events> [--admin <G...> ...] [--format json\|markdown]` | `0` pass, `1` usage/input error, `2` findings |
| `examples/diff-events.mjs` | Compare two chronological snapshots and flag appended events or retroactive tampering | `<baseline> <current> [--format json\|markdown]` | `0` clean, `1` tampered, `2` error |
| `examples/seal-bundle.mjs` | Seal an audit package with SHA-256 integrity digests and verify it offline | `seal <events> --receipts-dir <dir> --out <manifest.json>` / `verify <manifest.json>` | `0` valid, `1` tampered, `2` error |
| `examples/bench-pipeline.mjs` | Generate deterministic synthetic datasets and benchmark the full offline audit pipeline | `[--projects N] [--lines N] [--expenses N] [--payments N] [--json]` | `0` pass, `1` fail, `2` error |
| `examples/validate-events.mjs` | Validate event streams against `proof-of-spend/1` schema and Stellar StrKey CRC-16 checksums | `<events> [--no-strict-addresses] [--json]` | `0` valid, `1` invalid, `2` error |
| `examples/donor-statement.mjs` | Generate an isolated per-donor grant statement (budget, custody, expenditures) | `<events> --source <id> [--project <id>] [--format json\|markdown\|csv]` | `0` pass, `1` findings, `2` error |
| `examples/evidence-matrix.mjs` | Match spend events to receipt files by SHA-256 and detect missing, orphan, or duplicate files | `<events> --receipts-dir <dir> [--format json\|markdown] [--allow-orphans]` | `0` complete, `1` gaps/orphans, `2` error |

## 2. KYC / KYB Python CLIs (`examples/`)

| Tool | Purpose | Documentation |
|---|---|---|
| `examples/sep10_auth.py` | Discover the anchor and obtain a SEP-10 JWT using a dedicated local test key | [kyc-kyb.md](kyc-kyb.md); requires `stellar-sdk` and `SEP10_SECRET_KEY` |
| `examples/sep12_submit.py` | Create or update donor and organization customer records with SEP-12 | [kyc-kyb.md](kyc-kyb.md) |
| `examples/sep12_status.py` | Query donor or organization verification status from a SEP-12 anchor | [kyc-kyb.md](kyc-kyb.md) |
| `examples/sep12_requirements.py` | Retrieve missing-field schema for `NEEDS_INFO` without exposing provided values | [kyc-kyb.md](kyc-kyb.md) |
| `examples/sep12_files.py` | Upload and link JPEG, PNG or PDF identity evidence | [kyc-kyb.md](kyc-kyb.md) |
| `examples/sep12_files_list.py` | Reconcile file IDs, content types, sizes and expiry metadata without downloading documents | [kyc-kyb.md](kyc-kyb.md) |
| `examples/sep12_delete.py` | Request authenticated customer-data deletion with explicit confirmation | [kyc-kyb.md](kyc-kyb.md) |
| `examples/kyc_attest.py` | Preview or submit a reviewed SEP-12 status to Soroban; checks signer, verifier permission and exact record read-back | [kyc-kyb.md](kyc-kyb.md); requires Stellar CLI and an authorised verifier |
| `examples/kyc_revoke.py` | Revoke one KYC/KYB record with signer and verifier preflight | [kyc-kyb.md](kyc-kyb.md); requires Stellar CLI and an authorised verifier |
| `examples/registry_status.py` | Read-only query of `kyc-registry` (`is_verified` or `--details` for `get_verification`) | [kyc-testnet.md](kyc-testnet.md) |
| `examples/kyc-events.mjs` / `npm run kyc:events` | Read-only Soroban query for `verification_updated` events, including verifier attribution | [kyc-testnet.md](kyc-testnet.md) |
| `examples/sep12_demo.py` | Offline fixture demo for accepted, non-accepted and provider-unavailable cases; not a live anchor | [kyc-kyb.md](kyc-kyb.md) |

## 3. Repository CI & Spec Parity Verifiers (`scripts/`)

Run all 13 verifiers together with `make check-all`, or individually via `Makefile`:

| Make target | Script | What it enforces |
|---|---|---|
| `make check-manifests` | `scripts/validate_manifests.py` | StrKey CRC-16 addresses, 64-char hashes, and structure of `deployments/*.json` |
| `make check-docs` | `scripts/check_docs_links.py` | All relative Markdown links across the repository resolve to real files |
| `make check-toolchain` | `scripts/check_toolchain_sync.py` | Pinned Rust and Stellar CLI versions match across `rust-toolchain.toml`, CI, and docs |
| `make check-schemas` | `scripts/check_schemas.py` | Draft 2020-12 JSON Schemas in [`docs/schemas/`](schemas/) and event fixtures stay valid |
| `make check-errors` | `scripts/check_error_codes.py` | `budget-treasury` error codes match across Rust, TypeScript bindings, and README |
| `make check-events` | `scripts/check_events_spec.py` | `proof-of-spend/1` event names and fields match across Rust, JSON Schema, and JS |
| `make check-storage` | `scripts/check_storage_keys.py` | `DataKey` variants in `budget-treasury` and `kyc-registry` match [storage-and-ttl.md](storage-and-ttl.md) |
| `make check-charts` | `scripts/check_charts_spec.py` | Chart-of-accounts registry matches across [proof-of-spend.md](proof-of-spend.md), Schema, and JS |
| `make check-kyc` | `scripts/check_kyc_spec.py` | `kyc-registry` public interface and events match documentation |
| `make check-ttl` | `scripts/check_ttl_spec.py` | Shared TTL constants match across `packages/common/src/ttl.rs`, docs, and JS |
| `make check-workspace` | `scripts/check_cargo_workspace.py` | Cargo workspace safety profile, `soroban-sdk` inheritance, `cdylib` targets, and contract READMEs |
| `make check-bindings` | `scripts/check_typescript_binding_api.py` | Generated WASM public method signatures and error codes match the committed TypeScript invocation client |
| `make check-hygiene` | `scripts/check_scripts_hygiene.py` | Every verifier is wired in CI/Makefile/docs, every Node CLI has shebang/npm script/docs, shell scripts are executable and pass `bash -n`, and JSON/Makefile hygiene |

The Markdown compliance report includes invariant, governance, and report-level findings in one
`Findings` section. Report findings include the affected project/source/line when available, and
untrusted labels and finding messages are escaped for Markdown output, including HTML-sensitive
characters, so event values and receipt paths remain plain text. The executive summary counts report discrepancies,
duplicate receipts, and unregistered charts. The JSON output also exposes the underlying report
discrepancies and duplicate receipt records in `reportChecks`, alongside the aggregate counts.

## 4. Deployment Helpers

| Make target | Script | Purpose and safeguards |
|---|---|---|
| `make deploy` | `scripts/deploy.sh` | Deploy a treasury bound to an already-deployed KYC registry and a foundation account; mainnet requires attested WASM and registry builds |
| `make deploy-kyc NETWORK=testnet DEPLOY_ARGS=...` | `scripts/deploy-kyc-registry.sh` | Deploy a KYC registry from a GitHub release asset after verifying its tag-bound GitHub Actions provenance, or use an explicitly unverified local build; the CLI signer must match the primary verifier and mainnet requires explicit confirmation |

The CI workflow is available for manual execution as well as push and pull-request checks. If no run appears automatically, open the repository's **Actions → CI → Run workflow**, select `main`, and inspect the `Lint`, `Test` and `Python tests and manifest checks` jobs before deployment.

## 5. Composable End-to-End Audit Pipeline

```bash
# 1. Index decoded events from Soroban RPC with resumable checkpointing
node examples/index-events.mjs --out events.jsonl --network testnet

# 2. Slice a single project/currency for a donor review
node examples/query-events.mjs events.jsonl \
  --project soacha-community-kitchen --currency USDC --format jsonl > donor-slice.jsonl

# 3. Optional: redact human-readable identifiers before publishing externally
node examples/redact-events.mjs donor-slice.jsonl \
  --salt "public-audit-2026:" --mapping-out private-map.json \
  --format jsonl --out public-events.jsonl

# 4. Run full compliance audit, double-entry trial balance, and tamper-evident seal
node examples/audit-report.mjs public-events.jsonl --format markdown
node examples/trial-balance.mjs public-events.jsonl --format markdown
node examples/seal-bundle.mjs seal public-events.jsonl \
  --receipts-dir receipts/ --out audit-package.json

# 5. Later: compare a new snapshot against baseline to detect retroactive tampering
node examples/diff-events.mjs events.jsonl events-next.jsonl --format markdown
```


## Full local quality gate

After installing the Rust toolchain pinned in `rust-toolchain.toml`, Python
dependencies from `requirements-kyc.txt`, Stellar CLI and Node.js dependencies,
run `make ci` to execute formatting, Clippy, Rust tests, Python tests, all
repository parity/manifest/documentation checks, Node examples and WASM
builds in one local sequence. GitHub Actions runs the same verification
categories in parallel and exposes a single `Full CI quality gate` result.
