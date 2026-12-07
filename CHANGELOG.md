# Changelog

## Unreleased

- Add authenticated SEP-12 multipart document upload and link the returned file ID through PUT /customer.
- Bound file size and media types, require HTTPS, disable redirects, and keep evidence out of logs.


All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Refreshed the deployed KYC/KYB browser demo under the **PACTO** brand, including the embedded handshake identity, partner acknowledgements for Truway, Stellar and The BAF Network, and the existing live registry, six-transaction verification and public-address testing experience. The production HTML is synchronized into `web/index.html` by the dedicated GitHub Actions workflow.
- Updated the public KYC/KYB browser demo with automatic 10-second refresh, local/UTC clock and ledger timing, six historical transaction checks with XDR decoding, and arbitrary public-address testing; documented the complete Vercel deployment package under `web/`.

- `budget-treasury` 0.5.0, reference implementation of Proof of Spend (`proof-of-spend/1`) with the mandatory donor-KYC and configured-foundation-KYB gate on the accounting `fund` entrypoint:
  budget lines per project, line and funding source with an accounting code and a currency;
  `RecordExpense` for expenses paid outside the ledger and `Pay` for payments from funds held in
  the contract; two distinct signers on every change; single-use supporting documents; quorum and
  a cap of 32 members; typed errors; deployed on testnet.
- Proof of Spend Draft 2 (`docs/proof-of-spend.md`), and tests that check emitted events against
  it.
- ADR 0003: members sign, and records follow Proof of Spend.
- Internal review of `budget-treasury` (`audits/2026-11-07-budget-treasury-internal-review.md`).
- `scripts/deploy.sh` and `scripts/generate-bindings.sh`, and the generated TypeScript client in
  `bindings/typescript/budget-treasury`.
- CI checks that the WASM declares `event_schema` and that the bindings are up to date.
- Zero-dependency Node.js read-only verification scripts and unit tests in `examples/`, plus root
  `.env.example` for non-secret verification defaults.
- Proof of Spend budget execution and general ledger report aggregator (`examples/lib/report.mjs`,
  `examples/build-report.mjs`) with unit tests.
- Deployment manifest validator (`scripts/validate_manifests.py`, `make check-manifests`) with
  StrKey CRC-16 checks and unit tests, plus CI job running Python KYC tests, Node example tests
  and manifest validation.
- `--network` and `--details` (`get_verification`) flags in `examples/registry_status.py`.
- ADR 0004 (`docs/adr/0004-kyc-kyb-verification-registry.md`), internal review of `kyc-registry`
  (`audits/2026-12-03-kyc-registry-internal-review.md`), and `kyc-registry` coverage in `README.md`,
  `docs/events.md`, `docs/storage-and-ttl.md` and `deployments/*.json`.
- Markdown/CSV report exporters, chart-of-accounts registry checks, offline sample fixture
  (`examples/fixtures/sample-events.json`), and end-to-end CLI tests (`examples/test/cli.test.mjs`).
- Markdown internal link checker (`scripts/check_docs_links.py`, `make check-docs`) with unit tests
  and CI integration.
- Proof of Spend invariant verifier (`examples/lib/invariants.mjs`) and offline audit bundle CLI
  (`examples/verify-bundle.mjs`) with unit and end-to-end tests.
- Toolchain/CLI version sync checker (`scripts/check_toolchain_sync.py`, `make check-toolchain`)
  wired into CI, plus Draft 2020-12 JSON Schemas under `docs/schemas/`.
- Zero-dependency Soroban XDR `ScVal` decoder (`examples/lib/xdr.mjs`, `--decode` in
  `list-events.mjs`) and Soroban RPC network health checker (`examples/check-network.mjs`).
- JSON Schema conformance checker (`scripts/check_schemas.py`, `make check-schemas`) and
  Rust/TypeScript/README error-code parity checker (`scripts/check_error_codes.py`,
  `make check-errors`) with unit tests and CI integration.
- Resumable Proof of Spend JSONL reference indexer (`examples/lib/indexer.mjs`,
  `examples/index-events.mjs`) and governance/upgrade auditor (`examples/lib/governance-audit.mjs`,
  `examples/audit-governance.mjs`) with unit tests.
- Proof of Spend event-schema parity checker (`scripts/check_events_spec.py`, `make check-events`)
  and `DataKey` storage stability checker (`scripts/check_storage_keys.py`, `make check-storage`)
  wired into CI with unit tests.
- Unified JSON/JSONL event loader (`examples/lib/event-io.mjs`) wired across reporting and audit
  CLIs, plus executive compliance audit generator (`examples/lib/compliance.mjs`,
  `examples/audit-report.mjs`).
- 3-way chart-of-accounts registry parity checker (`scripts/check_charts_spec.py`,
  `make check-charts`) and `kyc-registry` interface/event parity checker
  (`scripts/check_kyc_spec.py`, `make check-kyc`) wired into CI with unit tests.
- Proof of Spend snapshot diff and tamper detector (`examples/diff-events.mjs`), tamper-evident
  audit bundle sealer/verifier (`examples/seal-bundle.mjs`), and double-entry general ledger trial
  balance builder (`examples/trial-balance.mjs`) with unit and CLI tests.
- Shared TTL policy parity checker (`scripts/check_ttl_spec.py`, `make check-ttl`) and aggregate
  `make check-all` target running all 12 repository verifiers.
- Event stream query/filter CLI (`examples/query-events.mjs`), deterministic synthetic dataset
  generator and audit pipeline benchmark (`examples/bench-pipeline.mjs`), and privacy-preserving
  SHA-256 identifier redactor (`examples/redact-events.mjs`) with unit and CLI tests.
- Cargo workspace consistency checker (`scripts/check_cargo_workspace.py`, `make check-workspace`)
  wired into CI with unit tests, plus the CLI tools reference guide (`docs/cli-tools.md`).
- Proof of Spend event schema and Stellar StrKey CRC-16 validator (`examples/validate-events.mjs`),
  isolated per-donor grant statement generator (`examples/donor-statement.mjs`), and receipt
  evidence coverage matrix / orphan file detector (`examples/evidence-matrix.mjs`) with unit and
  CLI tests.
- Repository scripts and CI hygiene verifier (`scripts/check_scripts_hygiene.py`,
  `make check-hygiene`) wired into CI with unit tests, plus the external auditor playbook
  (`docs/donor-auditing.md`).
- Shared `#![no_std]` validation primitives (`truway_common::validation`), `proof-of-spend/1`
  chart-of-accounts registry constants (`truway_common::charts`), and `extend_persistent_if_exists`
  TTL helper with unit tests in `packages/common`.
- Read-path persistent and instance TTL refresh in `budget-treasury` and `sbt-badge`, checked
  spend/token-ID arithmetic, all-zero receipt-hash rejection and instance TTL refresh on
  idempotent retries in `expense-anchor`, plus regression tests across all 6 Rust crates.

### Fixed

- Preserve a complete final JSONL record when only its terminating newline was interrupted; discard only syntactically incomplete trailing fragments during indexer recovery.

- Add regression coverage for missing sealed files and symbolic links in receipt directories.

- Make sealed-bundle verification fail closed on missing or unreadable files, reject symbolic links and special files in receipt trees, and require unique receipt paths to stay within the declared receipts directory.

- Constrain sealed-bundle file and receipt-directory paths to the bundle root, including symlink-resolved targets; validate manifest structure and file metadata before hashing so malformed or traversal paths fail closed.

- Continue Soroban event pagination whenever the RPC supplies a next cursor, even if the current page contains fewer events than the requested limit; this prevents short pages from truncating an indexer run.

- Reconcile indexer deduplication state with existing JSONL records on resume, preventing duplicate events if a process stops after appending output but before persisting its checkpoint; discard only an unterminated final fragment from an interrupted append.

- Require well-formed Soroban RPC event envelopes and map-valued event data before decoding; malformed or missing topics/payloads can no longer be silently interpreted as incomplete events.

- Make governance audits fail closed on malformed event entries, unsupported event types and invalid initial-admin inputs instead of silently skipping potentially incomplete history.

- Harden the Soroban XDR decoder against non-canonical Base64, trailing bytes, invalid boolean/optional discriminants, non-zero padding and duplicate map keys; safely define special object keys without prototype mutation.

- Reject empty and unsupported event-filter lists in the Proof of Spend indexer before issuing RPC requests or updating its checkpoint.

- Validate persisted indexer checkpoints strictly; malformed cursor state now fails explicitly instead of silently resetting and risking incomplete or duplicate indexing.

- Paginate Proof of Spend event indexing with the Soroban RPC response cursor so full RPC pages do not cause later events to be skipped when advancing the checkpoint.

- Reject unknown Proof of Spend event types in the invariant verifier and report builder so misspelled or unsupported events cannot be silently omitted from audit results.

- Reject array values as malformed Proof of Spend events in the standalone invariant verifier instead of silently ignoring them.

- Escape pipes, backslashes and line breaks in Proof of Spend Markdown report table cells so user-provided identifiers cannot corrupt the audit tables.

- Reject malformed Proof of Spend event entries with an indexed validation error instead of an uncaught report-builder TypeError; the bundle CLI now reports verification errors cleanly.

- Normalize receipt hashes in report aggregation so uppercase and `0x`-prefixed representations cannot evade duplicate-receipt detection.

- Make Proof of Spend composite project/source/line keys collision-safe in the invariant verifier and report builder; add regression cases for delimiter-containing identifiers.

- Reject `budget_set` events missing either proposer or approver in the Proof of Spend invariant verifier; add regression coverage.

- Proof of Spend read-only event queries: validate positive integer lookback windows and latest-ledger
  responses, reject missing fetch implementations and incomplete JSON-RPC result payloads.
- Add regression coverage for invalid query inputs and malformed RPC responses; document the default
  17,280-ledger lookback in the examples guide.
- Restrict event filters to the published Proof of Spend schema and validate contract identifiers.
- Add a treasury regression test proving checked spend arithmetic rejects `i128` overflow without wrapping paid totals.
- Add a treasury regression test preventing currency changes after a budget line has recorded spending.
- Add a treasury regression test ensuring concurrently approved payments cannot spend the same source funds twice.
- Add a treasury regression test ensuring concurrently proposed expenses cannot reuse a supporting receipt.
- Add a treasury regression test ensuring an expense and a payment cannot claim the same receipt.
- Add a `fund-tracker` regression test ensuring each reallocation emits a new historical event and refreshes the stored ledger timestamp.
- Add regression tests ensuring `fund-tracker` and `expense-anchor` contract upgrades require administrator authorization.
- Add a treasury regression test ensuring operators cannot reject other members' proposals but can withdraw their own.
- Verify approvers cannot reject sensitive membership or contract-upgrade proposals.
- Cover oversized receipt hashes in `expense-anchor`, complementing the short-hash validation test.
- Verify `fund-tracker` allocation writes extend both persistent-record and contract-instance TTLs.
- Verify delegated KYC status updates refresh the persistent TTL of the delegate permission.
- Refresh delegated-verifier permission TTL when `is_verifier` confirms an active delegate.
- Refresh the KYC registry instance TTL on verification reads and verifier-permission checks.
- Assert rejected KYC records clear any expiration ledger instead of retaining an approval expiry.
- Verify idempotent `expense-anchor` retries refresh persistent TTL without replacing the original anchor.
- Add a `kyc-registry` regression test ensuring reading a verification refreshes the persistent record TTL near its archival threshold.
- Refresh persistent record and instance TTLs when existing fund allocations or anchored expenses are read; add near-archive regression tests.
- Clarify and test KYC missing-record reads: they refresh instance TTL but do not create or refresh a persistent verification record.
- Prevent `budget-treasury` proposal IDs from overflowing at `u64::MAX`; return `InvalidState` without changing the counter or storing a proposal.
- Add a treasury regression test ensuring a funding-balance overflow rolls back the token transfer and preserves recorded funds.
- Verify pending treasury expenses are revalidated after a budget reduction, without consuming their receipt or changing paid totals.
- Verify pending treasury payments are revalidated after a budget reduction without transferring tokens, consuming receipts or changing source balances.
- Reject malformed CLI integers and malformed event payload shapes; run the Node.js example suite in CI.

- `scripts/deploy.sh`: pass metadata to Python through environment variables with a quoted heredoc,
  validate distinct `--admin` addresses and `--wasm`/`--release` pairing before uploading, and
  avoid retired-key collisions for deployments from the same commit.
- `scripts/build.sh`: handle empty WASM output safely with `nullglob`.
- `Makefile`: forward `DEPLOY_ARGS` in `make deploy`, require `NETWORK`, and avoid rebuilding when
  deploying a release WASM.
- `deployments/mainnet.json`, `deployments/README.md` and `SECURITY.md`: align manifest structure
  and documentation with the deployed testnet state.

### Changed

- `soroban-sdk` 23.0.0 to 29.0.1, matching the protocol mainnet runs; Stellar CLI 27 in CI.
- Architecture, events, storage and verification documents describe `budget-treasury`.

### Deprecated

- `fund-tracker`, `expense-anchor` and `sbt-badge`: superseded by `budget-treasury` (ADR 0003,
  which supersedes ADR 0002). No new deployments.

### Earlier in this release

- `fund-tracker`, `expense-anchor` and `sbt-badge`, imported from the Truway platform with the
  fixes from the 2026-06-30 internal review: one-time `initialize`, admin checks on writes,
  input validation, events on every write, TTL extension on every write, immutable expense
  records and in-place `upgrade`.
- `truway-common` crate with the storage TTL policy shared by every contract.
- Cargo workspace with shared package metadata and dependency versions, and a pinned toolchain.
- CI: formatting, lints, tests and release WASM builds.
- Documentation: per-contract references, architecture decision records, audit history and
  deployment manifests.
